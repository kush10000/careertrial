// POST /api/llm — the shared LLM route. The only place the API key lives (server-side).
import Anthropic, { CredentialsError } from '@anthropic-ai/sdk';
import type { LlmRequest, LlmResponse } from '@/src/contracts';


const MODEL = process.env.LLM_MODEL || 'claude-sonnet-5-5';
// A live sales call makes several requests a minute (customer reply + feedback), so the limit is per minute per visitor.
const RATE_PER_MIN = Number(process.env.LLM_RATE_LIMIT_PER_MIN || 60);
const MAX_MESSAGES = 60; // call transcripts are long
const MAX_SYSTEM_CHARS = 8_000;
const MAX_CHARS = 64_000;

let client: Anthropic | null = null;
// Fail fast: modules have scripted fallbacks and a live call must never stall.
const getClient = () => (client ??= new Anthropic({ maxRetries: 1, timeout: 20_000 }));

/** Errors are JSON with a short code. 503 = not configured (modules back off and use their scripted fallback). */
const fail = (status: number, error: string) =>
  Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } });

// Simple in-memory sliding window per student (or IP). Good enough for one server instance.
const hits = new Map<string, number[]>();
function rateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= RATE_PER_MIN) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

function validate(body: unknown): LlmRequest | string {
  if (!body || typeof body !== 'object') return 'Body must be JSON.';
  const b = body as Partial<LlmRequest>;
  if (typeof b.system !== 'string') return '`system` must be a string.';
  if (b.system.length > MAX_SYSTEM_CHARS) return `\`system\` is too long (max ${MAX_SYSTEM_CHARS} characters).`;
  if (!Array.isArray(b.messages) || b.messages.length === 0) return '`messages` must be a non-empty array.';
  if (b.messages.length > MAX_MESSAGES) return `At most ${MAX_MESSAGES} messages.`;
  let total = b.system.length;
  for (const m of b.messages) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') {
      return 'Each message needs role "user" | "assistant" and string content.';
    }
    total += m.content.length;
  }
  if (b.messages[0].role !== 'user') return 'The first message must be from the user.';
  if (total > MAX_CHARS) return `Request too long (max ${MAX_CHARS} characters).`;
  return { system: b.system, messages: b.messages, json: !!b.json };
}

const JSON_RULE =
  '\n\nOutput format: reply with only one valid JSON value. No markdown fences, no text before or after it.';

async function complete(req: LlmRequest, signal: AbortSignal, extraUserNote?: string): Promise<string | null> {
  const messages: Anthropic.Beta.BetaMessageParam[] = req.messages.map((m) => ({ role: m.role, content: m.content }));
  if (extraUserNote) messages.push({ role: 'user', content: extraUserNote });

  const res = await getClient().beta.messages.create(
    {
    model: MODEL,
    max_tokens: 4000,
    system: req.json ? req.system + JSON_RULE : req.system,
    messages,
    // Short, friendly replies for students: low effort keeps latency down.
    output_config: { effort: 'low' },
    // If a safety classifier declines, the API retries on a suitable fallback model in the same call.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    },
    { signal },
  );

  if (res.stop_reason === 'refusal') return null;
  return res.content
    .flatMap((b) => (b.type === 'text' ? [b.text] : []))
    .join('')
    .trim();
}

function isJson(s: string): boolean {
  try {
    JSON.parse(s);
    return true;
  } catch {
    return false;
  }
}
/** Accepts a bare JSON value, a fenced block, or JSON surrounded by stray text. */
function cleanJson(s: string): string | null {
  const unfenced = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  if (isJson(unfenced)) return unfenced;
  const start = unfenced.search(/[[{]/);
  const end = Math.max(unfenced.lastIndexOf('}'), unfenced.lastIndexOf(']'));
  if (start >= 0 && end > start && isJson(unfenced.slice(start, end + 1))) return unfenced.slice(start, end + 1);
  return null;
}

export async function POST(request: Request) {
  // Same-site only: this route spends money.
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return fail(403, 'wrong_origin');
  const key = request.headers.get('x-student-id') || request.headers.get('x-forwarded-for') || 'anon';
  if (rateLimited(key)) {
    return fail(429, 'too_many_requests');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(400, 'bad_request');
  }
  const req = validate(body);
  if (typeof req === 'string') return Response.json({ error: 'bad_request', detail: req }, { status: 400 });

  try {
    const first = await complete(req, request.signal);
    if (first === null) return fail(502, 'declined');
    let text = first;
    if (req.json) {
      let json = cleanJson(first);
      if (json === null) {
        // Retry once, as the contract says.
        const again = await complete(
          { ...req, messages: [...req.messages, { role: 'assistant', content: first || '(empty)' }] },
          request.signal,
          'That was not valid JSON. Reply again with only the valid JSON value.',
        );
        json = again === null ? null : cleanJson(again);
        if (json === null) return fail(502, 'bad_answer');
      }
      text = json;
    }
    return Response.json({ text } satisfies LlmResponse, { headers: { 'cache-control': 'no-store' } });
  } catch (err) {
    if (request.signal.aborted) return new Response(null, { status: 499 });
    if (err instanceof Anthropic.RateLimitError) return fail(429, 'busy');
    if (err instanceof CredentialsError || err instanceof Anthropic.AuthenticationError) {
      console.error('[api/llm] not configured: set ANTHROPIC_API_KEY (or run `ant auth login` locally)');
      return fail(503, 'not_configured');
    }
    if (err instanceof Anthropic.APIError) {
      console.error('[api/llm] API error', err.status, err.name);
      return fail(502, 'ai_failed');
    }
    console.error('[api/llm] unexpected', err instanceof Error ? err.name : err);
    return fail(503, 'not_configured');
  }
}
