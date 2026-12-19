'use client';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Card } from '@/sims/sales/ui/kit';
import { useTr, type Text } from '../i18n';
import { outcomeFor, type Message, type PanelProps, type PanelResult } from '../panel';
import { personas } from '../personas';
import { scoreMessage, type MessageBand, type MessageScore } from '../scoring';
import type { LlmClient } from '../llm';
import type { PersonaId } from '../types';
import { Avatar } from '../ui/Avatar';
import { Rubric } from '../ui/Rubric';

const MAX = 500;
const bands: Record<MessageBand, { tone: 'good' | 'warn' | 'bad'; text: Text }> = {
  interested: { tone: 'good', text: 'Interested' },
  unsure: { tone: 'warn', text: 'Has a doubt' },
  ignored: { tone: 'bad', text: 'No reply' },
};

/** One conversation: write, send, wait, get an answer and a score. */
function Conversation({ id, earlier, llm, onScored }: {
  id: PersonaId;
  earlier: Message[];
  llm: LlmClient;
  onScored(messages: Message[], result: MessageScore): void;
}) {
  const { locale, t, d } = useTr();
  const persona = personas[id];
  const name = d(persona.firstName);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [result, setResult] = useState<MessageScore | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function send() {
    const message = text.trim();
    if (!message || sent) return;
    setSent(message);
    abort.current = new AbortController();
    const { signal } = abort.current;
    const previous = earlier.map((m) => `${m.from === 'rep' ? 'Student' : persona.firstName}: ${m.text}`).join('\n');
    // Nobody answers instantly: wait 1–3 s even when the score is ready sooner.
    const pause = new Promise((r) => setTimeout(r, 1200 + Math.min(1800, message.length * 8)));
    try {
      const [scored] = await Promise.all([scoreMessage({ text: message, persona, previous: previous || undefined, locale, llm, signal }), pause]);
      if (signal.aborted) return;
      setResult(scored);
      const messages: Message[] = [...earlier, { from: 'rep', text: message }];
      if (scored.reply) messages.push({ from: 'customer', text: scored.reply });
      onScored(messages, scored);
    } catch (error) {
      if (!signal.aborted) throw error;
    }
  }

  const bubbles: Message[] = [...earlier];
  if (sent) bubbles.push({ from: 'rep', text: sent });
  if (result?.reply) bubbles.push({ from: 'customer', text: result.reply });

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_300px]">
      <Card className="flex min-h-96 flex-col p-0">
        <div className="flex items-center gap-3 border-b border-line p-4">
          <Avatar id={id} size={44} />
          <div>
            <p className="font-semibold">{d(persona.name)}</p>
            <p className="text-sm text-muted first-letter:uppercase">{`${d(persona.shop)}, ${d(persona.city)}`}</p>
          </div>
        </div>
        <div className="flex-1 space-y-3 p-4" role="log" aria-label={t('Messages with {name}', { name })}>
          {bubbles.map((m, i) => (
            <p
              key={i}
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-base ${m.from === 'rep' ? 'ml-auto rounded-br-sm bg-brand text-on-accent' : 'rounded-bl-sm bg-tile'}`}
            >
              {m.text}
            </p>
          ))}
          {sent && !result && (
            <p className="flex w-fit gap-1 rounded-2xl bg-tile px-4 py-4" aria-label={t('Waiting for {name}', { name })}>
              {[0, 1, 2].map((i) => (
                <span key={i} className="size-2 animate-bounce rounded-full bg-muted motion-reduce:animate-none" style={{ animationDelay: `${i * 120}ms` }} />
              ))}
            </p>
          )}
          {result?.band === 'ignored' && <p className="text-sm text-muted">{t('{name} read it and didn’t reply.', { name })}</p>}
        </div>
        {!sent && (
          <form
            className="border-t border-line p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="sr-only" htmlFor={`msg-${id}`}>
              {t('Message to {name}', { name })}
            </label>
            <textarea
              id={`msg-${id}`}
              value={text}
              maxLength={MAX}
              rows={4}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Write to {name}…', { name })}
              className="w-full resize-none rounded-[var(--radius)] border border-line p-3 text-base focus-visible:outline-2 focus-visible:outline-brand"
            />
            <div className="mt-2 flex items-center justify-between">
              <span className="text-sm tabular-nums text-muted">
                {text.length} / {MAX}
              </span>
              <Button type="submit" disabled={!text.trim()}>
                {t('Send')}
              </Button>
            </div>
          </form>
        )}
      </Card>
      <Card>
        {result ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 flex items-center justify-between">
              <span className="text-3xl font-semibold tabular-nums">{result.score}</span>
              <Badge tone={bands[result.band].tone}>{t(bands[result.band].text)}</Badge>
            </motion.div>
            <Rubric rows={result.rows} />
          </>
        ) : (
          <>
            <h3 className="font-semibold">{t('What we know')}</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              {persona.known.map((k) => (
                <li key={k}>{d(k)}</li>
              ))}
            </ul>
            <h3 className="mt-5 font-semibold">{t('A good message')}</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-muted">
              <li>{t('Is clearly for this shop')}</li>
              <li>{t('Says one way you can help')}</li>
              <li>{t('Takes ten seconds to read')}</li>
              <li>{t('Ends with one small question')}</li>
            </ul>
          </>
        )}
      </Card>
    </div>
  );
}

export function Outreach({ event, llm, setThread, moveActual, onAction, onToast, onDone }: PanelProps<'outreach'>) {
  const { t, d } = useTr();
  const ids = event.payload.personaIds;
  const [active, setActive] = useState<PersonaId>(ids[0]);
  const activeRef = useRef(active);
  const [scores, setScores] = useState<Partial<Record<PersonaId, MessageScore>>>({});
  const done = ids.filter((id) => scores[id]);
  const open = (id: PersonaId) => {
    activeRef.current = id;
    setActive(id);
  };

  const finish = () => {
    const all = ids.map((id) => scores[id]!);
    const score = Math.round(all.reduce((n, s) => n + s.score, 0) / all.length);
    const replies = all.filter((s) => s.reply).length;
    onDone({ score, outcome: outcomeFor(score), note: t(replies === 1 ? 'Wrote to {total} shop owners and got 1 reply.' : 'Wrote to {total} shop owners and got {n} replies.', { total: ids.length, n: replies }) });
  };

  return (
    <section>
      <h2 className="text-2xl font-bold">{t('Write your first messages')}</h2>
      <p className="mt-1 text-muted">{t('They have never heard of you. You can start the next message while you wait for a reply.')}</p>
      <div className="my-5 flex flex-wrap gap-2" role="tablist" aria-label={t('Customers')}>
        {ids.map((id) => (
          <button
            key={id}
            role="tab"
            type="button"
            id={`tab-${id}`}
            aria-selected={active === id}
            aria-controls={`panel-${id}`}
            onClick={() => open(id)}
            className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-base ${active === id ? 'bg-accent text-on-accent' : 'bg-canvas text-ink ring-1 ring-line'}`}
          >
            {d(personas[id].firstName)}
            {scores[id] && <span className="tabular-nums opacity-80">{scores[id].score}</span>}
          </button>
        ))}
      </div>
      {ids.map((id) => (
        <div key={id} role="tabpanel" id={`panel-${id}`} aria-labelledby={`tab-${id}`} hidden={active !== id}>
          <Conversation
            id={id}
            earlier={[]}
            llm={llm}
            onScored={(messages, result) => {
              setScores((s) => ({ ...s, [id]: result }));
              setThread(id, messages, result.score);
              moveActual(id, result.reply ? 'replied' : 'contacted');
              onAction({ personaId: id, score: result.score, band: result.band });
              if (activeRef.current !== id && result.reply) onToast(t('{name} replied', { name: d(personas[id].firstName) }));
            }}
          />
        </div>
      ))}
      <Button className="mt-5" disabled={done.length < ids.length} onClick={finish}>
        {done.length < ids.length ? t('{n} of {total} sent', { n: done.length, total: ids.length }) : t('Continue')}
      </Button>
    </section>
  );
}

export function FollowUp({ event, llm, threads, actual, setThread, moveActual, onAction, onDone }: PanelProps<'follow_up'>) {
  const { t, d } = useTr();
  // Fixed on first render: scoring the follow-up changes `threads`, which must not switch the customer.
  const [{ id, earlier }] = useState(() => {
    const { personaId, earlier: firstMessage, theirReply } = event.payload;
    if (personaId) {
      const messages: Message[] = [];
      if (firstMessage) messages.push({ from: 'rep', text: firstMessage });
      if (theirReply) messages.push({ from: 'customer', text: theirReply });
      return { id: personaId, earlier: messages };
    }
    const [weakest] = (Object.keys(threads) as PersonaId[]).sort((a, b) => threads[a]!.score - threads[b]!.score);
    return { id: weakest ?? 'ramesh', earlier: weakest ? threads[weakest]!.messages : [] };
  });
  const [result, setResult] = useState<PanelResult | null>(null);
  const name = d(personas[id].firstName);
  const answered = earlier.at(-1)?.from === 'customer';
  return (
    <section>
      <h2 className="text-2xl font-bold">{t('One follow-up')}</h2>
      <p className="mb-5 mt-1 text-muted">
        {t(answered ? '{name} answered. Reply to what was said.' : '{name} hasn’t replied. Try once more, with something new.', { name })}
      </p>
      <Conversation
        id={id}
        earlier={earlier}
        llm={llm}
        onScored={(messages, scored) => {
          setThread(id, messages, scored.score);
          if (scored.reply && actual[id] === 'contacted') moveActual(id, 'replied');
          onAction({ personaId: id, score: scored.score, band: scored.band });
          setResult({
            score: scored.score,
            outcome: outcomeFor(scored.score),
            note: t(scored.reply ? 'Followed up with {name} and got a reply.' : 'Followed up with {name}, with no reply yet.', { name }),
          });
        }}
      />
      <Button className="mt-5" disabled={!result} onClick={() => onDone(result)}>
        {t('Continue')}
      </Button>
    </section>
  );
}
