'use client';
import DevHost from '@/src/contracts/devHost';
import sweModule from '@/src/sims/swe';

// The dev host lists scenarios by id, so the Hindi ones get their own name here.
const devModule = {
  ...sweModule,
  scenarios: sweModule.scenarios.map((s) => (s.locale === 'hi' ? { ...s, id: `${s.id}-hi` } : s)),
};

export default function Page() {
  return (
    <div style={{ ['--career-accent' as string]: 'var(--career-swe)', ['--career-accent-soft' as string]: 'var(--career-swe-soft)' } as React.CSSProperties}>
      <DevHost module={devModule} />
    </div>
  );
}
