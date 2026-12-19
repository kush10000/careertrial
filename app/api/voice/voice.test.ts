// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ connection: async () => {} }));

const VOICES = {
  voices: [
    { voice_id: 'us-man', labels: { gender: 'male', accent: 'american' } },
    { voice_id: 'in-man-b', labels: { gender: 'male', accent: 'Indian' } },
    { voice_id: 'in-man-a', labels: { gender: 'male', accent: 'Indian' } },
    { voice_id: 'us-woman', labels: { gender: 'female', accent: 'american' } },
    { voice_id: 'hi-woman', labels: { gender: 'female' }, verified_languages: [{ language: 'hi', accent: 'standard' }] },
  ],
};
let calls: { url: URL; init: RequestInit }[];
let answer: (url: URL) => Response;

beforeEach(() => {
  vi.resetModules(); // the chosen voices are remembered per server
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubEnv('ELEVENLABS_API_KEY', 'test-key');
  for (const n of ['RAMESH', 'FARIDA', 'VIKRAM']) vi.stubEnv(`ELEVENLABS_VOICE_${n}`, '');
  calls = [];
  answer = (url) =>
    url.pathname === '/v2/voices' ? Response.json(VOICES)
    : url.pathname === '/v1/speech-to-text' ? Response.json({ language_code: 'hi', text: ' नमस्ते रमेश जी ' })
    : new Response(new Uint8Array([1, 2, 3]));
  vi.stubGlobal('fetch', async (input: string, init: RequestInit) => {
    const url = new URL(input);
    calls.push({ url, init });
    return answer(url);
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const say = async (body: object) =>
  (await import('./tts/route')).POST(new Request('http://app/api/voice/tts', { method: 'POST', body: JSON.stringify(body) }));
const hear = async (locale: string) => {
  const form = new FormData();
  form.set('audio', new Blob([new Uint8Array(2000)], { type: 'audio/webm' }), 'speech');
  form.set('locale', locale);
  return (await import('./stt/route')).POST(new Request('http://app/api/voice/stt', { method: 'POST', body: form }));
};
const status = async () => (await (await import('./status/route')).GET(new Request('http://app/api/voice/status'))).json();

it('speaks with an Indian voice from the account, a different one for each man', async () => {
  const res = await say({ text: 'हैलो', locale: 'hi', speaker: 'ramesh', pace: 1 });
  expect(res.headers.get('content-type')).toBe('audio/mpeg');
  expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  await say({ text: 'Yes?', locale: 'en', speaker: 'vikram', pace: 1.06 });
  await say({ text: 'हैलो', locale: 'hi', speaker: 'farida', pace: 0.97 });
  const spoken = calls.filter((c) => c.url.pathname.startsWith('/v1/text-to-speech/'));
  expect(spoken.map((c) => c.url.pathname.split('/').at(-1))).toEqual(['in-man-a', 'in-man-b', 'hi-woman']);
  expect(JSON.parse(spoken[1].init.body as string)).toEqual({ text: 'Yes?', model_id: 'eleven_flash_v2_5', language_code: 'en', voice_settings: { speed: 1.06 } });
  expect((spoken[0].init.headers as Record<string, string>)['xi-api-key']).toBe('test-key');
  expect(calls.filter((c) => c.url.pathname === '/v2/voices')).toHaveLength(1); // looked up once
});

it('uses the voice ids from the environment without asking for the list', async () => {
  for (const n of ['RAMESH', 'FARIDA', 'VIKRAM']) vi.stubEnv(`ELEVENLABS_VOICE_${n}`, `my-${n.toLowerCase()}`);
  await say({ text: 'Hello', locale: 'en', speaker: 'farida' });
  expect(calls.map((c) => c.url.pathname)).toEqual(['/v1/text-to-speech/my-farida']);
});

it('turns speech into text, with both languages allowed', async () => {
  const res = await hear('hi');
  expect(await res.json()).toEqual({ text: 'नमस्ते रमेश जी' });
  const sent = calls[0].init.body as FormData;
  expect([sent.get('model_id'), sent.get('language_code'), sent.get('secondary_language_codes'), sent.get('tag_audio_events')]).toEqual(['scribe_v3', 'hi', 'en', 'false']);
  expect(sent.getAll('keyterms')).toContain('udhaar');
  expect((sent.get('file') as File).name).toBe('speech.webm');
});

it('is ready with a good key, and not with a bad one or none', async () => {
  expect(await status()).toEqual({ stt: true, tts: true });
  vi.resetModules();
  answer = () => Response.json({ detail: { code: 'invalid_api_key' } }, { status: 401 });
  expect(await status()).toEqual({ stt: false, tts: false });
  expect(vi.mocked(console.error).mock.calls.flat().join(' ')).toMatch(/401 invalid_api_key/);
  expect(vi.mocked(console.error).mock.calls.flat().join(' ')).not.toContain('test-key');
  vi.stubEnv('ELEVENLABS_API_KEY', '');
  calls = [];
  expect(await status()).toEqual({ stt: false, tts: false });
  expect((await say({ text: 'Hi', locale: 'en', speaker: 'ramesh' })).status).toBe(503);
  expect(calls).toHaveLength(0);
});

it('reports a failure instead of passing on the provider’s error', async () => {
  answer = (url) => (url.pathname === '/v2/voices' ? Response.json(VOICES) : Response.json({ detail: { code: 'insufficient_credits' } }, { status: 402 }));
  for (const res of [await say({ text: 'Hi', locale: 'en', speaker: 'ramesh' }), await hear('en')]) {
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'speech_failed' });
  }
});
