'use client';
import { useState, type ReactNode } from 'react';
import { Button, Card } from '@/sims/sales/ui/kit';
import { useTr, type Text } from '../i18n';
import type { PanelProps } from '../panel';
import { product } from '../product';
import { IntroStory } from './IntroStory';
import { PersonaCards } from './PersonaCards';

const words: { word: Text; means: Text; example: Text }[] = [
  { word: 'Lead', means: 'Someone who might need what you sell.', example: 'Ramesh runs a kirana store. He may need billing help, so he is a lead.' },
  { word: 'Pitch', means: 'How you explain why it helps them, in a few words.', example: '“You could finish the day’s accounts before you close.”' },
  { word: 'Objection', means: 'A worry that stops them saying yes.', example: '“I don’t have time to learn an app.” It is not a no. It needs a calm answer.' },
];

export function ProductCard() {
  const { t, d } = useTr();
  return (
    <Card className="mx-auto max-w-md p-4 sm:p-6">
      <h3 className="text-xl font-bold">{d(product.name)}</h3>
      <p className="text-muted">{t('Billing and stock app for small shops')}</p>
      <p className="mt-3 text-2xl font-semibold text-accent">{d(product.price)}</p>
      <ul className="mt-5 space-y-4">
        {product.features.map((f) => (
          <li key={f.id}>
            <p className="font-semibold">{d(f.name)}</p>
            <p className="text-sm text-muted">{d(f.text)}</p>
          </li>
        ))}
      </ul>
      <blockquote className="mt-5 rounded-[var(--radius)] bg-tile p-4 text-sm">
        “{d(product.quote.text)}”<footer className="mt-1 text-muted">{d(product.quote.who)}</footer>
      </blockquote>
    </Card>
  );
}

function Words() {
  const { t } = useTr();
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {words.map((w) => (
        <Card key={w.word}>
          <h3 className="text-lg font-bold">{t(w.word)}</h3>
          <p className="mt-1">{t(w.means)}</p>
          <p className="mt-3 text-sm text-muted">{t(w.example)}</p>
        </Card>
      ))}
    </div>
  );
}

const steps: { title: Text; body: ReactNode }[] = [
  { title: 'A day as a junior sales rep', body: <IntroStory /> },
  { title: 'Three words you will use today', body: <Words /> },
  { title: 'What you are selling', body: <ProductCard /> },
  { title: 'Who you will talk to', body: <PersonaCards /> },
];

export function ProductIntro({ onDone, onAction }: PanelProps<'product_intro'>) {
  const { t } = useTr();
  const [step, setStep] = useState(0);
  const last = step === steps.length - 1;
  return (
    <section>
      <h2 className="text-2xl font-bold">{t(steps[step].title)}</h2>
      <div className="mt-5">{steps[step].body}</div>
      <div className="mt-6 flex gap-3">
        {step > 0 && (
          <Button variant="secondary" onClick={() => setStep(step - 1)}>
            {t('Back')}
          </Button>
        )}
        <Button
          onClick={() => {
            onAction({ read: steps[step].title });
            if (last) onDone(null);
            else setStep(step + 1);
          }}
        >
          {t(last ? 'I’m ready' : 'Next')}
        </Button>
      </div>
    </section>
  );
}
