'use client';
import { Icon } from './Icon';
import { useT } from '../i18n';

const DAY_START = 9 * 60; // 9:00 AM

/** In-sim clock: shows when the current event is scheduled (9:00 + atMinute).
 *  It doesn't tick on its own, because the module owns timing inside a session (contract rule 2). */
export function SimClock({ atMinute }: { atMinute: number }) {
  const t = useT();
  const total = DAY_START + atMinute;
  const h = Math.floor(total / 60) % 24;
  const mm = String(total % 60).padStart(2, '0');
  const label = `${((h + 11) % 12) + 1}:${mm} ${h < 12 ? 'AM' : 'PM'}`;
  return (
    <span className="inline-flex items-center gap-1 font-semibold tabular-nums" aria-label={t('player.clock', { time: label })}>
      <Icon name="clock" size={18} />
      {label}
    </span>
  );
}
