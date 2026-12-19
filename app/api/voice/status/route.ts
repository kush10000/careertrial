import { connection } from 'next/server';
import { voiceReady, voices } from '../_lib/elevenlabs';

/**
 * Tells the browser whether natural voice works, so it can pick a tier before the call.
 * Looking up the voices also proves the key is good: a bad key falls back to the browser's own speech.
 */
export async function GET(request: Request) {
  await connection(); // read the key when asked, not at build time
  const ready = voiceReady() && !!(await voices(request.signal));
  return Response.json({ stt: ready, tts: ready }, { headers: { 'cache-control': 'no-store' } });
}
