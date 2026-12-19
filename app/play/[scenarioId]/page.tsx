'use client';
import { AnimatePresence, motion as m, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Scenario, SessionResult, TelemetryEvent } from '@/src/contracts';
import { Badge, Button, Card, Celebrate, Toast, motion } from '@/src/contracts/ui';
import { Guard } from '@/src/platform/components/Guard';
import { Icon } from '@/src/platform/components/Icon';
import { ConfirmDialog } from '@/src/platform/components/ConfirmDialog';
import { MentorPanel } from '@/src/platform/components/MentorPanel';
import { SimClock } from '@/src/platform/components/SimClock';
import { FeelingCheck } from '@/src/platform/components/FeelingCheck';
import { WhyCollegeCards } from '@/src/platform/components/WhyCollege';
import { IntroVideo } from '@/src/platform/components/IntroVideo';
import { ModuleBoundary } from '@/src/platform/components/ModuleBoundary';
import { findScenario, allModules } from '@/src/platform/registry';
import { BADGES, finishedRuns, levelInfos, newBadges, runXp, startOfTomorrow } from '@/src/platform/game';
import { createMentor } from '@/src/platform/mentor';
import { store } from '@/src/platform/store';
import { GLOSSARY, careerAccent, careerName, careerSoft } from '@/src/platform/content';
import { useLocale, useT, type StringKey } from '@/src/platform/i18n';

type Phase = 'loading' | 'blocked' | 'video' | 'intro' | 'title' | 'playing' | 'feeling' | 'why' | 'done';

export default function PlayPage() {
  return (
    <Guard>
      <Suspense fallback={null}>
        <Player />
      </Suspense>
    </Guard>
  );
}

function Player() {
  const { scenarioId } = useParams<{ scenarioId: string }>();
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const found = useMemo(() => findScenario(scenarioId, locale), [scenarioId, locale]);
  // A finished week can be replayed day by day: ?replay=1&day=2 is its third day.
  const search = useSearchParams();
  const replay = search.has('replay');
  const replayDay = Number(search.get('day')) || 0;

  const [phase, setPhase] = useState<Phase>('loading');
  const [blockedMsg, setBlockedMsg] = useState<StringKey>('player.notFound');
  const [sessionIdx, setSessionIdx] = useState(0);
  const [eventId, setEventId] = useState<string | null>(null);
  const [atMinute, setAtMinute] = useState(0);
  const [mentorOpen, setMentorOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [result, setResult] = useState<SessionResult | null>(null);
  const [earned, setEarned] = useState<string[]>([]);
  const [toastIdx, setToastIdx] = useState(0);
  const completedRef = useRef(false);

  const scenario: Scenario | undefined = found?.scenario;
  const mod = found?.module;
  const session = scenario?.sessions[sessionIdx];
  const accent = careerAccent(scenario?.careerId ?? 'primary');

  // Decide what this visit plays: locked? waiting for tomorrow (week mode)? which session?
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (!found) {
      setBlockedMsg('player.notFound');
      setPhase('blocked');
      return;
    }
    const db = store.snapshot();
    const info = levelInfos(db, found.module).find((l) => l.scenario.id === found.scenario.id);
    let block: StringKey | null = null;
    let idx = 0;
    if (!info) {
      // Scenario exists but isn't the one chosen for this student's mode/language: allow it standalone.
      idx = 0;
    } else if (info.status === 'locked') block = 'player.locked';
    else if (info.status === 'current') {
      idx = info.nextSessionIndex ?? 0;
      if (info.nextUnlockAt > Date.now() && !replay) block = 'player.waitDay';
    } else if (replay) idx = Math.min(Math.max(0, replayDay), found.scenario.sessions.length - 1);
    setResult(null);
    setEarned([]);
    setEventId(null);
    setMentorOpen(false);
    if (block) {
      setBlockedMsg(block);
      setPhase('blocked');
      return;
    }
    setSessionIdx(idx);
    const firstEver = found.scenario.level === 1 && idx === 0 && !finishedRuns(db, found.scenario.careerId).size;
    if (firstEver) {
      const careerId = found.scenario.careerId;
      fetch('/videos/index.json')
        .then((r) => (r.ok ? r.json() : { available: [] }))
        .then((v: { available?: string[] }) => setPhase(v.available?.includes(careerId) ? 'video' : 'intro'))
        .catch(() => setPhase('intro'));
    } else setPhase('intro');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [found, replay, replayDay]);

  const onTelemetry = useCallback(
    (e: TelemetryEvent) => {
      store.logTelemetry(e);
      if (e.kind === 'started') {
        setEventId(e.eventId);
        const ev = session?.events.find((x) => x.id === e.eventId);
        if (ev) setAtMinute(ev.atMinute);
      }
    },
    [session],
  );

  const mentor = useMemo(
    () => (scenario && session ? createMentor({ scenario, sessionId: session.id, locale, onTelemetry }) : null),
    [scenario, session, locale, onTelemetry],
  );

  // Leaving mid-way asks first: browser back, tab close and the in-app back button.
  useEffect(() => {
    if (phase !== 'playing') return;
    history.pushState({ sim: true }, '');
    const onPop = () => {
      history.pushState({ sim: true }, '');
      setConfirmLeave(true);
    };
    const onUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('popstate', onPop);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [phase]);

  // The 1-second "Your day at X starts" title card.
  useEffect(() => {
    if (phase !== 'title') return;
    const id = setTimeout(() => setPhase('playing'), 1000);
    return () => clearTimeout(id);
  }, [phase]);

  if (phase === 'loading') return <div className="min-h-dvh" aria-busy="true" />;

  if (phase === 'blocked' || !scenario || !mod || !session || !mentor) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
        <Icon name={blockedMsg === 'player.notFound' ? 'compass' : 'lock'} size={40} />
        <p className="text-lg">{t(blockedMsg)}</p>
        <Link href={scenario ? `/careers/${scenario.careerId}` : '/home'} className="font-semibold text-primary underline">
          {t('done.backMap')}
        </Link>
      </main>
    );
  }

  const mapHref = `/careers/${scenario.careerId}`;

  const begin = () => {
    completedRef.current = false;
    store.startRun({ scenarioId: scenario.id, sessionId: session.id, careerId: scenario.careerId, level: scenario.level });
    setEventId(session.events[0]?.id ?? null);
    setAtMinute(session.events[0]?.atMinute ?? 0);
    setPhase('title');
  };

  const leave = () => {
    store.logTelemetry({ ts: Date.now(), scenarioId: scenario.id, sessionId: session.id, eventId: eventId ?? '', kind: 'abandoned' });
    setConfirmLeave(false);
    setPhase('intro');
    router.replace(mapHref);
  };

  const onComplete = (r: SessionResult) => {
    if (completedRef.current) return; // contract: exactly once, but never trust it twice
    completedRef.current = true;
    store.finishRun(r);
    setResult(r);
    setMentorOpen(false);
    setPhase('feeling');
  };

  const afterWhy = () => {
    const hasMore = sessionIdx + 1 < scenario.sessions.length;
    if (scenario.duration === 'week' && hasMore) store.setWeekUnlock(scenario.id, startOfTomorrow());
    const ids = newBadges(store.snapshot(), allModules);
    store.addBadges(ids);
    setEarned(ids);
    setToastIdx(0);
    setPhase('done');
  };

  const glossary = scenario.level === 1 ? GLOSSARY[scenario.careerId]?.[locale] : undefined;
  const usedSkills = new Set([...(result?.tasks.flatMap((x) => x.skills) ?? []), ...session.events.flatMap((e) => e.skills)]);
  const why = scenario.whyCollege.filter((w) => usedSkills.has(w.skill));

  return (
    <div className="min-h-dvh" lang={locale}>
      {phase === 'video' && <IntroVideo careerId={scenario.careerId} title={careerName(mod, locale)} onDone={() => setPhase('intro')} />}

      {phase === 'intro' && (
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 p-4">
          <header className="flex items-center gap-2">
            <Link href={mapHref} aria-label={t('common.back')} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-sunken">
              <Icon name="back" />
            </Link>
            <Badge tone={scenario.careerId === 'sales' ? 'sales' : scenario.careerId === 'swe' ? 'swe' : 'neutral'}>{careerName(mod, locale)}</Badge>
            <span className="text-sm text-muted">
              {t('map.level', { n: scenario.level })} · {session.label}
            </span>
          </header>
          <Card className="flex flex-col gap-2 border-t-8" style={{ borderTopColor: accent }}>
            <p className="text-sm font-semibold uppercase tracking-wide" style={{ color: accent }}>
              {scenario.intro.company}
            </p>
            <h1 className="text-2xl font-bold">{scenario.title}</h1>
            <p>{scenario.intro.brief}</p>
            <p className="text-sm text-muted">
              {t('player.yourRole')}: <strong className="text-ink">{scenario.intro.role}</strong>
            </p>
          </Card>
          {glossary && (
            <section className="flex flex-col gap-2 rounded-[var(--radius)] p-4" style={{ background: careerSoft(scenario.careerId) }}>
              <h2 className="flex items-center gap-2 font-bold">
                <Icon name="chat" size={20} />
                {t('player.words')}
              </h2>
              <dl className="flex flex-col gap-2">
                {glossary.map((g) => (
                  <div key={g.word}>
                    <dt className="font-semibold">{g.word}</dt>
                    <dd className="text-sm">{g.meaning}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          <Button size="lg" accent={accent} onClick={begin} className="mt-auto">
            {t('player.begin')}
          </Button>
        </main>
      )}

      <AnimatePresence>
        {phase === 'title' && (
          <m.div
            key="title"
            className="fixed inset-0 z-50 flex items-center justify-center p-6 text-center text-on-accent"
            style={{ background: accent }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: motion.fast }}
          >
            <m.p
              className="text-3xl font-bold"
              initial={reduce ? false : { y: 16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ duration: motion.base, ease: motion.ease }}
            >
              {t('player.startsAt', { company: scenario.intro.company })}
            </m.p>
          </m.div>
        )}
      </AnimatePresence>

      {(phase === 'playing' || phase === 'title') && (
        <div className="flex min-h-dvh flex-col">
          <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-raised px-2 py-1">
            <Button variant="ghost" size="icon" aria-label={t('player.leave')} onClick={() => setConfirmLeave(true)}>
              <Icon name="back" />
            </Button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold" style={{ color: accent }}>
                {scenario.intro.company}
              </p>
              <p className="truncate text-xs text-muted">{session.label}</p>
            </div>
            <SimClock atMinute={atMinute} />
            <Button variant="secondary" accent={accent} onClick={() => setMentorOpen(true)} aria-haspopup="dialog" className="px-3">
              <Icon name="chat" size={20} />
              <span className="hidden sm:inline">{t('player.mentor')}</span>
              <span className="sr-only sm:hidden">{t('player.mentor')}</span>
            </Button>
          </header>
          <main
            className="w-full flex-1"
            style={{ ['--career-accent' as string]: accent, ['--career-accent-soft' as string]: careerSoft(scenario.careerId) } as React.CSSProperties}
          >
            <ModuleBoundary
              fallback={
                <p role="alert" className="p-6 text-danger">
                  {t('player.crashed')}
                </p>
              }
            >
              <mod.Component
                scenario={scenario}
                session={session}
                locale={locale}
                mentor={mentor}
                onTelemetry={onTelemetry}
                onComplete={onComplete}
              />
            </ModuleBoundary>
          </main>
          <MentorPanel
            open={mentorOpen}
            onClose={() => setMentorOpen(false)}
            mentor={mentor}
            scenarioId={scenario.id}
            eventId={eventId}
            accent={accent}
          />
        </div>
      )}

      {phase === 'feeling' && (
        <main className="flex min-h-dvh items-center">
          <FeelingCheck
            accent={accent}
            onDone={(f) => {
              store.saveFeeling(scenario.id, session.id, f);
              setPhase('why');
            }}
          />
        </main>
      )}

      {phase === 'why' && (
        <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-5 p-4">
          <WhyCollegeCards links={why} accent={accent} />
          {!why.length && <p className="text-muted">{t('done.title')}</p>}
          <Button size="lg" accent={accent} onClick={afterWhy} className="mt-auto">
            {t('common.continue')}
          </Button>
        </main>
      )}

      {phase === 'done' && <Done scenarioId={scenario.id} sessionId={session.id} accent={accent} mapHref={mapHref} nextReplayDay={replay && sessionIdx + 1 < scenario.sessions.length ? sessionIdx + 1 : null} />}

      {phase === 'done' && earned.length > 0 && <Celebrate burstKey={toastIdx} />}
      <Toast open={phase === 'done' && toastIdx < earned.length} tone="xp" onClose={() => setToastIdx((i) => i + 1)}>
        {(() => {
          const b = BADGES.find((x) => x.id === earned[toastIdx]);
          if (!b) return null;
          return (
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-xp text-on-accent">
                <Icon name={b.icon} size={26} />
              </span>
              <div>
                <p className="text-sm font-semibold text-xp">{t('badge.earned')}</p>
                <p className="text-lg font-bold">{t(b.label as StringKey)}</p>
              </div>
            </div>
          );
        })()}
      </Toast>

      <ConfirmDialog
        open={confirmLeave}
        message={t('player.leaveQ')}
        confirmLabel={t('player.leaveYes')}
        cancelLabel={t('player.leaveNo')}
        onConfirm={leave}
        onCancel={() => setConfirmLeave(false)}
        danger
      />
    </div>
  );
}

function Done({ scenarioId, sessionId, accent, mapHref, nextReplayDay }: { scenarioId: string; sessionId: string; accent: string; mapHref: string; nextReplayDay: number | null }) {
  const t = useT();
  const db = store.snapshot();
  const run = [...db.runs].reverse().find((r) => r.scenarioId === scenarioId && r.sessionId === sessionId && r.finishedAt);
  const xp = run ? runXp(db, run) : 0;
  const found = findScenario(scenarioId)!;
  const infos = levelInfos(db, found.module);
  const mine = infos.find((l) => l.scenario.id === scenarioId);
  const next = infos.find((l) => l.status === 'current');
  const moreThisWeek = mine && mine.status !== 'done';

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 p-6 text-center">
      <span className="flex h-20 w-20 items-center justify-center rounded-full text-on-accent" style={{ background: accent }}>
        <Icon name="check" size={44} />
      </span>
      <h1 className="text-2xl font-bold">{t('done.title')}</h1>
      <p className="text-3xl font-bold text-xp">{t('done.xp', { n: xp })}</p>
      {moreThisWeek && <p className="text-muted">{t('done.weekNext')}</p>}
      <div className="flex w-full flex-col gap-2">
        {!moreThisWeek && nextReplayDay !== null && (
          <Link
            href={`/play/${scenarioId}?replay=1&day=${nextReplayDay}`}
            className="flex min-h-12 items-center justify-center rounded-[var(--radius)] font-semibold text-on-accent"
            style={{ background: accent }}
          >
            {t('done.replayNextDay')}
          </Link>
        )}
        {!moreThisWeek && next && next.scenario.id !== scenarioId && (
          <Link
            href={`/play/${next.scenario.id}`}
            className="flex min-h-12 items-center justify-center rounded-[var(--radius)] font-semibold text-on-accent"
            style={{ background: accent }}
          >
            {t('done.nextLevel', { n: next.level })}
          </Link>
        )}
        <Link href={mapHref} className="flex min-h-12 items-center justify-center rounded-[var(--radius)] border border-line bg-raised font-semibold">
          {t('done.backMap')}
        </Link>
      </div>
    </main>
  );
}
