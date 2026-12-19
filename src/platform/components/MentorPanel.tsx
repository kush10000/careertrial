'use client';
import { AnimatePresence, motion as m, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { MentorApi } from '@/src/contracts';
import { Button, motion } from '@/src/contracts/ui';
import { Icon } from './Icon';
import { useT } from '../i18n';

interface Msg {
  from: 'me' | 'mentor';
  text: string;
  error?: boolean;
}

/** Illustrated colleague avatar (SVG, gentle idle "breathing" unless reduced motion). */
function Avatar({ accent }: { accent: string }) {
  const reduce = useReducedMotion();
  return (
    <m.svg
      viewBox="0 0 48 48"
      width={44}
      height={44}
      aria-hidden
      animate={reduce ? undefined : { y: [0, -1.5, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
    >
      <circle cx="24" cy="24" r="23" fill="var(--primary-soft)" />
      <path d="M10 44c2-8 8-11 14-11s12 3 14 11" fill={accent} />
      <circle cx="24" cy="20" r="9" fill="#e9b48a" />
      <path d="M15 18c0-6 4-9 9-9s9 3 9 9c-3-2-6-3-9-3s-6 1-9 3z" fill="#2b2b2b" />
      <circle cx="21" cy="21" r="1.2" fill="#2b2b2b" />
      <circle cx="27" cy="21" r="1.2" fill="#2b2b2b" />
      <path d="M21 25q3 2 6 0" stroke="#2b2b2b" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </m.svg>
  );
}

function TypingDots() {
  const t = useT();
  return (
    <span className="inline-flex gap-1" aria-label={t('mentor.typing')}>
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 150}ms` }} />
      ))}
    </span>
  );
}

/** Bottom sheet on phones, side panel on desktop (≥ 1024 px). */
export function MentorPanel({
  open,
  onClose,
  mentor,
  scenarioId,
  eventId,
  accent,
}: {
  open: boolean;
  onClose: () => void;
  mentor: MentorApi;
  scenarioId: string;
  eventId: string | null;
  accent: string;
}) {
  const t = useT();
  const reduce = useReducedMotion();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [desktop, setDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: reduce ? 'auto' : 'smooth' });
  }, [msgs, busy, reduce]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const id = setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(id);
    };
  }, [open, onClose]);

  const ask = async (q: string) => {
    const question = q.trim() || 'Can you give me a hint?';
    if (busy || !eventId) return;
    setMsgs((m) => [...m, { from: 'me', text: question }]);
    setText('');
    setBusy(true);
    try {
      const a = await mentor.ask(question, { scenarioId, eventId });
      setMsgs((m) => [...m, { from: 'mentor', text: a }]);
    } catch {
      setMsgs((m) => [...m, { from: 'mentor', text: t('mentor.error'), error: true }]);
    } finally {
      setBusy(false);
    }
  };

  const initial = reduce ? { opacity: 0 } : desktop ? { x: '100%' } : { y: '100%' };
  const animateTo = reduce ? { opacity: 1 } : desktop ? { x: 0 } : { y: 0 };

  return (
    <AnimatePresence>
      {open && (
        <>
          {!desktop && (
            <m.div
              key="scrim"
              className="fixed inset-0 z-40 bg-black/30"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
            />
          )}
          <m.aside
            key="panel"
            role="dialog"
            aria-modal={!desktop}
            aria-label={t('mentor.title')}
            className={
              desktop
                ? 'fixed bottom-0 right-0 top-0 z-50 flex w-96 flex-col border-l border-line bg-raised shadow-xl'
                : 'fixed inset-x-0 bottom-0 z-50 flex max-h-[80dvh] min-h-[50dvh] flex-col rounded-t-2xl border-t border-line bg-raised shadow-xl'
            }
            initial={initial}
            animate={animateTo}
            exit={initial}
            transition={{ duration: motion.base, ease: motion.ease }}
          >
            <header className="flex items-center gap-3 border-b border-line p-3">
              <Avatar accent={accent} />
              <div className="flex-1">
                <p className="font-bold">{t('mentor.title')}</p>
                <p className="text-xs text-muted">{t('mentor.hintCost')}</p>
              </div>
              <Button variant="ghost" size="icon" onClick={onClose} aria-label={t('common.close')}>
                <Icon name="close" />
              </Button>
            </header>
            <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
              <p className="max-w-[85%] rounded-2xl rounded-tl-sm bg-sunken p-3">{t('mentor.hello')}</p>
              {msgs.map((msg, i) => (
                <p
                  key={i}
                  className={
                    msg.from === 'me'
                      ? 'ml-auto max-w-[85%] rounded-2xl rounded-tr-sm p-3 text-on-accent'
                      : `max-w-[85%] rounded-2xl rounded-tl-sm p-3 ${msg.error ? 'bg-danger-soft text-danger' : 'bg-sunken'}`
                  }
                  style={msg.from === 'me' ? { background: accent } : undefined}
                >
                  {msg.text}
                </p>
              ))}
              {busy && (
                <p className="w-fit rounded-2xl rounded-tl-sm bg-sunken p-3">
                  <TypingDots />
                </p>
              )}
            </div>
            <form
              className="flex gap-2 border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              onSubmit={(e) => {
                e.preventDefault();
                ask(text);
              }}
            >
              <label htmlFor="mentor-input" className="sr-only">
                {t('mentor.label')}
              </label>
              <input
                id="mentor-input"
                ref={inputRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t('mentor.placeholder')}
                maxLength={400}
                className="min-h-11 flex-1 rounded-[var(--radius)] border border-line bg-raised px-3"
              />
              <Button type="submit" size="icon" accent={accent} disabled={busy || !eventId} aria-label={t('mentor.send')}>
                <Icon name="send" />
              </Button>
            </form>
          </m.aside>
        </>
      )}
    </AnimatePresence>
  );
}
