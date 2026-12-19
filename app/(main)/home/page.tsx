'use client';
import Link from 'next/link';
import { Card } from '@/src/contracts/ui';
import { useDB } from '@/src/platform/hooks';
import { getModule } from '@/src/platform/registry';
import { levelInfos, totalXp } from '@/src/platform/game';
import { XpBar } from '@/src/platform/components/XpBar';
import { Icon } from '@/src/platform/components/Icon';
import { FUTURE, careerAccent, careerName, careerSoft, careerTagline } from '@/src/platform/content';
import { useLocale, useT } from '@/src/platform/i18n';

export default function HomePage() {
  const db = useDB();
  const t = useT();
  const locale = useLocale();
  const careers = (db.student?.careers ?? []).map(getModule).filter((m) => !!m);

  return (
    <main className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold">{t('home.hello')}</h1>
        <XpBar xp={totalXp(db)} />
      </header>

      <section className="flex flex-col gap-3">
        {careers.map((mod) => {
          const levels = levelInfos(db, mod);
          const current = levels.find((l) => l.status === 'current');
          const accent = careerAccent(mod.careerId);
          return (
            <Card key={mod.careerId} className="flex flex-col gap-3 border-l-8" style={{ borderLeftColor: accent }}>
              <div>
                <p className="font-bold" style={{ color: accent }}>
                  {careerName(mod, locale)}
                </p>
                <p className="text-sm text-muted">{careerTagline(mod, locale)}</p>
              </div>
              {current ? (
                <Link
                  href={`/careers/${mod.careerId}`}
                  className="flex min-h-12 items-center justify-between gap-2 rounded-[var(--radius)] px-4 py-2 font-semibold"
                  style={{ background: careerSoft(mod.careerId), color: 'var(--text)' }}
                >
                  <span>
                    {t('home.continue')} · {t('home.levelOf', { n: current.level })}: {current.scenario.title}
                  </span>
                  <Icon name="play" size={18} style={{ color: accent }} />
                </Link>
              ) : (
                <p className="text-sm">{t('home.allDone')}</p>
              )}
            </Card>
          );
        })}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">{t('home.future')}</h2>
        <p className="text-sm text-muted">{t('home.futureNote')}</p>
        {careers.map((mod) => {
          const items = FUTURE[mod.careerId]?.[locale];
          if (!items) return null;
          return (
            <Card key={mod.careerId} className="flex flex-col gap-3">
              <p className="flex items-center gap-2 font-bold" style={{ color: careerAccent(mod.careerId) }}>
                <Icon name="sparkle" size={18} />
                {careerName(mod, locale)} · 2035
              </p>
              <ul className="flex flex-col gap-2">
                {items.map((f) => (
                  <li key={f.label}>
                    <p className="text-sm font-semibold">{f.label}</p>
                    <p className="text-sm text-muted">{f.text}</p>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </section>
    </main>
  );
}
