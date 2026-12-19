'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { useDB } from '@/src/platform/hooks';
import { allModules, getModule } from '@/src/platform/registry';
import { levelInfos, totalXp } from '@/src/platform/game';
import { LevelMap } from '@/src/platform/components/LevelMap';
import { XpBar } from '@/src/platform/components/XpBar';
import { careerAccent, careerName, careerTagline } from '@/src/platform/content';
import { useLocale, useT } from '@/src/platform/i18n';

export default function CareerMapPage() {
  return (
    <Suspense fallback={null}>
      <CareerMap />
    </Suspense>
  );
}

function CareerMap() {
  const { careerId } = useParams<{ careerId: string }>();
  const db = useDB();
  const t = useT();
  const locale = useLocale();
  const mod = getModule(careerId);
  const levels = useMemo(() => (mod ? levelInfos(db, mod) : []), [db, mod]);
  const xp = totalXp(db);
  if (!mod) return <p>{t('player.notFound')}</p>;
  const accent = careerAccent(mod.careerId);
  const mine = db.student?.careers ?? [];
  const tabs = [...allModules].sort((a, b) => Number(mine.includes(b.careerId)) - Number(mine.includes(a.careerId)));

  return (
    <main className="flex flex-col gap-4">
      <div className="sticky top-0 z-30 -mx-4 bg-surface/95 px-4 py-3 backdrop-blur">
        <XpBar xp={xp} />
      </div>
      <h1 className="sr-only">{t('careers.title')}</h1>
      <nav aria-label={t('careers.title')} className="flex gap-2 overflow-x-auto">
        {tabs.map((m) => {
          const active = m.careerId === mod.careerId;
          return (
            <Link
              key={m.careerId}
              href={`/careers/${m.careerId}`}
              aria-current={active ? 'page' : undefined}
              className="flex min-h-11 shrink-0 items-center rounded-full border-2 px-4 font-semibold"
              style={{
                borderColor: careerAccent(m.careerId),
                background: active ? careerAccent(m.careerId) : 'transparent',
                color: active ? 'var(--text-on-accent)' : careerAccent(m.careerId),
              }}
            >
              {careerName(m, locale)}
            </Link>
          );
        })}
      </nav>
      <header>
        <h2 className="text-2xl font-bold" style={{ color: accent }}>
          {careerName(mod, locale)}
        </h2>
        <p className="text-muted">{careerTagline(mod, locale)}</p>
      </header>
      <LevelMap levels={levels} accent={accent} />
    </main>
  );
}
