import type { Locale } from '@/contracts';
import type { Text } from './i18n';

/** Text in both call languages. Hindi uses Devanagari so speech engines read it correctly. */
export type Localized = Record<Locale, string>;

export type PersonaId = 'ramesh' | 'farida' | 'vikram';

export interface HiddenFact {
  id: string;
  /** Safe to show the model before the fact is found: names the area, never the fact. */
  topic: string;
  /** Sent to the model only after the student asks about it. */
  detail: string;
  /** Matches a student's line that touches this area, in English, Hinglish or Hindi. */
  pattern: RegExp;
  /** Short version for the "what you found out" card. */
  label: string;
  /** Spoken line used when no AI is available. */
  reveal: Localized;
}

export interface Persona {
  id: PersonaId;
  name: string;
  firstName: string;
  shop: string;
  city: string;
  gender: 'male' | 'female';
  mood: string;
  style: Localized;
  known: string[];
  facts: HiddenFact[];
  objection: { text: string; line: Localized; answerPattern: RegExp };
  goal: { id: 'demo' | 'trial'; text: string; yes: Localized };
  voice: { speaker: string; pitch: number; rate: number };
  lines: {
    greeting: Localized;
    smallTalk: Localized;
    whichProblem: Localized;
    notYet: Localized;
    earlyPitch: Localized;
    nothingElse: Localized[];
    softened: Localized;
    warning: Localized;
    hangUp: Localized;
    timeUp: Localized;
    silence: Localized;
  };
  message: { interested: string; unsure: string };
}

export type Speaker = 'rep' | 'customer';

export interface Line {
  id: number;
  speaker: Speaker;
  text: string;
  /** Set by code, not by the model, so the scorecard only praises things that happened. */
  moment?: string;
}

export type EndReason = 'goal' | 'customer_hung_up' | 'student_hung_up' | 'time_up';

export type Stage = 'prospect' | 'contacted' | 'replied' | 'call_done' | 'demo_booked' | 'lost';
export type Pipeline = Record<PersonaId, Stage>;

export const STAGES: { id: Stage; label: Text }[] = [
  { id: 'prospect', label: 'Prospect' },
  { id: 'contacted', label: 'Contacted' },
  { id: 'replied', label: 'Replied' },
  { id: 'call_done', label: 'Call done' },
  { id: 'demo_booked', label: 'Demo booked' },
  { id: 'lost', label: 'Lost' },
];

/** A daily target, counted from the pipeline. */
export interface Target {
  count: number;
  of: 'replies' | 'demos';
}

const COUNTS: Record<Target['of'], Stage[]> = {
  replies: ['replied', 'call_done', 'demo_booked'],
  demos: ['demo_booked'],
};
export const TARGET_LABEL: Record<Target['of'], Text> = { replies: 'Replies', demos: 'Demos and trials booked' };
export const reached = (pipeline: Pipeline, of: Target['of']) =>
  Object.values(pipeline).filter((stage) => COUNTS[of].includes(stage)).length;
