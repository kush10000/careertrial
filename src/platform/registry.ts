import modules from '@/src/sims/registry';
import type { CareerId, CareerModule, Locale } from '@/src/contracts';

export const allModules = modules;
export function getModule(id: string): CareerModule | undefined {
  return modules.find((m) => m.careerId === (id as CareerId));
}
/** A translated scenario shares its id with the English one, so pick by language and fall back to what exists. */
export function findScenario(scenarioId: string, locale: Locale = 'en') {
  for (const m of modules) {
    const found = m.scenarios.filter((x) => x.id === scenarioId);
    const s = found.find((x) => x.locale === locale) ?? found[0];
    if (s) return { module: m, scenario: s };
  }
  return undefined;
}
