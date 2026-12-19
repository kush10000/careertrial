'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Card } from '@/src/contracts/ui';
import { useDB } from '@/src/platform/hooks';
import { BADGES } from '@/src/platform/game';
import { careerName } from '@/src/platform/content';
import { getModule } from '@/src/platform/registry';
import { store } from '@/src/platform/store';
import { Icon } from '@/src/platform/components/Icon';
import { ConfirmDialog } from '@/src/platform/components/ConfirmDialog';
import { useT, type StringKey } from '@/src/platform/i18n';

export default function ProfilePage() {
  const db = useDB();
  const t = useT();
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const s = db.student;
  const have = new Set(db.badges.map((b) => b.id));
  if (!s) return null;
  const rows: [string, string][] = [
    [t('profile.class'), String(s.cls)],
    [t('profile.lang'), s.locale === 'hi' ? 'हिन्दी' : 'English'],
    [t('profile.mode'), s.mode === 'week' ? t('onb.mode.week') : t('onb.mode.day')],
    [t('profile.careers'), s.careers.map((c) => { const m = getModule(c); return m ? careerName(m, s.locale) : c; }).join(', ')],
  ];
  return (
    <main className="flex flex-col gap-5">
      <h1 className="text-2xl font-bold">{t('profile.title')}</h1>
      <Card>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <Link href="/onboarding" className="mt-3 inline-flex min-h-11 items-center font-semibold text-primary underline">
          {t('profile.edit')}
        </Link>
      </Card>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('profile.badges')}</h2>
        {have.size === 0 && <p className="text-muted">{t('profile.noBadges')}</p>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {BADGES.map((b) => {
            const got = have.has(b.id);
            return (
              <li key={b.id}>
                <Card className={`flex flex-col items-center gap-2 text-center ${got ? '' : 'opacity-60'}`}>
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full ${got ? 'bg-xp text-on-accent' : 'bg-sunken text-muted'}`}>
                    <Icon name={got ? b.icon : 'lock'} />
                  </span>
                  <p className="text-sm font-semibold">{t(b.label as StringKey)}</p>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>
      <Button variant="secondary" onClick={() => setConfirm(true)}>
        {t('profile.reset')}
      </Button>
      <ConfirmDialog
        open={confirm}
        message={t('profile.resetQ')}
        confirmLabel={t('profile.reset')}
        cancelLabel={t('player.leaveNo')}
        danger
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          store.reset();
          // Everything the app and its modules keep on this device starts with this prefix.
          Object.keys(localStorage).filter((k) => k.startsWith('careertrial:')).forEach((k) => localStorage.removeItem(k));
          router.replace('/onboarding');
        }}
      />
    </main>
  );
}
