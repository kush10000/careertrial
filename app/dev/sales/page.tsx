'use client';
import { DevHost } from '@/contracts/devHost';
import salesModule from '@/sims/sales';

// The dev host lists scenarios by id, so the Hindi ones get their own name here.
const devModule = {
  ...salesModule,
  scenarios: salesModule.scenarios.map((s) => (s.locale === 'hi' ? { ...s, id: `${s.id}-hi` } : s)),
};

export default function SalesDevPage() {
  return (
    <div style={{ ['--career-accent' as string]: 'var(--career-sales)', ['--career-accent-soft' as string]: 'var(--career-sales-soft)' } as React.CSSProperties}>
      <DevHost module={devModule} />
    </div>
  );
}
