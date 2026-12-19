import { z } from 'zod';
import { fail, guard } from '../_lib/guard';
import { elevenlabs, SPEAKERS, ttsModel, voiceReady, voices } from '../_lib/elevenlabs';

const bodySchema = z.object({
  text: z.string().trim().min(1).max(700),
  locale: z.enum(['en', 'hi']),
  speaker: z.enum(SPEAKERS),
  pace: z.number().min(0.7).max(1.2).default(1),
});

/** Text to speech for the three shop owners only. */
export async function POST(request: Request) {
  const blocked = guard(request, 'tts', 40);
  if (blocked) return blocked;
  if (!voiceReady()) return fail(503, 'not_configured');

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400, 'bad_request');
  const { text, locale, speaker, pace } = parsed.data;

  const voice = (await voices(request.signal))?.[speaker];
  if (!voice) return fail(502, 'speech_failed');
  const res = await elevenlabs(
    `/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_64`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: ttsModel(), language_code: locale, voice_settings: { speed: pace } }),
    },
    request.signal,
  );
  if (!res) return fail(502, 'speech_failed');
  return new Response(res.body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
}
