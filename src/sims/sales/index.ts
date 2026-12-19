import type { CareerModule } from '@/contracts';
import { SalesSim } from './SalesSim';
import { level1 } from './scenarios/level1';
import { level2 } from './scenarios/level2';
import { level3 } from './scenarios/level3';
import { level4 } from './scenarios/level4';
import { week } from './scenarios/week';
import { inHindi } from './i18n';

const scenarios = [level1, level2, level3, level4, week];

const salesModule: CareerModule = {
  careerId: 'sales',
  displayName: 'Sales Representative',
  tagline: 'Understand people, make real calls, win a yes',
  scenarios: [...scenarios, ...scenarios.map(inHindi)],
  Component: SalesSim,
};

export default salesModule;
