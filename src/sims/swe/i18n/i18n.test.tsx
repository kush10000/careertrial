import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import sweModule from '../index';
import deploys from '../data/deploys.json';
import { candidate, starter } from '../data/code';
import { prompts } from '../panels/ChatPanel';
import { grade, pm } from '../team';
import { tr, trData } from './index';

const hindi = sweModule.scenarios.filter((s) => s.locale === 'hi');
const DEVANAGARI = /[\u0900-\u097F]/;
const isCode = (s: string) => /^[a-z0-9]+([-_][a-z0-9]+)*$/.test(s);
function strings(value: unknown): string[] {
  if (typeof value === 'string') return isCode(value) ? [] : [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

// No AI: the route answers "not configured", as it does without a key.
beforeEach(() => void vi.stubGlobal('fetch', async () => Response.json({ error: 'not_configured' }, { status: 503 })));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('has a Hindi version of every scenario with nothing left in English', () => {
  expect(hindi).toHaveLength(sweModule.scenarios.length / 2);
  expect(strings(hindi).filter((s) => !DEVANAGARI.test(s))).toEqual([]);
  expect(deploys.filter((d) => !DEVANAGARI.test(trData('hi', d.author)))).toEqual([]);
});

it('translates only the comments in the code', () => {
  const code = (s: string) => s.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  expect(code(starter('hi'))).toBe(code(starter('en')));
  expect(starter('hi')).toMatch(DEVANAGARI);
  for (const feature of ['', 'function estimate() { return 1 }']) expect(code(candidate(feature, 'hi'))).toBe(code(candidate(feature, 'en')));
});

it.each(['en', 'hi'] as const)('each suggested question gets exactly its own answer from Mira (%s)', async (locale) => {
  const ids = await Promise.all(prompts.map(async (p) => (await pm(tr(locale, p), locale)).ids));
  expect(ids).toEqual([[0], [1], [2], [3]]);
});

it.each([
  ['बेस टाइम क्या है?', 0],
  ['ज़्यादा आइटम हों तो?', 1],
  ['ज्यादा आइटम हों तो?', 1],
  ['खाली कार्ट पर क्या दिखेगा', 2],
  ['आइटम न हो तो?', 2],
  ['जवाब की यूनिट क्या होगी?', 3],
])('Mira understands a question typed in Hindi: %s', async (q, id) => {
  const r = await pm(q, 'hi');
  expect(r.ids).toContain(id);
  expect(r.reply).toMatch(DEVANAGARI);
});

it('grades a Hindi team update like an English one', async () => {
  const full = await grade('चेकआउट बंद था, 32% ऑर्डर रुक गए।\nहमने #482 को रोलबैक किया।\nआगे एरर की दर पर नज़र रखेंगे।', 'Rollback', 'hi');
  expect(full).toEqual({ score: 100, note: 'टीम को बताया: क्या असर हुआ, क्या किया, आगे क्या होगा।' });
  expect((await grade('पेमेंट रुक गया।\nसब परेशान थे।\nबहुत ऑर्डर थे।', 'Rollback', 'hi')).score).toBe(35);
});

it('plays Level 1 with no English on screen', async () => {
  const scenario = hindi[0];
  const onComplete = vi.fn();
  const { container } = render(
    <sweModule.Component scenario={scenario} session={scenario.sessions[0]} locale="hi" mentor={{ ask: async () => 'ठीक' }} onTelemetry={() => {}} onComplete={onComplete} />,
  );
  const english = new Set<string>();
  const look = () => {
    const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode;
      const text = node.textContent!.trim();
      if (/[A-Za-z]{3,}/.test(text) && !DEVANAGARI.test(text) && !node.parentElement!.closest('.font-mono')) english.add(text);
    }
    container.querySelectorAll('[aria-label]').forEach((el) => !DEVANAGARI.test(el.getAttribute('aria-label')!) && english.add(el.getAttribute('aria-label')!));
  };
  const press = async (name: RegExp) => {
    look();
    await userEvent.click(screen.getByRole('button', { name }));
    look();
  };
  await press(/काम शुरू करें/);
  await press(/संकेत 0\/3/);
  await press(/bill = bill \+ fee/);
  await press(/bill = bill \+ discount/);
  await press(/जारी रखें/);
  await press(/दिन पूरा करें/);
  expect([...english]).toEqual([]);
  expect(onComplete.mock.calls[0][0].tasks).toMatchObject([{ eventId: 'spot_bug', score: 80, hintsUsed: 1, note: 'छूट वाला बग ढूँढा। ग़लत कोशिशें: 1।' }]);
});
