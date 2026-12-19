import { beforeEach, expect, it } from 'vitest';
import { handoffs, loadWeek, saveWeek } from './data/code';

const blank = () => Object.assign(handoffs.week, { brief: '', feature: '', release: '' });
beforeEach(() => {
  localStorage.clear();
  blank();
});

it('keeps the week’s work for the next day, after the page was closed', () => {
  Object.assign(handoffs.week, { brief: 'Start with 25 minutes.', feature: 'function estimate() {}' });
  saveWeek();
  blank(); // a fresh page starts empty
  loadWeek();
  expect(handoffs.week).toEqual({ brief: 'Start with 25 minutes.', feature: 'function estimate() {}', release: '' });
});

it('ignores damaged storage', () => {
  localStorage.setItem('careertrial:swe-week', '{oops');
  expect(() => loadWeek()).not.toThrow();
  localStorage.setItem('careertrial:swe-week', '{"feature": 5}');
  loadWeek();
  expect(handoffs.week.feature).toBe('');
});
