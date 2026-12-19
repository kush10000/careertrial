'use client';
import { Badge, Button, Card, Celebrate } from '@/sims/sales/ui/kit';
import { useTr, type Text } from '../i18n';
import type { Scorecard as Card_ } from '../scoring';
import type { Line, Persona } from '../types';
import { Rubric } from '../ui/Rubric';

const headline: Record<Card_['outcome'], Text> = { success: 'You got a yes', partial: 'Good progress', fail: 'A first try', skipped: 'Skipped' };

export function Scorecard({ card, lines, persona, onDone, onRetry }: {
  card: Card_;
  lines: Line[];
  persona: Persona;
  onDone(): void;
  onRetry(): void;
}) {
  const { t, d } = useTr();
  // At most three marked moments, the best teaching points first in the call.
  const marked = new Set(lines.filter((l) => l.moment).slice(0, 3).map((l) => l.id));
  return (
    <section>
      <div className="relative">
        <Celebrate show={card.outcome === 'success'} />
        <h2 className="text-2xl font-bold">{t(headline[card.outcome])}</h2>
        <p className="mt-1 text-muted">{card.note}</p>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Card>
          <div className="mb-5 flex items-baseline gap-2">
            <span className="text-4xl font-semibold tabular-nums">{card.score}</span>
            <span className="text-muted">{t('out of 100, for this call')}</span>
          </div>
          <Rubric rows={card.rows} />
        </Card>
        <Card>
          <h3 className="font-semibold">{t('Your call')}</h3>
          <ol className="mt-3 max-h-[460px] space-y-3 overflow-y-auto pr-1 text-base" tabIndex={0} aria-label={t('Call transcript')}>
            {lines.map((l) => (
              <li key={l.id}>
                <span className="text-sm text-muted">{l.speaker === 'rep' ? t('You') : d(persona.firstName)}</span>
                <p>{l.text}</p>
                {marked.has(l.id) && (
                  <p className="mt-1">
                    <Badge tone={l.moment?.startsWith('This line lost') ? 'warn' : 'good'}>{l.moment && d(l.moment)}</Badge>
                  </p>
                )}
              </li>
            ))}
          </ol>
        </Card>
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={onDone}>{t('Continue')}</Button>
        {card.outcome !== 'success' && (
          <Button variant="secondary" onClick={onRetry}>
            {t('Call again')}
          </Button>
        )}
      </div>
    </section>
  );
}
