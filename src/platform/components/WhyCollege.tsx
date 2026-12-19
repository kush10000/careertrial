'use client';
import { motion as m, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import type { WhyCollegeLink } from '@/src/contracts';
import { Card, motion } from '@/src/contracts/ui';
import { Icon } from './Icon';
import { useLocale, useT } from '../i18n';
import { skillName } from '../content';

function FlipCard({ link, accent }: { link: WhyCollegeLink; accent: string }) {
  const [flipped, setFlipped] = useState(false);
  const reduce = useReducedMotion();
  const t = useT();
  const skill = skillName(link.skill, useLocale());
  const front = (
    <>
      <p className="text-sm text-muted">{t('why.task')}</p>
      <p className="text-xl font-bold capitalize" style={{ color: accent }}>
        {skill}
      </p>
    </>
  );
  const back = (
    <>
      <p className="flex items-center gap-1 font-bold">
        <Icon name="book" size={18} />
        {link.subject}
      </p>
      <p className="text-sm text-muted">{link.where}</p>
      <p className="mt-1 text-sm">{link.note}</p>
    </>
  );

  if (reduce) {
    return (
      <Card className="flex flex-col gap-2">
        {front}
        <hr className="border-line" />
        {back}
      </Card>
    );
  }

  return (
    <button
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
      aria-label={`${skill}: ${flipped ? link.subject : t('why.tap')}`}
      className="relative h-40 w-full text-left [perspective:1000px]"
    >
      <m.div
        className="relative h-full w-full [transform-style:preserve-3d]"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: motion.slow, ease: motion.ease }}
      >
        <Card className="absolute inset-0 flex flex-col justify-center [backface-visibility:hidden]">{front}</Card>
        <Card className="absolute inset-0 flex flex-col justify-center [backface-visibility:hidden] [transform:rotateY(180deg)]">{back}</Card>
      </m.div>
    </button>
  );
}

export function WhyCollegeCards({ links, accent }: { links: WhyCollegeLink[]; accent: string }) {
  const t = useT();
  if (!links.length) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{t('why.title')}</h2>
      <p className="text-sm text-muted">{t('why.tap')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <FlipCard key={l.skill + l.subject} link={l} accent={accent} />
        ))}
      </div>
    </section>
  );
}
