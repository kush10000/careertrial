import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserEngine, pickVoice, speakWithBrowser } from './browserEngine';
import type { VoiceError } from './types';

const voice = { gender: 'male', speaker: 'ramesh', pitch: 0.9, rate: 1 } as const;
const v = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice;

class FakeRecognition {
  static last: FakeRecognition;
  lang = '';
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
  vi.stubGlobal('SpeechSynthesisUtterance', class {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const listen = (signal = new AbortController().signal) => createBrowserEngine().listen({ locale: 'hi', signal });

describe('listening', () => {
  it('joins the pieces of a sentence', async () => {
    const l = listen();
    const rec = FakeRecognition.last;
    expect(rec.lang).toBe('hi-IN');
    rec.onresult?.({ results: [{ 0: { transcript: 'नमस्ते ' } }, { 0: { transcript: ' रमेश जी' } }] });
    l.stop();
    rec.onend?.();
    await expect(l.result).resolves.toBe('नमस्ते रमेश जी');
  });
  it('reports a blocked microphone', async () => {
    const l = listen();
    FakeRecognition.last.onerror?.({ error: 'not-allowed' });
    FakeRecognition.last.onend?.();
    await expect(l.result).rejects.toMatchObject({ problem: 'blocked' } satisfies Partial<VoiceError>);
  });
  it('treats silence as nothing said, not as an error', async () => {
    const l = listen();
    FakeRecognition.last.onerror?.({ error: 'no-speech' });
    FakeRecognition.last.onend?.();
    await expect(l.result).resolves.toBe('');
  });
  it('does not hang when the browser never sends "end"', async () => {
    const l = listen();
    l.stop();
    await vi.advanceTimersByTimeAsync(2600);
    await expect(l.result).resolves.toBe('');
  });
  it('stops at once when the call ends', async () => {
    const call = new AbortController();
    const l = listen(call.signal);
    call.abort();
    expect(FakeRecognition.last.abort).toHaveBeenCalled();
    await expect(l.result).resolves.toBe('');
  });
});

describe('speaking', () => {
  const synth = (speak: (u: SpeechSynthesisUtterance) => void) =>
    vi.stubGlobal('speechSynthesis', { getVoices: () => [v('Rishi', 'en-IN')], cancel: vi.fn(), speak });
  const run = () => {
    let done = false;
    const stop = new AbortController();
    void speakWithBrowser('A line of forty characters, more or less', { locale: 'en', voice, signal: stop.signal }).then(() => (done = true));
    return { stop, isDone: () => done };
  };
  it('gives reading time when the browser skips the voice', async () => {
    synth((u) => u.onend?.({} as SpeechSynthesisEvent));
    const r = run();
    await vi.advanceTimersByTimeAsync(1000);
    expect(r.isDone()).toBe(false);
    await vi.advanceTimersByTimeAsync(1500);
    expect(r.isDone()).toBe(true);
  });
  it('ends straight after real speech', async () => {
    synth((u) => {
      u.onstart?.({} as SpeechSynthesisEvent);
      setTimeout(() => u.onend?.({} as SpeechSynthesisEvent), 500);
    });
    const r = run();
    await vi.advanceTimersByTimeAsync(520);
    expect(r.isDone()).toBe(true);
  });
  it('stops when interrupted', async () => {
    synth((u) => u.onstart?.({} as SpeechSynthesisEvent));
    const r = run();
    await vi.advanceTimersByTimeAsync(10);
    r.stop.abort();
    await vi.advanceTimersByTimeAsync(1);
    expect(r.isDone()).toBe(true);
  });
});

describe('choosing a voice', () => {
  const mac = [v('Samantha', 'en-US'), v('Lekha', 'hi-IN'), v('Rishi', 'en-IN'), v('Tara', 'en_IN')];
  it('matches language first, then gender', () => {
    expect(pickVoice(mac, 'en', 'male')?.name).toBe('Rishi');
    expect(pickVoice(mac, 'en', 'female')?.name).toBe('Tara');
    expect(pickVoice(mac, 'hi', 'male')?.name).toBe('Lekha');
    expect(pickVoice([mac[0]], 'en', 'male')?.name).toBe('Samantha');
    expect(pickVoice([], 'hi', 'male')).toBeNull();
  });
});
