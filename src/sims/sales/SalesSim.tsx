'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SimModuleProps, TaskResult, TelemetryEvent } from '@/contracts';
import { ProgressBar, Toast } from '@/sims/sales/ui/kit';
import { salesEvents, type SalesEvent } from './events';
import { LocaleContext, tr } from './i18n';
import { createLlmClient } from './llm';
import type { PanelProps, PanelResult, Threads } from './panel';
import { VoiceCall } from './panels/CallScreen';
import { CrmBoard } from './panels/CrmBoard';
import { MatchQuiz } from './panels/MatchQuiz';
import { Mentor } from './panels/Mentor';
import { FollowUp, Outreach } from './panels/MessageComposer';
import { ProductIntro } from './panels/ProductIntro';
import { ProspectReply } from './panels/ProspectReply';
import { MorningTarget, WrapUp } from './panels/Simple';
import type { Pipeline } from './types';

const NEW_PIPELINE: Pipeline = { ramesh: 'prospect', farida: 'prospect', vikram: 'prospect' };

const simTime = (atMinute: number) => {
  const total = 9 * 60 + atMinute;
  const hour = Math.floor(total / 60);
  return `${hour > 12 ? hour - 12 : hour}:${String(total % 60).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
};

/** Plays one session: shows each event in order, reports every step, and finishes exactly once. */
export function SalesSim({ scenario, session, locale, mentor, onTelemetry, onComplete }: SimModuleProps) {
  const events = useMemo(() => salesEvents(session.events), [session]);
  const opening = events.find((e) => e.type === 'morning_target');
  const start = opening?.type === 'morning_target' ? opening.payload : null;

  const [index, setIndex] = useState(0);
  const [actual, setActual] = useState<Pipeline>(start?.pipeline ?? NEW_PIPELINE);
  const [board, setBoard] = useState<Pipeline>(start?.pipeline ?? NEW_PIPELINE);
  const [threads, setThreads] = useState<Threads>({});
  const [results, setResults] = useState<TaskResult[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [llm] = useState(() => createLlmClient());
  const closeToast = useCallback(() => setToast(null), []);

  const current = events[index] as SalesEvent | undefined;
  const run = useRef({ startedAt: 0, hints: 0, startedId: '', finished: false });
  const stage = useRef<HTMLDivElement>(null);

  // The newest callbacks and event, readable from the unmount effect below.
  const latest = useRef({ onTelemetry, current });
  useEffect(() => {
    latest.current = { onTelemetry, current };
  });

  const send = useCallback(
    (kind: TelemetryEvent['kind'], eventId: string, data?: Record<string, unknown>) =>
      latest.current.onTelemetry({ ts: Date.now(), scenarioId: scenario.id, sessionId: session.id, eventId, kind, data }),
    [scenario.id, session.id],
  );

  useEffect(() => {
    if (!current || run.current.startedId === current.id) return;
    run.current = { ...run.current, startedAt: Date.now(), hints: 0, startedId: current.id };
    send('started', current.id);
    if (index > 0) {
      stage.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
  }, [current, index, send]);

  // Leaving early counts as abandoned. The timer ignores React's development-only remount.
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    clearTimeout(leaveTimer.current);
    return () => {
      leaveTimer.current = setTimeout(() => {
        const event = latest.current.current;
        if (!run.current.finished && event) send('abandoned', event.id);
      }, 0);
    };
  }, [send]);

  if (!current) return null;

  const hintUsed = () => {
    run.current.hints += 1;
    send('hint_used', current.id, { count: run.current.hints });
  };

  const done = (result: PanelResult | null) => {
    // A double click must not finish an event twice.
    if (run.current.finished || run.current.startedId !== current.id) return;
    run.current.startedId = `${current.id}:done`;
    let all = results;
    if (result) {
      const task: TaskResult = {
        eventId: current.id,
        skills: current.skills,
        ...result,
        timeSec: Math.round((Date.now() - run.current.startedAt) / 1000),
        hintsUsed: run.current.hints,
      };
      all = [...results, task];
      setResults(all);
    }
    send('completed', current.id, result ? { score: result.score, outcome: result.outcome } : undefined);
    if (index === events.length - 1) {
      run.current.finished = true;
      onComplete({ scenarioId: scenario.id, sessionId: session.id, tasks: all });
    } else setIndex(index + 1);
  };

  const panel: Omit<PanelProps<never>, 'event'> = {
    locale, llm, actual, board, setBoard, threads, results,
    target: start?.target ?? null,
    setThread: (id, messages, score) => setThreads((t) => ({ ...t, [id]: { messages, score } })),
    moveActual: (id, to) => setActual((p) => ({ ...p, [id]: to })),
    onAction: (data) => send('action', current.id, data),
    onHint: hintUsed,
    onToast: setToast,
    onDone: done,
  };

  return (
    <LocaleContext value={locale}>
      <div className="mx-auto w-full max-w-6xl px-4 py-4 text-ink lg:px-8">
        <header className="mb-5">
          <div className="mb-2 flex items-baseline justify-between text-sm text-muted">
            <span>{`${session.label} · ${simTime(current.atMinute)}`}</span>
            <span>{tr(locale, '{n} of {total}', { n: index + 1, total: events.length })}</span>
          </div>
          <ProgressBar value={index} max={events.length - 1} label={tr(locale, 'Progress through the day')} />
        </header>
        <div ref={stage} tabIndex={-1} key={current.id} className="outline-none">
          <Panel event={current} {...panel} />
          {current.type !== 'voice_call' && !!current.mentorHints?.length && (
            <Mentor hints={current.mentorHints} scenarioId={scenario.id} eventId={current.id} mentor={mentor} onHint={hintUsed} />
          )}
        </div>
        {toast && <Toast onClose={closeToast}>{toast}</Toast>}
      </div>
    </LocaleContext>
  );
}

function Panel({ event, ...rest }: { event: SalesEvent } & Omit<PanelProps<never>, 'event'>) {
  switch (event.type) {
    case 'morning_target': return <MorningTarget event={event} {...rest} />;
    case 'product_intro': return <ProductIntro event={event} {...rest} />;
    case 'match_quiz': return <MatchQuiz event={event} {...rest} />;
    case 'outreach': return <Outreach event={event} {...rest} />;
    case 'prospect_reply': return <ProspectReply event={event} {...rest} />;
    case 'follow_up': return <FollowUp event={event} {...rest} />;
    case 'voice_call': return <VoiceCall event={event} {...rest} />;
    case 'crm_update': return <CrmBoard event={event} {...rest} />;
    case 'wrap_up': return <WrapUp event={event} {...rest} />;
  }
}
