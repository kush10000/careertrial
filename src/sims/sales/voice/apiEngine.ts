import { speakWithBrowser } from './browserEngine';
import { closeMic, meter, openMic } from './mic';
import { VoiceError, type Listening, type VoiceEngine } from './types';

const MAX_RECORDING_MS = 25_000; // keeps one turn short, and the upload small on a slow phone

/** Tier 2: record, send to /api/voice/stt, and play natural speech from /api/voice/tts. */
export function createApiEngine(): VoiceEngine {
  return {
    id: 'natural',
    canListen: typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia,
    listen,
    speak,
  };
}

function listen({ locale, signal, onLevel }: Parameters<VoiceEngine['listen']>[0]): Listening {
  let stopped = false;
  let recorder: MediaRecorder | undefined;
  const stop = () => {
    stopped = true;
    if (recorder?.state === 'recording') recorder.stop();
  };

  async function run(): Promise<string> {
    const stream = await openMic();
    let audio: Blob;
    try {
      if (stopped || signal.aborted) return ''; // released before the mic opened
      audio = await record(stream);
    } finally {
      closeMic(stream);
    }
    if (signal.aborted || audio.size < 1000) return '';
    const form = new FormData();
    form.set('audio', audio, 'speech');
    form.set('locale', locale);
    const res = await fetch('/api/voice/stt', { method: 'POST', body: form, signal }).catch(() => null);
    if (signal.aborted) return '';
    if (!res?.ok) throw new VoiceError('network');
    return ((await res.json()) as { text: string }).text;
  }

  function record(stream: MediaStream): Promise<Blob> {
    const type = ['audio/webm;codecs=opus', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 32_000 });
    recorder = rec;
    const stopLevels = onLevel ? meter(stream, onLevel) : undefined;
    return new Promise((resolve, reject) => {
      const chunks: Blob[] = [];
      const limit = setTimeout(stop, MAX_RECORDING_MS);
      const end = () => {
        clearTimeout(limit);
        stopLevels?.();
      };
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        end();
        resolve(new Blob(chunks, { type: rec.mimeType.split(';')[0] }));
      };
      rec.onerror = () => {
        end();
        reject(new VoiceError('failed'));
      };
      signal.addEventListener('abort', stop, { once: true });
      rec.start();
    });
  }
  return { stop, result: run() };
}

async function speak(text: string, opts: Parameters<VoiceEngine['speak']>[1]): Promise<void> {
  const { locale, voice, signal, onStart } = opts;
  const audio = await fetch('/api/voice/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text, locale, speaker: voice.speaker, pace: voice.rate }),
    signal,
  }).then((r) => (r.ok ? r.blob() : null), () => null);
  if (signal.aborted) return;
  if (!audio || !(await play(audio, signal, onStart))) await speakWithBrowser(text, opts);
}

/** Returns false if the audio could not be played at all. */
function play(blob: Blob, signal: AbortSignal, onStart?: () => void): Promise<boolean> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const player = new Audio(url);
    const finish = (ok: boolean) => {
      signal.removeEventListener('abort', cancel);
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    const cancel = () => {
      player.pause();
      finish(true);
    };
    player.onplaying = () => onStart?.();
    player.onended = () => finish(true);
    player.onerror = () => finish(false);
    signal.addEventListener('abort', cancel);
    player.play().catch(() => finish(signal.aborted));
  });
}
