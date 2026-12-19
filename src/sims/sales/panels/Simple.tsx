'use client';
import { Badge, Button, Card, Celebrate, ProgressBar } from '@/sims/sales/ui/kit';
import type { PanelProps } from '../panel';
import { useTr } from '../i18n';
import { reached, TARGET_LABEL } from '../types';

export function MorningTarget({ event, onDone }: PanelProps<'morning_target'>) {
  const { target, brief } = event.payload;
  const { t } = useTr();
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-2xl font-bold">{t(target ? 'Today’s target' : 'Your first day')}</h2>
      <p className="mt-3 max-w-xl text-lg text-muted">{brief}</p>
      <Button className="mt-6" onClick={() => onDone(null)}>
        {t('Start the day')}
      </Button>
    </Card>
  );
}

export function WrapUp({ actual, target, results, onDone }: PanelProps<'wrap_up'>) {
  const { t } = useTr();
  return (
    <Card className="relative p-4 sm:p-6">
      <Celebrate show={results.some((r) => r.outcome === 'success')} />
      <h2 className="text-2xl font-bold">{t('End of the day')}</h2>
      {target && (
        <div className="mt-5 max-w-md">
          <p className="mb-2 text-base">
            {t('{label}: {n} of {total}', { label: t(TARGET_LABEL[target.of]), n: reached(actual, target.of), total: target.count })}
          </p>
          <ProgressBar value={reached(actual, target.of)} max={target.count} label={t(TARGET_LABEL[target.of])} />
        </div>
      )}
      <ul className="mt-6 divide-y divide-line">
        {results.map((r) => (
          <li key={r.eventId} className="flex items-center justify-between gap-4 py-3 text-base">
            <span>{r.note}</span>
            <Badge tone={r.outcome === 'success' ? 'good' : r.outcome === 'partial' ? 'warn' : 'bad'}>{r.score}</Badge>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted">{t('These scores are about today’s tasks, not about you.')}</p>
      <Button className="mt-6" onClick={() => onDone(null)}>
        {t('Finish the day')}
      </Button>
    </Card>
  );
}
