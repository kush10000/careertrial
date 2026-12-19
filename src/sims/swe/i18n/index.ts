import { createContext, useContext } from 'react';
import type { Locale, Scenario } from '../../../contracts';
import { HI } from './hi';

export type Text = keyof typeof HI;
type Vars = Record<string, string | number>;

const fill = (text: string, vars: Vars = {}) => text.replace(/\{(\w+)\}/g, (all, name: string) => String(vars[name] ?? all));

/** For sentences written in code. The English sentence is the key, so a missing translation fails the typecheck. */
export const tr = (locale: Locale, text: Text, vars?: Vars) => fill(locale === 'hi' ? HI[text] : text, vars);

/** For sentences that live in data. Anything without a translation stays as it is. */
export const trData = (locale: Locale, text: string): string =>
  locale === 'hi' && Object.hasOwn(HI, text) ? HI[text as Text] : text;

/** Set once by SweSim, so panels don't have to pass the locale down. */
export const LocaleContext = createContext<Locale>('en');
export function useTr() {
  const locale = useContext(LocaleContext);
  return {
    locale,
    t: (text: Text, vars?: Vars) => tr(locale, text, vars),
    d: (text: string) => trData(locale, text),
  };
}

const deep = (value: unknown): unknown => {
  if (typeof value === 'string') return trData('hi', value);
  if (Array.isArray(value)) return value.map(deep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, deep(v)]));
  return value;
};

/** The Hindi version of a scenario. It keeps the same ids, so progress carries over when a student switches language. */
export const inHindi = (scenario: Scenario): Scenario => ({ ...(deep(scenario) as Scenario), locale: 'hi' });
