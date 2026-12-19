'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react';
import type { Locale } from '@/contracts';
import { Badge, Button, Card } from '@/sims/sales/ui/kit';
import { CALL_LIMIT_SEC, CallController, type CallSnapshot } from '../call/controller';
import { clock, phaseLabel, problemText, whisper } from '../call/copy';
import { useTr } from '../i18n';
import type { PanelProps } from '../panel';
import { personas } from '../personas';
import { scoreCall, type Scorecard as ScorecardData } from '../scoring';
import type { Persona } from '../types';
import { Avatar, type AvatarMood } from '../ui/Avatar';
import { chooseEngine, type VoiceEngine } from '../voice';
import { PersonaCard } from './PersonaCards';
import { Scorecard } from './Scorecard';

const HOLD_MS = 350;
const STUCK_SEC = 10;
const WHISPER_GAP_SEC = 60;

export function VoiceCall({ event, locale, llm, moveActual, onAction, onHint, onDone }: PanelProps<'voice_call'>) {
  const { personaId, goal, plan } = event.payload;
  const { t, d } = useTr();
  const persona = personas[personaId];
  const name = d(persona.firstName);
  const [language, setLanguage] = useState<Locale>(locale);
  const [call, setCall] = useState<CallController | null>(null);
  const [starting, setStarting] = useState(false);
  const [ended, setEnded] = useState<{ snapshot: CallSnapshot; card: ScorecardData | null } | null>(null);
  const leaving = useRef(new AbortController());

  useEffect(() => {
    const controller = new AbortController();
    leaving.current = controller;
    return () => controller.abort();
  }, []);
  useEffect(() => () => call?.dispose(), [call]);

  async function dial() {
    setStarting(true);
    const engine: VoiceEngine = await chooseEngine();
    if (leaving.current.signal.aborted) return;
    onAction({ call: 'started', voice: engine.id, language });
    setEnded(null);
    setCall(new CallController({ persona, locale: language, engine, llm }));
    setStarting(false);
  }

  async function finish(snapshot: CallSnapshot) {
    setCall(null);
    setEnded({ snapshot, card: null });
    const signal = leaving.current.signal;
    try {
      const card = await scoreCall({ lines: snapshot.lines, state: snapshot.state, persona, locale, llm, signal });
      if (signal.aborted) return;
      setEnded({ snapshot, card });
      // The transcript is text only. Audio is never kept anywhere.
      onAction({
        call: 'scored',
        score: card.score,
        factsFound: snapshot.state.factsFound,
        ended: snapshot.state.ended,
        seconds: snapshot.seconds,
        customer: snapshot.scripted ? 'scripted' : 'ai',
        transcript: snapshot.lines.map(({ speaker, text }) => ({ speaker, text })),
      });
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  if (call) return <LiveCall call={call} persona={persona} callLanguage={language} goal={goal} plan={plan} onHint={onHint} onEnded={finish} />;

  if (ended) {
    if (!ended.card) return <p role="status" className="py-20 text-center text-lg text-muted">{t('Looking at how the call went…')}</p>;
    const { card, snapshot } = ended;
    return (
      <Scorecard
        card={card}
        lines={snapshot.lines}
        persona={persona}
        onRetry={() => {
          onAction({ call: 'retry' });
          setEnded(null);
        }}
        onDone={() => {
          moveActual(personaId, snapshot.state.ended === 'goal' ? 'demo_booked' : 'call_done');
          onDone({ score: card.score, outcome: card.outcome, note: card.note });
        }}
      />
    );
  }

  return (
    <section>
      <h2 className="text-2xl font-bold">{t('Get ready to call {name}', { name })}</h2>
      <p className="mt-1 text-muted">{t('{goal}.', { goal })}</p>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <PersonaCard id={personaId} />
        <Card>
          <h3 className="font-semibold">{t('Your call plan')}</h3>
          <ol className="mt-3 space-y-2">
            {plan.map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-sm text-accent">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <fieldset className="mt-6">
            <legend className="text-sm font-semibold">{t('Language for this call')}</legend>
            <div className="mt-2 inline-flex rounded-full bg-tile p-1">
              {(['en', 'hi'] as const).map((l) => (
                <label key={l} className="cursor-pointer">
                  <input type="radio" name="call-language" value={l} checked={language === l} onChange={() => setLanguage(l)} className="peer sr-only" />
                  <span className="block min-h-9 rounded-full px-4 py-1.5 text-sm peer-checked:bg-canvas peer-checked:font-semibold peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand">
                    {l === 'en' ? 'English' : 'हिन्दी'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-6 text-sm text-muted">
            {t('Your browser will ask to use the microphone, so {name} can hear you. It is on only while you press the button. Your voice is sent to a speech service to turn it into text. This app never saves it, but the service may keep a copy. You can also type.', { name })}
          </p>
          <Button className="mt-5 w-full" disabled={starting} onClick={() => void dial()}>
            {t('Call {name}', { name })}
          </Button>
        </Card>
      </div>
    </section>
  );
}

const moods: Record<CallSnapshot['phase'], AvatarMood> = {
  ringing: 'ringing', listening: 'listening', thinking: 'thinking', speaking: 'speaking', ended: 'still',
};

function LiveCall({ call, persona, callLanguage, goal, plan, onHint, onEnded }: {
  call: CallController;
  persona: Persona;
  callLanguage: Locale;
  goal: string;
  plan: string[];
  onHint(): void;
  onEnded(snapshot: CallSnapshot): void;
}) {
  const { locale, t, d } = useTr();
  const s = useSyncExternalStore(call.subscribe, call.getSnapshot, call.getSnapshot);
  const pressedAt = useRef(0);
  const log = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState('');
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => void call.start(), [call]);
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [s.lines, s.partial, s.phase]);

  // The mentor whispers when the student has been silent for 10 s, at most once a minute.
  const waiting = s.phase === 'listening' && !s.recording && !draft;
  const lastWhisper = useRef(0);
  useEffect(() => {
    if (!waiting) return;
    const id = setTimeout(() => {
      const { state } = call.getSnapshot();
      if (Date.now() - lastWhisper.current < WHISPER_GAP_SEC * 1000) return;
      lastWhisper.current = Date.now();
      setHint(whisper(state, persona, locale));
    }, STUCK_SEC * 1000);
    return () => clearTimeout(id);
  }, [waiting, call, persona, locale]);

  const canTalk = (s.phase === 'listening' || s.phase === 'speaking') && !s.state.ended;
  const toggle = () => {
    if (s.recording) call.stopTalking();
    else if (canTalk) {
      setHint(null);
      void call.talk();
    }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !canTalk) return;
    void call.type(draft);
    setDraft('');
    setHint(null);
  };

  const label = phaseLabel(s.phase, persona, callLanguage, clock(s.seconds));
  const hold = t(s.recording ? 'Let go, or tap, to send' : s.phase === 'speaking' ? 'Tap to interrupt' : 'Hold to talk, or tap once');
  const count = { n: s.state.factsFound.length, total: persona.facts.length };

  const notes = (
    <>
      <p className="font-semibold">{t('Goal')}</p>
      <p className="text-muted">{goal}</p>
      <p className="mt-2">
        {t('Problems found: {n} of {total}', count)}
      </p>
      {persona.facts
        .filter((f) => s.state.factsFound.includes(f.id))
        .map((f) => (
          <p key={f.id} className="mt-1 rounded-[var(--radius)] bg-accent-soft px-2.5 py-1.5 text-accent">
            {d(f.label)}
          </p>
        ))}
      <details className="mt-3" open>
        <summary className="cursor-pointer font-semibold">{t('Call plan')}</summary>
        <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted">
          {plan.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ol>
      </details>
    </>
  );

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-canvas" role="dialog" aria-modal="true" aria-label={t('Call with {name}', { name: d(persona.name) })}>
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div>
          <p className="font-semibold">{d(persona.name)}</p>
          <p className="text-sm text-muted first-letter:uppercase">{`${d(persona.shop)}, ${d(persona.city)}`}</p>
        </div>
        <div className="flex items-center gap-3">
          {s.scripted && <Badge tone="warn"><span className="max-sm:hidden">{t('Practice customer,')}&nbsp;</span>{t('AI is off')}</Badge>}
          <span className="whitespace-nowrap text-lg tabular-nums">
            {clock(s.seconds)}
            <span className="text-sm text-muted max-sm:hidden"> / {clock(CALL_LIMIT_SEC)}</span>
          </span>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-5xl flex-1 grid-rows-[auto_1fr] gap-4 px-4 py-4 md:grid-cols-[300px_1fr] md:grid-rows-1">
        <aside className="flex flex-col items-center gap-3 md:overflow-y-auto">
          <div className="flex items-center gap-4 md:flex-col md:gap-3 md:pt-2">
            <div className="hidden md:block">
              <Avatar id={persona.id} mood={moods[s.phase]} size={140} />
            </div>
            <div className="md:hidden">
              <Avatar id={persona.id} mood={moods[s.phase]} size={72} />
            </div>
            <p role="status" className="flex items-center gap-2 text-lg font-semibold">
              <PhaseIcon phase={s.phase} />
              {label}
            </p>
          </div>
          <Card className="hidden w-full p-4 text-sm md:block">{notes}</Card>
          <details className="w-full rounded-[var(--radius)] border border-line p-3 text-sm md:hidden">
            <summary className="cursor-pointer font-semibold">
              {t('Goal and plan · {n} of {total} problems found', count)}
            </summary>
            <div className="mt-2 max-h-48 overflow-y-auto">{notes}</div>
          </details>
        </aside>

        <div ref={log} role="log" aria-label={t('Live transcript')} tabIndex={0} className="min-h-0 space-y-3 overflow-y-auto rounded-[var(--radius)] bg-tile p-4">
          {s.lines.map((l) => (
            <div key={l.id} className={l.speaker === 'rep' ? 'text-right' : ''}>
              <span className="text-xs text-muted">{l.speaker === 'rep' ? t('You') : d(persona.firstName)}</span>
              <p className={`w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-left ${l.speaker === 'rep' ? 'ml-auto rounded-br-sm bg-brand text-on-accent' : 'rounded-bl-sm bg-canvas'}`}>
                {l.text}
              </p>
            </div>
          ))}
          {s.recording && (
            <p className="ml-auto w-fit max-w-[85%] rounded-2xl border border-dashed border-brand px-4 py-2.5 text-muted">{s.partial || t('Listening to you…')}</p>
          )}
        </div>
      </div>

      <footer className="border-t border-line px-4 pb-5 pt-3">
        <div className="mx-auto max-w-2xl">
          <div className="min-h-6 text-center text-sm" aria-live="polite">
            {s.problem ? <p className="text-bad">{t(problemText[s.problem])}</p> : hint && <p className="text-accent">{t('Mentor whispers: {hint}', { hint })}</p>}
          </div>
          <div className={`mt-2 items-center justify-center gap-8 ${s.phase === 'ended' ? 'hidden' : 'flex'}`}>
            <div className="w-28 text-center">
              <Button
                variant="ghost"
                className="whitespace-nowrap px-3 text-sm"
                onClick={() => {
                  setHint(whisper(s.state, persona, locale));
                  onHint();
                }}
              >
                {t('Need a hint')}
              </Button>
            </div>
            <div className="text-center">
              <button
                type="button"
                disabled={!canTalk}
                aria-pressed={s.recording}
                aria-label={hold}
                className={`relative grid size-[72px] touch-none select-none place-items-center rounded-full text-on-accent transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand disabled:bg-line disabled:text-muted ${s.recording ? 'scale-110 bg-bad' : 'bg-accent'}`}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  pressedAt.current = s.recording ? 0 : Date.now();
                  toggle();
                }}
                onPointerUp={() => {
                  if (pressedAt.current && Date.now() - pressedAt.current > HOLD_MS) call.stopTalking();
                  pressedAt.current = 0;
                }}
                onPointerCancel={() => call.stopTalking()}
                onContextMenu={(e) => e.preventDefault()}
                // Keyboard and screen-reader presses arrive as a click with no pointer.
                onClick={(e) => e.detail === 0 && toggle()}
              >
                {s.recording ? <Bars level={s.level} /> : <MicIcon />}
              </button>
            </div>
            <div className="w-28 text-center">
              <Button variant="danger" className="whitespace-nowrap px-4 text-sm" onClick={() => call.hangUp()}>
                {t('Hang up')}
              </Button>
            </div>
          </div>
          {s.phase !== 'ended' && <p className="mt-2 text-center text-sm text-muted">{hold}</p>}
          {s.phase === 'ended' ? (
            <div className="py-6 text-center">
              <Button autoFocus onClick={() => onEnded(s)}>
                {t('See how it went')}
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-3 flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={600}
                aria-label={t('Type instead of speaking')}
                placeholder={t('Or type what you want to say')}
                className="min-h-11 min-w-0 flex-1 rounded-[var(--radius)] border border-line px-4 text-base focus-visible:outline-2 focus-visible:outline-brand"
              />
              <Button type="submit" variant="secondary" disabled={!draft.trim() || !canTalk || s.recording}>
                {t('Say it')}
              </Button>
            </form>
          )}
        </div>
      </footer>
    </div>
  );
}

function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
      <path d="M5 11a7 7 0 0014 0M12 18v3" />
    </svg>
  );
}

function Bars({ level }: { level: number }) {
  return (
    <span className="flex h-8 items-center gap-1" aria-hidden>
      {[0.6, 1, 0.75, 0.9, 0.5].map((weight, i) => (
        <span key={i} className="w-1.5 rounded-full bg-white transition-[height] duration-75" style={{ height: `${6 + level * weight * 26}px` }} />
      ))}
    </span>
  );
}

function PhaseIcon({ phase }: { phase: CallSnapshot['phase'] }) {
  if (phase === 'thinking') {
    return (
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-1.5 animate-bounce rounded-full bg-muted motion-reduce:animate-none" style={{ animationDelay: `${i * 120}ms` }} />
        ))}
      </span>
    );
  }
  const color = { ringing: 'bg-warn', listening: 'bg-accent', speaking: 'bg-brand', ended: 'bg-muted' }[phase];
  return <span aria-hidden className={`size-2.5 rounded-full ${color}`} />;
}
