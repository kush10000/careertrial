import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { TelemetryEvent } from '@/contracts';
import salesModule from './index';
import { quizItems, product } from './product';

beforeEach(() => void vi.stubGlobal('scrollTo', vi.fn()));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount(scenarioId: string) {
  const scenario = salesModule.scenarios.find((s) => s.id === scenarioId)!;
  const events: TelemetryEvent[] = [];
  const onComplete = vi.fn();
  const view = render(
    <StrictMode>
      <salesModule.Component
        scenario={scenario} session={scenario.sessions[0]} locale="en"
        mentor={{ ask: async () => 'ok' }} onTelemetry={(e) => events.push(e)} onComplete={onComplete}
      />
    </StrictMode>,
  );
  return { events, onComplete, ...view };
}
const press = (name: RegExp | string) => userEvent.click(screen.getByRole('button', { name }));

it('plays Level 1 to the end and completes exactly once', async () => {
  const { events, onComplete, unmount } = mount('sales-l1-day');
  await press('Start the day');
  for (let i = 0; i < 3; i++) await press('Next');
  await press(/I’m ready/);
  for (const item of quizItems) {
    await press(new RegExp(item.problem.slice(0, 20)));
    await press(new RegExp(product.features.find((f) => f.id === item.feature)!.text.slice(0, 20)));
  }
  await press('Continue');
  await press('Give me a hint');
  await press(/^Good question/);
  await press('Continue');
  await userEvent.dblClick(screen.getByRole('button', { name: 'Finish the day' }));

  expect(onComplete).toHaveBeenCalledTimes(1);
  expect(onComplete.mock.calls[0][0]).toMatchObject({
    scenarioId: 'sales-l1-day',
    tasks: [
      { eventId: 'l1-match', score: 100, outcome: 'success', hintsUsed: 0 },
      { eventId: 'l1-reply', score: 100, outcome: 'success', hintsUsed: 1 },
    ],
  });
  expect(events.filter((e) => e.kind === 'started').map((e) => e.eventId)).toEqual([
    'l1-target', 'l1-intro', 'l1-match', 'l1-reply', 'l1-wrap',
  ]);
  unmount();
  await new Promise((r) => setTimeout(r, 20));
  expect(events.some((e) => e.kind === 'abandoned')).toBe(false);
});

it('reports "abandoned" once when the student leaves early', async () => {
  const { events, onComplete, unmount } = mount('sales-l3-day');
  await press('Start the day');
  unmount();
  await waitFor(() => expect(events.filter((e) => e.kind === 'abandoned').map((e) => e.eventId)).toEqual(['l3-reply']));
  expect(onComplete).not.toHaveBeenCalled();
});

it('has valid scenarios: unique ids, known events, one wrap-up at the end', () => {
  const ids = salesModule.scenarios.flatMap((s) => s.sessions.flatMap((x) => x.events.map((e) => `${s.id}/${s.locale}/${e.id}`)));
  expect(new Set(ids).size).toBe(ids.length);
  for (const s of salesModule.scenarios) {
    expect(s.sessions).toHaveLength(s.duration === 'week' ? 5 : 1);
    for (const session of s.sessions) {
      expect(session.events[0].type).toBe('morning_target');
      expect(session.events.at(-1)?.type).toBe('wrap_up');
    }
  }
});
