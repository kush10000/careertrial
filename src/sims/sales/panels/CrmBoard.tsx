'use client';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Button, Card, ProgressBar } from '@/sims/sales/ui/kit';
import { duration } from '@/sims/sales/ui/kit';
import { useTr } from '../i18n';
import { outcomeFor, type PanelProps } from '../panel';
import { personaIds, personas } from '../personas';
import { reached, STAGES, TARGET_LABEL, type PersonaId, type Stage } from '../types';
import { Avatar } from '../ui/Avatar';
import { useDrop } from '../ui/useDrop';

const stageLabel = (id: Stage) => STAGES.find((s) => s.id === id)!.label;

export function CrmBoard({ event, board, setBoard, actual, moveActual, target, onAction, onDone }: PanelProps<'crm_update'>) {
  const { t, d } = useTr();
  const name = (id: PersonaId) => d(personas[id].firstName);
  const truth = event.payload.truth ?? actual;
  const { zone, zoneAt } = useDrop<Stage>();
  const [checked, setChecked] = useState(false);
  const move = (id: PersonaId, stage: Stage | null) => {
    if (checked || !stage || board[id] === stage) return;
    onAction({ personaId: id, from: board[id], to: stage });
    setBoard({ ...board, [id]: stage });
  };
  const right = personaIds.filter((id) => board[id] === truth[id]);
  const score = Math.round((right.length / personaIds.length) * 100);

  return (
    <section>
      <h2 className="text-2xl font-bold">{t('Update your board')}</h2>
      <p className="mt-1 text-muted">{t('Put each customer where they really are now. Drag a card, or use its “Move to” menu.')}</p>
      {event.payload.story && (
        <ul className="mt-4 space-y-2">
          {event.payload.story.map((s) => (
            <li key={s} className="rounded-[var(--radius)] bg-canvas px-4 py-3 text-base ring-1 ring-line">
              {s}
            </li>
          ))}
        </ul>
      )}
      {target && (
        <div className="mt-5 max-w-sm">
          <p className="mb-1.5 text-sm">
            {t('{label} on your board: {n} of {total}', { label: t(TARGET_LABEL[target.of]), n: reached(board, target.of), total: target.count })}
          </p>
          <ProgressBar value={reached(board, target.of)} max={target.count} label={t(TARGET_LABEL[target.of])} />
        </div>
      )}
      <div className="mt-5 grid auto-cols-[minmax(150px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-3">
        {STAGES.map((stage) => (
          <div key={stage.id} ref={zone(stage.id)} className="min-h-56 rounded-[var(--radius)] bg-line/45 p-2.5">
            <h3 className="px-1 pb-2 text-sm font-semibold text-muted">{t(stage.label)}</h3>
            {personaIds
              .filter((id) => board[id] === stage.id)
              .map((id) => (
                <motion.div
                  key={id}
                  layoutId={`crm-${id}`}
                  drag={!checked}
                  dragSnapToOrigin
                  whileDrag={{ scale: 1.04, zIndex: 30 }}
                  onDragEnd={(e) => move(id, zoneAt(e))}
                  transition={{ duration: duration.base }}
                  className="relative mb-2 cursor-grab touch-none"
                >
                  <Card className="p-3">
                    <div className="flex items-center gap-2">
                      <Avatar id={id} size={32} />
                      <span className="font-semibold">{name(id)}</span>
                    </div>
                    <select
                      aria-label={t('Move {name} to', { name: name(id) })}
                      value=""
                      disabled={checked}
                      onChange={(e) => move(id, e.target.value as Stage)}
                      onPointerDownCapture={(e) => e.stopPropagation()}
                      className="mt-2 min-h-9 w-full rounded-[var(--radius)] bg-tile px-2 text-sm"
                    >
                      <option value="" disabled>
                        {t('Move to…')}
                      </option>
                      {STAGES.filter((s) => s.id !== board[id]).map((s) => (
                        <option key={s.id} value={s.id}>
                          {t(s.label)}
                        </option>
                      ))}
                    </select>
                  </Card>
                </motion.div>
              ))}
          </div>
        ))}
      </div>
      <div role="status" className="mt-4">
        {checked && (
          <ul className="space-y-2 text-base">
            {personaIds.map((id) => (
              <li key={id} className={board[id] === truth[id] ? 'text-good' : 'text-warn'}>
                {board[id] === truth[id]
                  ? t('{name}: right, {stage}.', { name: name(id), stage: t(stageLabel(truth[id])) })
                  : t('{name}: should be in {stage}.', { name: name(id), stage: t(stageLabel(truth[id])) })}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Button
        className="mt-4"
        onClick={() => {
          if (!checked) return setChecked(true);
          setBoard(truth);
          personaIds.forEach((id) => moveActual(id, truth[id]));
          onDone({ score, outcome: outcomeFor(score), note: t('Placed {right} of {total} customers in the right column.', { right: right.length, total: personaIds.length }) });
        }}
      >
        {t(checked ? 'Continue' : 'Check my board')}
      </Button>
    </section>
  );
}
