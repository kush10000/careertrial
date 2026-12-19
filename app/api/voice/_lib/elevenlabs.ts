import 'server-only';

const BASE = 'https://api.elevenlabs.io';

export const SPEAKERS = ['ramesh', 'farida', 'vikram'] as const;
export type Speaker = (typeof SPEAKERS)[number];

export const voiceReady = () => !!process.env.ELEVENLABS_API_KEY;
export const ttsModel = () => process.env.ELEVENLABS_TTS_MODEL || 'eleven_flash_v2_5';
export const sttModel = () => process.env.ELEVENLABS_STT_MODEL || 'scribe_v3';

/** Calls ElevenLabs. Returns null on any failure; the reason goes to the server log only, never the key or the words. */
export async function elevenlabs(path: string, init: RequestInit, signal: AbortSignal): Promise<Response | null> {
  const name = path.split('?')[0];
  try {
    const res = await fetch(BASE + path, {
      ...init,
      headers: { ...init.headers, 'xi-api-key': process.env.ELEVENLABS_API_KEY ?? '' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    });
    if (res.ok) return res;
    const detail = await res.json().then((b) => b?.detail, () => undefined);
    console.error(`[voice] ${name} answered ${res.status} ${detail?.code ?? detail?.status ?? ''}`);
  } catch (error) {
    if (!signal.aborted) console.error(`[voice] ${name} failed:`, error instanceof Error ? error.name : 'unknown');
  }
  return null;
}

interface Voice {
  voice_id: string;
  labels?: Record<string, string> | null;
  verified_languages?: { language?: string; accent?: string | null }[] | null;
}

const fromEnv = (): Partial<Record<Speaker, string>> => ({
  ramesh: process.env.ELEVENLABS_VOICE_RAMESH || undefined,
  farida: process.env.ELEVENLABS_VOICE_FARIDA || undefined,
  vikram: process.env.ELEVENLABS_VOICE_VIKRAM || undefined,
});

/** Indian voices first, then voices checked for Hindi. Ids break ties, so a customer always sounds the same. */
function rank(v: Voice): number {
  const languages = v.verified_languages ?? [];
  const indian = [v.labels?.accent, ...languages.map((l) => l.accent)].some((a) => /indian|hindi/i.test(a ?? ''));
  const hindi = [v.labels?.language, ...languages.map((l) => l.language)].some((l) => /^(hi|hin|hindi)$/i.test(l ?? ''));
  return (indian ? 2 : 0) + (hindi ? 1 : 0);
}

let found: Record<Speaker, string> | null = null;

/** A voice for each customer: the ids in the environment, otherwise the best match in the account. */
export async function voices(signal: AbortSignal): Promise<Record<Speaker, string> | null> {
  const chosen = fromEnv();
  if (chosen.ramesh && chosen.farida && chosen.vikram) return chosen as Record<Speaker, string>;
  if (!found) {
    const res = await elevenlabs('/v2/voices?page_size=100', {}, signal);
    const body = (await res?.json().catch(() => null)) as { voices?: Voice[] } | null | undefined;
    const list = [...(body?.voices ?? [])].sort((a, b) => rank(b) - rank(a) || a.voice_id.localeCompare(b.voice_id));
    const of = (gender: string) => list.filter((v) => v.labels?.gender?.toLowerCase() === gender).map((v) => v.voice_id);
    const men = of('male');
    const women = of('female');
    if (!men.length || !women.length) {
      if (res) console.error('[voice] no male and female voices in this account; set ELEVENLABS_VOICE_* instead');
      return null;
    }
    found = { ramesh: men[0], vikram: men[1] ?? men[0], farida: women[0] };
  }
  return {
    ramesh: chosen.ramesh ?? found.ramesh,
    farida: chosen.farida ?? found.farida,
    vikram: chosen.vikram ?? found.vikram,
  };
}
