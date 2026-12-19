'use client';
import { useState } from 'react';
import { Button, Card } from '@/sims/sales/ui/kit';
import { useTr } from '../i18n';
import { outcomeFor, type PanelProps } from '../panel';
import { personas } from '../personas';
import { Avatar } from '../ui/Avatar';

export function ProspectReply({ event, actual, moveActual, onAction, onDone }: PanelProps<'prospect_reply'>) {
  const { personaId, message, question, options } = event.payload;
  const { t, d } = useTr();
  const name = d(personas[personaId].firstName);
  const [choice, setChoice] = useState<number | null>(null);
  const chosen = choice === null ? null : options[choice];
  return (
    <section>
      <h2 className="text-2xl font-bold">{t('{name} sent a message', { name })}</h2>
      <Card className="mt-5 flex items-start gap-4">
        <Avatar id={personaId} />
        <p className="rounded-2xl rounded-tl-sm bg-tile px-4 py-3 text-lg">{message}</p>
      </Card>
      <p className="mt-6 font-semibold">{question}</p>
      <div className="mt-3 space-y-3">
        {options.map((o, i) => (
          <button
            key={o.text}
            type="button"
            disabled={chosen !== null}
            onClick={() => {
              setChoice(i);
              onAction({ choice: i, points: o.points });
            }}
            className={`block w-full rounded-[var(--radius)] border p-4 text-left text-base transition ${choice === i ? 'border-brand ring-2 ring-brand/30' : 'border-line enabled:hover:border-brand'} disabled:cursor-default`}
          >
            {o.text}
          </button>
        ))}
      </div>
      <div role="status">
        {chosen && (
          <p className={`mt-4 rounded-[var(--radius)] p-4 text-base ${chosen.points >= 70 ? 'bg-good-soft text-good' : 'bg-warn-soft text-warn'}`}>
            {chosen.feedback}
          </p>
        )}
      </div>
      {chosen && (
        <Button
          className="mt-4"
          onClick={() => {
            if (actual[personaId] === 'prospect' || actual[personaId] === 'contacted') moveActual(personaId, 'replied');
            const best = chosen.points >= 70;
            onDone({
              score: chosen.points,
              outcome: outcomeFor(chosen.points),
              note: best ? t('Answered {name}’s message clearly.', { name }) : t('Replied to {name}, but missed what was being asked.', { name }),
            });
          }}
        >
          {t('Continue')}
        </Button>
      )}
    </section>
  );
}
