'use client';
import { AnimatePresence, motion } from 'motion/react';
import { Card } from '@/sims/sales/ui/kit';
import { duration } from '@/sims/sales/ui/kit';
import { useTr } from '../i18n';
import { personaIds, personas } from '../personas';
import type { PersonaId } from '../types';
import { Avatar } from '../ui/Avatar';

export function PersonaCard({ id, found = [] }: { id: PersonaId; found?: string[] }) {
  const { t, d } = useTr();
  const p = personas[id];
  const shop = d(p.shop);
  return (
    <Card>
      <div className="flex items-center gap-3">
        <Avatar id={id} size={64} />
        <div>
          <h3 className="text-lg font-bold">{d(p.name)}</h3>
          <p className="text-sm text-muted">{`${shop[0].toUpperCase()}${shop.slice(1)}, ${d(p.city)}`}</p>
        </div>
      </div>
      <h4 className="mt-4 text-sm font-semibold">{t('What we know')}</h4>
      <ul className="mt-1 space-y-1 text-sm text-muted">
        {p.known.map((k) => (
          <li key={k}>{d(k)}</li>
        ))}
      </ul>
      <h4 className="mt-4 text-sm font-semibold">{t('What you found out')}</h4>
      {found.length === 0 && <p className="mt-1 text-sm text-muted">{t('Nothing yet. You learn this by asking.')}</p>}
      <ul className="mt-1 space-y-1 text-sm" aria-live="polite">
        <AnimatePresence>
          {p.facts
            .filter((f) => found.includes(f.id))
            .map((f) => (
              <motion.li
                key={f.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: duration.base }}
                className="rounded-[var(--radius)] bg-accent-soft px-3 py-2 text-accent"
              >
                {d(f.label)}
              </motion.li>
            ))}
        </AnimatePresence>
      </ul>
    </Card>
  );
}

export function PersonaCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {personaIds.map((id) => (
        <PersonaCard key={id} id={id} />
      ))}
    </div>
  );
}
