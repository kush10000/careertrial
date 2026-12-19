'use client';
import { AnimatePresence, motion as m, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { CareerId, Duration, Locale } from '@/src/contracts';
import { Button, motion } from '@/src/contracts/ui';
import { allModules } from '@/src/platform/registry';
import { store, type ClassLevel } from '@/src/platform/store';
import { translate } from '@/src/platform/i18n';
import { Icon } from '@/src/platform/components/Icon';
import { careerAccent, careerName, careerTagline } from '@/src/platform/content';

const TOTAL = 4;

function Option({ selected, onClick, children, accent = 'var(--primary)', multi }: { selected: boolean; onClick: () => void; children: React.ReactNode; accent?: string; multi?: boolean }) {
  return (
    <button
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onClick}
      className="flex min-h-16 w-full items-center gap-3 rounded-[var(--radius)] border-2 bg-raised p-4 text-left text-lg"
      style={{ borderColor: selected ? accent : 'var(--border)', background: selected ? 'var(--primary-soft)' : undefined }}
    >
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2"
        style={{ borderColor: selected ? accent : 'var(--border)', background: selected ? accent : 'transparent', color: 'var(--text-on-accent)' }}
      >
        {selected && <Icon name="check" size={16} />}
      </span>
      <span className="flex-1">{children}</span>
    </button>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState(0);
  const [cls, setCls] = useState<ClassLevel | null>(null);
  const [locale, setLocale] = useState<Locale>('en');
  const [careers, setCareers] = useState<CareerId[]>([]);
  const [mode, setMode] = useState<Duration | null>(null);
  // Start at step 1 with the saved answers, or blank ones for a new student (after hydration, so server and client
  // HTML match). Next keeps this page's state while it is hidden, so this must also run on every later visit.
  useEffect(() => {
    const s = store.getStudent();
    /* eslint-disable react-hooks/set-state-in-effect */
    setStep(0);
    setCls(s?.cls ?? null);
    setLocale(s?.locale ?? 'en');
    setCareers(s?.careers ?? []);
    setMode(s?.mode ?? null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  const [error, setError] = useState<string | null>(null);
  const t = (k: Parameters<typeof translate>[1], v?: Record<string, string | number>) => translate(locale, k, v);

  const canNext = [cls !== null, true, careers.length > 0, mode !== null][step];

  const next = () => {
    if (step === 2 && careers.length === 0) {
      setError(t('onb.careers.error'));
      return;
    }
    if (!canNext) return;
    setError(null);
    if (step < TOTAL - 1) setStep(step + 1);
    else {
      store.saveStudent({ cls: cls!, locale, careers, mode: mode! });
      router.replace('/home');
    }
  };

  const questions = [
    <fieldset key="cls" className="flex flex-col gap-3">
      <legend className="mb-4 text-2xl font-bold">{t('onb.class.q')}</legend>
      <div role="radiogroup" className="grid grid-cols-2 gap-3">
        {([8, 9, 10, 11, 12] as ClassLevel[]).map((n) => (
          <Option key={n} selected={cls === n} onClick={() => setCls(n)}>
            {t('onb.class.option', { n })}
          </Option>
        ))}
      </div>
    </fieldset>,
    <fieldset key="lang" className="flex flex-col gap-3">
      <legend className="mb-4 text-2xl font-bold">{t('onb.lang.q')}</legend>
      <div role="radiogroup" className="flex flex-col gap-3">
        <Option selected={locale === 'en'} onClick={() => setLocale('en')}>
          English
        </Option>
        <Option selected={locale === 'hi'} onClick={() => setLocale('hi')}>
          <span lang="hi">हिन्दी</span> (Hindi)
        </Option>
      </div>
    </fieldset>,
    <fieldset key="careers" className="flex flex-col gap-3">
      <legend className="mb-1 text-2xl font-bold">{t('onb.careers.q')}</legend>
      <p className="mb-3 text-muted">{t('onb.careers.hint')}</p>
      {allModules.map((mod) => {
        const sel = careers.includes(mod.careerId);
        return (
          <Option
            key={mod.careerId}
            multi
            selected={sel}
            accent={careerAccent(mod.careerId)}
            onClick={() => {
              setError(null);
              setCareers((c) => (sel ? c.filter((x) => x !== mod.careerId) : [...c, mod.careerId]));
            }}
          >
            <span className="block font-bold" style={{ color: careerAccent(mod.careerId) }}>
              {careerName(mod, locale)}
            </span>
            <span className="block text-base text-muted">{careerTagline(mod, locale)}</span>
          </Option>
        );
      })}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
    </fieldset>,
    <fieldset key="mode" className="flex flex-col gap-3">
      <legend className="mb-4 text-2xl font-bold">{t('onb.mode.q')}</legend>
      <div role="radiogroup" className="flex flex-col gap-3">
        <Option selected={mode === 'day'} onClick={() => setMode('day')}>
          <span className="block font-bold">{t('onb.mode.day')}</span>
          <span className="block text-base text-muted">{t('onb.mode.dayDesc')}</span>
        </Option>
        <Option selected={mode === 'week'} onClick={() => setMode('week')}>
          <span className="block font-bold">{t('onb.mode.week')}</span>
          <span className="block text-base text-muted">{t('onb.mode.weekDesc')}</span>
        </Option>
      </div>
    </fieldset>,
  ];

  return (
    <main lang={locale} className="mx-auto flex min-h-dvh max-w-md flex-col gap-6 px-4 py-6">
      <header className="flex items-center gap-2">
        {step > 0 ? (
          <Button variant="ghost" size="icon" onClick={() => setStep(step - 1)} aria-label={t('common.back')}>
            <Icon name="back" />
          </Button>
        ) : (
          <span className="h-11 w-11" />
        )}
        <div className="flex flex-1 justify-center gap-2" aria-label={t('onb.step', { n: step + 1, total: TOTAL })} role="img">
          {Array.from({ length: TOTAL }, (_, i) => (
            <span key={i} className="h-2.5 rounded-full transition-all" style={{ width: i === step ? 28 : 10, background: i <= step ? 'var(--primary)' : 'var(--border)' }} />
          ))}
        </div>
        <span className="h-11 w-11" />
      </header>
      {step === 0 && (
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-primary">{t('app.name')}</p>
          <p className="text-muted">{t('app.promise')}</p>
        </div>
      )}
      <div className="relative flex-1 overflow-x-hidden">
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={step}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
            transition={{ duration: motion.base, ease: motion.ease }}
          >
            {questions[step]}
          </m.div>
        </AnimatePresence>
      </div>
      <Button size="lg" onClick={next} disabled={!canNext && step !== 2}>
        {step === TOTAL - 1 ? t('onb.finish') : t('common.next')}
      </Button>
    </main>
  );
}
