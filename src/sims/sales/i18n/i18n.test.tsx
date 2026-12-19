import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import salesModule from '../index';
import { initialState } from '../call/rules';
import { LlmUnavailable, type LlmClient } from '../llm';
import { personaIds, personas } from '../personas';
import { product, quizItems } from '../product';
import { callNote, scoreMessage } from '../scoring';
import { tr, trData } from './index';

const offline: LlmClient = { json: async () => Promise.reject(new LlmUnavailable()) };
const hindi = salesModule.scenarios.filter((s) => s.locale === 'hi');
const DEVANAGARI = /[\u0900-\u097F]/;
// Ids, stages and event types are code, not text: one lowercase word, or words joined by - or _.
const isCode = (s: string) => /^[a-z0-9]+([-_][a-z0-9]+)*$/.test(s);

function strings(value: unknown): string[] {
  if (typeof value === 'string') return isCode(value) ? [] : [value];
  return value && typeof value === 'object' ? Object.values(value).flatMap(strings) : [];
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Hindi', () => {
  it('has a Hindi version of every scenario with nothing left in English', () => {
    expect(hindi).toHaveLength(salesModule.scenarios.length / 2);
    expect(strings(hindi).filter((s) => !DEVANAGARI.test(s))).toEqual([]);
  });

  it('covers the customers and the product', () => {
    const people = personaIds.flatMap((id) => {
      const p = personas[id];
      return [p.name, p.firstName, p.shop, p.city, ...p.known, ...p.facts.flatMap((f) => [f.label, f.topic]), p.goal.text, p.message.interested, p.message.unsure];
    });
    const goods = [product.name, product.price, product.quote.text, product.quote.who, ...product.features.flatMap((f) => [f.name, f.text])];
    const quiz = quizItems.flatMap((q) => [q.shop, q.problem, q.why]);
    expect([...people, ...goods, ...quiz].filter((s) => !DEVANAGARI.test(trData('hi', s)))).toEqual([]);
  });

  it('fills in names and numbers', () => {
    expect(tr('hi', '{n} of {total}', { n: 1, total: 5 })).toBe('5 में से 1');
    const note = callNote({ ...initialState, factsFound: ['udhaar', 'stock'], ended: 'goal' }, personas.ramesh, 'hi');
    expect(note).toBe('रमेश के साथ कॉल में 2 परेशानियों में से 2 का पता चला और 15 मिनट के डेमो के लिए हाँ मिली।');
  });

  it.each([
    ['ramesh', 'नमस्ते रमेश जी, शाम को आपकी किराना दुकान पर भीड़ रहती है। दुकान खाता से बिल जल्दी बनता है। क्या 5 मिनट बात हो सकती है?'],
    ['farida', 'नमस्ते फ़रीदा जी, आपकी मेडिकल दुकान के लिए हमारा ऐप दवा एक्सपायर होने से पहले बताता है, समय बचता है। क्या 5 मिनट बात हो सकती है?'],
    ['vikram', 'नमस्ते विक्रम जी, आपके सुपरमार्केट के स्टाफ़ के लिए हमारा ऐप आसान है। क्या 5 मिनट का डेमो दिखा सकते हैं?'],
  ] as const)('gives a good Hindi message to %s full credit and a Hindi reply', async (id, text) => {
    const scored = await scoreMessage({ text, persona: personas[id], locale: 'hi', llm: offline });
    expect(scored.rows.find((r) => r.id === 'personal')?.points).toBe(30);
    expect(scored.band).toBe('interested');
    expect(scored.reply).toMatch(DEVANAGARI);
  });

  it('plays Level 1 with no English on screen', async () => {
    vi.stubGlobal('scrollTo', vi.fn());
    const scenario = hindi[0];
    const onComplete = vi.fn();
    const { container } = render(
      <salesModule.Component scenario={scenario} session={scenario.sessions[0]} locale="hi" mentor={{ ask: async () => 'ठीक' }} onTelemetry={() => {}} onComplete={onComplete} />,
    );
    const english = new Set<string>();
    const look = () => {
      const walk = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const text = walk.currentNode.textContent!.trim();
        if (/[A-Za-z]{3,}/.test(text) && !DEVANAGARI.test(text)) english.add(text);
      }
      container.querySelectorAll('[aria-label],[placeholder]').forEach((el) => {
        const label = el.getAttribute('aria-label') ?? el.getAttribute('placeholder')!;
        if (!DEVANAGARI.test(label)) english.add(label);
      });
    };
    const press = async (name: string) => {
      look();
      await userEvent.click(screen.getByRole('button', { name: (n) => n.includes(name) }));
      look();
    };
    await press('दिन शुरू करें');
    for (let i = 0; i < 3; i++) await press('आगे');
    await press('मैं तैयार हूँ');
    for (const item of quizItems) {
      await press(trData('hi', item.problem));
      await press(trData('hi', product.features.find((f) => f.id === item.feature)!.text));
    }
    await press('जारी रखें');
    await press('मुझे संकेत दीजिए');
    await press('अच्छा सवाल है।');
    await press('जारी रखें');
    await press('दिन पूरा करें');
    expect([...english]).toEqual([]);
    expect(onComplete.mock.calls[0][0].tasks.map((t: { score: number; note: string }) => [t.score, DEVANAGARI.test(t.note)])).toEqual([[100, true], [100, true]]);
  });
});
