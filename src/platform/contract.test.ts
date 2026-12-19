// Checks every registered CareerModule against the shared contract (src/contracts/index.ts) and the platform's assumptions.
import { describe, expect, it } from 'vitest';
import swe from '@/sims/swe';
import sales from '@/sims/sales';
import type { CareerModule, Scenario } from '@/contracts';

const modules: CareerModule[] = [swe, sales];

describe.each(modules.map((m) => [m.careerId, m] as const))('%s module', (_id, mod) => {
  it('has a display name, tagline, component and scenarios', () => {
    expect(mod.displayName).toBeTruthy();
    expect(mod.tagline).toBeTruthy();
    expect(typeof mod.Component).toBe('function');
    expect(mod.scenarios.length).toBeGreaterThan(0);
  });

  it('covers levels 1–4 in day mode and has a week scenario', () => {
    const dayLevels = new Set(mod.scenarios.filter((s) => s.duration === 'day').map((s) => s.level));
    for (const l of [1, 2, 3, 4]) expect(dayLevels.has(l), `day level ${l}`).toBe(true);
    expect(mod.scenarios.some((s) => s.duration === 'week')).toBe(true);
  });

  for (const s of mod.scenarios) {
    describe(`${s.id} (${s.locale})`, () => {
      it('matches its module and has a valid shape', () => {
        expect(s.careerId).toBe(mod.careerId);
        expect(s.level).toBeGreaterThanOrEqual(1);
        expect(s.level).toBeLessThanOrEqual(4);
        expect(['en', 'hi']).toContain(s.locale);
        expect(s.intro.company && s.intro.role && s.intro.brief).toBeTruthy();
        expect(s.sessions.length).toBe(s.duration === 'week' ? 5 : 1);
      });
      it('has why-college links for the skills it uses', () => {
        expect(s.whyCollege.length).toBeGreaterThan(0);
        const skills = new Set(s.sessions.flatMap((x) => x.events.flatMap((e) => e.skills)));
        for (const w of s.whyCollege) expect(w.subject && w.where && w.note).toBeTruthy();
        expect(s.whyCollege.some((w) => skills.has(w.skill))).toBe(true);
      });
      it('has unique session ids, ordered events with unique ids and mentor hints', () => {
        expect(new Set(s.sessions.map((x) => x.id)).size).toBe(s.sessions.length);
        for (const sess of s.sessions) {
          expect(sess.events.length).toBeGreaterThan(0);
          expect(new Set(sess.events.map((e) => e.id)).size).toBe(sess.events.length);
          const mins = sess.events.map((e) => e.atMinute);
          expect(mins).toEqual([...mins].sort((a, b) => a - b));
          const tasks = sess.events.filter((e) => e.skills.length > 0);
          for (const e of tasks) expect(e.mentorHints?.length ?? 0, `${sess.id}/${e.id} mentorHints`).toBeGreaterThan(0);
        }
      });
    });
  }
});

it('scenario ids are unique per language across all modules', () => {
  const ids = modules.flatMap((m) => m.scenarios.map((s) => `${s.id}/${s.locale}`));
  expect(new Set(ids).size).toBe(ids.length);
});

it('a translated scenario has the same sessions and events, so progress carries over', () => {
  const shape = (s: Scenario) => s.sessions.map((x) => [x.id, x.events.map((e) => [e.id, e.type, e.atMinute, e.skills])]);
  for (const m of modules)
    for (const hi of m.scenarios.filter((s) => s.locale === 'hi')) {
      const en = m.scenarios.find((s) => s.id === hi.id && s.locale === 'en')!;
      expect(shape(hi)).toEqual(shape(en));
      expect([hi.level, hi.duration]).toEqual([en.level, en.duration]);
    }
});
