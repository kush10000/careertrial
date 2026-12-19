import { fail, guard } from '../_lib/guard';
import { elevenlabs, sttModel, voiceReady } from '../_lib/elevenlabs';

const MAX_BYTES = 2_000_000; // about 30 s of opus with plenty of room
const KEYTERMS = ['Dukaan Khata', 'udhaar', 'kirana', 'demo', 'billing', 'stock', 'free trial'];

/** Speech to text. The audio is passed on and never written anywhere. */
export async function POST(request: Request) {
  const blocked = guard(request, 'stt', 40);
  if (blocked) return blocked;
  if (!voiceReady()) return fail(503, 'not_configured');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 10_000) return fail(413, 'too_large');

  const form = await request.formData().catch(() => null);
  const audio = form?.get('audio');
  const locale = form?.get('locale');
  if (!(audio instanceof File) || (locale !== 'en' && locale !== 'hi')) return fail(400, 'bad_request');
  if (!audio.type.startsWith('audio/') || audio.size === 0) return fail(400, 'bad_audio');
  if (audio.size > MAX_BYTES) return fail(413, 'too_large');

  const body = new FormData();
  body.set('file', audio, audio.type.includes('mp4') ? 'speech.mp4' : 'speech.webm');
  const model = sttModel();
  body.set('model_id', model);
  body.set('language_code', locale);
  // Students mix both languages in one sentence. Only scribe_v3 takes a second language.
  if (model === 'scribe_v3') body.append('secondary_language_codes', locale === 'hi' ? 'en' : 'hi');
  body.set('tag_audio_events', 'false'); // no "(laughter)" in what the student said
  for (const term of KEYTERMS) body.append('keyterms', term);

  const res = await elevenlabs('/v1/speech-to-text', { method: 'POST', body }, request.signal);
  const result = (await res?.json().catch(() => null)) as { text?: string } | null | undefined;
  if (!result) return fail(502, 'speech_failed');
  return Response.json({ text: (result.text ?? '').trim() }, { headers: { 'cache-control': 'no-store' } });
}
