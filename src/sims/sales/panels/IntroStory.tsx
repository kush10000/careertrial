'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { usePrefersReducedMotion } from '@/sims/sales/ui/kit';
import { useTr, type Text } from '../i18n';

const SCENE_MS = 5000;

const person = (x: number, arm: string) => (
  <g stroke="var(--text)" strokeWidth="5" strokeLinecap="round" fill="none">
    <circle cx={x} cy="62" r="16" fill="var(--surface-raised)" />
    <path d={`M${x} 78v46M${x} 124l-16 34M${x} 124l16 34M${x} 92${arm}`} />
  </g>
);
const shop = (
  <g>
    <rect x="262" y="70" width="104" height="88" rx="6" fill="var(--surface-raised)" stroke="var(--text)" strokeWidth="4" />
    <path d="M254 70h120l-10-26H264z" fill="var(--career-sales)" />
    <path d="M276 92h76M276 112h76" stroke="var(--border)" strokeWidth="8" />
  </g>
);
const pop = { initial: { scale: 0.4, opacity: 0 }, animate: { scale: 1, opacity: 1 }, transition: { delay: 0.7, duration: 0.4 } };

const scenes: { title: Text; text: Text; art: ReactNode }[] = [
  {
    title: '9:00 Research', text: 'Before talking to anyone, you learn about their shop.',
    art: <>{person(110, 'l34 14')}{shop}<motion.g {...pop}><circle cx="205" cy="96" r="22" fill="none" stroke="var(--primary)" strokeWidth="6" /><path d="M221 112l18 18" stroke="var(--primary)" strokeWidth="7" strokeLinecap="round" /></motion.g></>,
  },
  {
    title: '10:30 Messages', text: 'You write a short message that could only be for them.',
    art: <>{person(90, 'l36 -6')}<motion.g {...pop}><rect x="160" y="52" width="180" height="76" rx="20" fill="var(--primary)" /><path d="M184 80h130M184 100h84" stroke="var(--surface-raised)" strokeWidth="7" strokeLinecap="round" /></motion.g></>,
  },
  {
    title: '3:15 The call', text: 'You ask about their day before you say a word about the app.',
    art: <>{person(100, 'l18 -26')}{person(320, 'l-18 -26')}<motion.path d="M140 62c40-34 100-34 140 0" fill="none" stroke="var(--career-sales)" strokeWidth="5" strokeDasharray="4 14" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.5 }} /></>,
  },
  {
    title: '3:18 “No time!”', text: 'That is an objection: a worry, not a no. You answer it calmly.',
    art: <>{person(100, 'l30 10')}{person(320, 'l-34 -20M320 92l34 -20')}<motion.g {...pop}><path d="M180 44h70a16 16 0 0116 16v26a16 16 0 01-16 16h-30l-18 18v-18h-22a16 16 0 01-16-16V60a16 16 0 0116-16z" fill="var(--warning-soft)" stroke="var(--warning)" strokeWidth="4" /><path d="M215 56v20M215 88v1" stroke="var(--warning)" strokeWidth="7" strokeLinecap="round" /></motion.g></>,
  },
  {
    title: '3:21 Demo booked', text: 'They trust you with 15 minutes. That is a good day in sales.',
    art: <>{person(130, 'l36 8')}{person(290, 'l-36 8')}<motion.g {...pop}><circle cx="210" cy="50" r="28" fill="var(--career-sales)" /><path d="M197 50l10 10 17-19" fill="none" stroke="var(--surface-raised)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></motion.g></>,
  },
];

/** The 25-second explainer. It plays by itself, or scene by scene when motion is reduced. */
export function IntroStory() {
  const { t } = useTr();
  const reduced = usePrefersReducedMotion();
  const [scene, setScene] = useState(0);
  const [paused, setPaused] = useState(false);
  const playing = !reduced && !paused && scene < scenes.length - 1;
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setScene((s) => s + 1), SCENE_MS);
    return () => clearTimeout(id);
  }, [playing, scene]);
  const { title, text, art } = scenes[scene];
  return (
    <div className="overflow-hidden rounded-[var(--radius)] bg-tile">
      <div className="relative h-52">
        <AnimatePresence mode="wait">
          <motion.svg
            key={scene}
            viewBox="0 0 420 180"
            className="absolute inset-0 size-full"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
            aria-hidden
          >
            <path d="M30 160h360" stroke="var(--border)" strokeWidth="4" strokeLinecap="round" />
            {art}
          </motion.svg>
        </AnimatePresence>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas p-4">
        <div className="min-h-12">
          <p className="font-semibold">{t(title)}</p>
          <p className="text-sm text-muted">{t(text)}</p>
        </div>
        <div className="flex items-center gap-1">
          {scenes.map((s, i) => (
            <button
              key={s.title}
              type="button"
              aria-label={t('Scene {n}: {title}', { n: i + 1, title: t(s.title) })}
              aria-current={i === scene}
              className="grid size-8 place-items-center"
              onClick={() => {
                setPaused(true);
                setScene(i);
              }}
            >
              <span className={`h-2 rounded-full transition-all ${i === scene ? 'w-5 bg-accent' : 'w-2 bg-line'}`} />
            </button>
          ))}
          {!reduced && (
            <button
              type="button"
              className="ml-2 min-h-9 px-2 text-sm text-brand"
              onClick={() => {
                if (scene === scenes.length - 1) setScene(0);
                setPaused(playing);
              }}
            >
              {t(playing ? 'Pause' : scene === scenes.length - 1 ? 'Replay' : 'Play')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
