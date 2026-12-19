'use client';
import { useState, type FormEvent } from 'react';
import type { MentorApi } from '@/contracts';
import { Button, Card } from '@/sims/sales/ui/kit';
import { useTr } from '../i18n';

/** Hints open one at a time. The question box goes to the platform's mentor. */
export function Mentor({ hints, scenarioId, eventId, mentor, onHint }: {
  hints: string[];
  scenarioId: string;
  eventId: string;
  mentor: MentorApi;
  onHint(): void;
}) {
  const { t } = useTr();
  const [shown, setShown] = useState(0);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || busy) return;
    setBusy(true);
    try {
      setAnswer(await mentor.ask(question.trim(), { scenarioId, eventId }));
    } catch {
      setAnswer(t('I can’t answer right now. Try a hint instead.'));
    }
    setBusy(false);
    setQuestion('');
  }

  return (
    <Card className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-semibold">{t('Your mentor')}</h2>
        {shown < hints.length && (
          <Button
            variant="secondary"
            onClick={() => {
              setShown(shown + 1);
              onHint();
            }}
          >
            {t(shown ? 'Another hint' : 'Give me a hint')}
          </Button>
        )}
      </div>
      <ul className="mt-2 space-y-2" aria-live="polite">
        {hints.slice(0, shown).map((h) => (
          <li key={h} className="rounded-[var(--radius)] bg-accent-soft px-4 py-2.5 text-base text-accent">
            {h}
          </li>
        ))}
        {answer && <li className="rounded-[var(--radius)] bg-tile px-4 py-2.5 text-base">{answer}</li>}
      </ul>
      <form onSubmit={ask} className="mt-3 flex gap-2">
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          aria-label={t('Ask your mentor')}
          placeholder={t('Ask a question')}
          className="min-h-11 min-w-0 flex-1 rounded-[var(--radius)] border border-line px-4 text-base focus-visible:outline-2 focus-visible:outline-brand"
        />
        <Button type="submit" variant="ghost" disabled={busy || !question.trim()}>
          {t(busy ? 'Asking…' : 'Ask')}
        </Button>
      </form>
    </Card>
  );
}
