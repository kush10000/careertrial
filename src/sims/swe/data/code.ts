import type { Locale } from "../../../contracts";
import { tr } from "../i18n";

export const order = `function total(order) {
  const price = order.price;
  const count = order.count;
  const fee = order.delivery;
  const discount = order.coupon;

  let bill = price * count;
  bill = bill + fee;

  if (discount > 0) {
    bill = bill + discount;
  }

  return bill;
}`;
export const starter = (locale: Locale) => `function estimate(items) {
  // ${tr(locale, "25 minutes + 5 per item")}
  // ${tr(locale, "An empty cart takes 0 minutes")}
  return items;
}`;
export const ci = (locale: Locale) =>
  starter(locale).replace("return items", "return 25 + items * 5");
export const cases = [0, 1, 2, 5].map((n) => ({
  n,
  value: n ? 25 + 5 * n : 0,
}));

// Work passed from one day to the next. Independent days still have fixtures.
export const handoffs = {
  day: { brief: "", feature: "", release: "" },
  week: { brief: "", feature: "", release: "" },
};
// A student plays the week over five real days, so the week's work is kept on the device.
const WEEK_KEY = "careertrial:swe-week";
export function loadWeek() {
  try {
    const saved = JSON.parse(localStorage.getItem(WEEK_KEY) || "{}");
    for (const k of ["brief", "feature", "release"] as const)
      if (typeof saved[k] === "string") handoffs.week[k] = saved[k];
  } catch {
    // Storage blocked or damaged: the fixtures take over.
  }
}
export function saveWeek() {
  try {
    localStorage.setItem(WEEK_KEY, JSON.stringify(handoffs.week));
  } catch {
    // Storage full or blocked: keep it in memory.
  }
}
export function candidate(feature: string, locale: Locale) {
  if (!feature) return ci(locale);
  return `function estimate(items) {
  // ${tr(locale, "A teammate added a fallback for missing estimates.")}
  return calculate(items) || 25;
}

function calculate(items) {
  const submitted = (() => {
${feature}
    return estimate;
  })();
  return submitted(items);
}`;
}
