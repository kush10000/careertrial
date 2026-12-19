'use client';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Button } from '@/sims/sales/ui/kit';
import { spring } from '@/sims/sales/ui/kit';
import { useTr } from '../i18n';
import { outcomeFor, type PanelProps } from '../panel';
import { product, quizItems, type FeatureId } from '../product';
import { useDrop } from '../ui/useDrop';

export function MatchQuiz({ onAction, onDone }: PanelProps<'match_quiz'>) {
  const { t, d } = useTr();
  const { zone, zoneAt } = useDrop<FeatureId>();
  const [matched, setMatched] = useState<string[]>([]);
  const [missed, setMissed] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ good: boolean; text: string } | null>(null);

  const place = (id: string, feature: FeatureId | null) => {
    const item = quizItems.find((i) => i.id === id);
    if (!item || !feature) return;
    const good = item.feature === feature;
    onAction({ item: id, feature, correct: good });
    setPicked(null);
    if (good) setMatched((m) => [...m, id]);
    else setMissed((m) => (m.includes(id) ? m : [...m, id]));
    setFeedback({ good, text: good ? d(item.why) : t('Not this one. What does the {shop} owner need to know or do faster?', { shop: d(item.shop).toLowerCase() }) });
  };

  const left = quizItems.filter((i) => !matched.includes(i.id));
  const firstTry = quizItems.length - missed.length;
  const score = Math.round((firstTry / quizItems.length) * 100);

  return (
    <section>
      <h2 className="text-2xl font-bold">{t('Which feature helps?')}</h2>
      <p className="mt-1 text-muted">{t('Drag each problem onto a feature. Or tap a problem, then tap a feature.')}</p>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        <ul className="space-y-3" aria-label={t('Problems')}>
          {left.map((item) => (
            <motion.li key={item.id} layout transition={spring}>
              <motion.button
                type="button"
                drag
                dragSnapToOrigin
                whileDrag={{ scale: 1.03, zIndex: 20 }}
                onDragEnd={(e) => place(item.id, zoneAt(e))}
                onClick={() => setPicked(picked === item.id ? null : item.id)}
                aria-pressed={picked === item.id}
                className={`relative w-full cursor-grab touch-none rounded-[var(--radius)] border bg-canvas p-4 text-left active:cursor-grabbing ${picked === item.id ? 'border-brand ring-2 ring-brand/30' : 'border-line'}`}
              >
                <span className="block text-sm font-semibold text-accent">{d(item.shop)}</span>
                <span className="block text-base">{d(item.problem)}</span>
              </motion.button>
            </motion.li>
          ))}
          {left.length === 0 && (
            <li className="rounded-[var(--radius)] bg-good-soft p-5 text-good">
              {t('All matched. {n} of {total} on the first try.', { n: firstTry, total: quizItems.length })}
            </li>
          )}
        </ul>
        <div className="space-y-3">
          {product.features.map((f) => (
            <button
              key={f.id}
              ref={zone(f.id)}
              type="button"
              aria-disabled={!picked}
              onClick={() => picked && place(picked, f.id)}
              className={`w-full rounded-[var(--radius)] border-2 border-dashed p-4 text-left ${picked ? 'border-brand bg-brand/5' : 'border-line bg-canvas'}`}
            >
              <span className="block font-semibold">{d(f.name)}</span>
              <span className="block text-sm text-muted">{d(f.text)}</span>
              {quizItems
                .filter((i) => matched.includes(i.id) && i.feature === f.id)
                .map((i) => (
                  <motion.span
                    key={i.id}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={spring}
                    className="mr-2 mt-2 inline-block rounded-full bg-accent-soft px-3 py-1 text-sm text-accent"
                  >
                    {d(i.shop)}
                  </motion.span>
                ))}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className={`mt-5 min-h-6 text-base ${feedback?.good ? 'text-good' : 'text-warn'}`}>
        {feedback?.text}
      </p>
      <Button
        className="mt-3"
        disabled={left.length > 0}
        onClick={() =>
          onDone({ score, outcome: outcomeFor(score), note: t('Matched {n} of {total} shop problems to the right feature on the first try.', { n: firstTry, total: quizItems.length }) })
        }
      >
        {t('Continue')}
      </Button>
    </section>
  );
}
