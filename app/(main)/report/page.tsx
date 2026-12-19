'use client';
import { useEffect, useMemo, useState } from 'react';
import type { CareerModule, Locale } from '@/src/contracts';
import { Card } from '@/src/contracts/ui';
import { useDB } from '@/src/platform/hooks';
import { allModules } from '@/src/platform/registry';
import { findScenario } from '@/src/platform/registry';
import { finishedRuns, runXp, taskHints } from '@/src/platform/game';
import type { DB, Run } from '@/src/platform/store';
import { store } from '@/src/platform/store';
import { callLlm } from '@/src/platform/llm';
import { Quadrant, type QuadPoint } from '@/src/platform/components/Quadrant';
import { CountUp } from '@/src/platform/components/CountUp';
import { Icon } from '@/src/platform/components/Icon';
import { careerAccent, careerName, skillName } from '@/src/platform/content';
import { useLocale, useT } from '@/src/platform/i18n';

const REFLECTION_SYSTEM = `You write a reflection for a school student (Class 8–12) who just tried
real tasks from a career. You receive their task results and feeling ratings.
Describe what they did, what seemed to energise them and what felt hard,
using their own data. Use simple words. Never recommend or rule out a career,
never predict success, never compare them with others. End with three
open questions they can ask themselves. Reply in {locale}.`;

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function hashOf(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return String(h);
}

function careerData(db: DB, mod: CareerModule, locale: Locale) {
  const runs = [...finishedRuns(db, mod.careerId).values()].sort((a, b) => a.level - b.level || a.startedAt - b.startedAt);
  const tasks = runs.flatMap((r) => r.tasks.map((t) => ({ run: r, task: t })));
  const scores = tasks.map((x) => x.task.score);
  const feelings = runs.flatMap((r) => (r.feeling ? [r.feeling.rating] : []));
  const skills = [...new Set(tasks.flatMap((x) => x.task.skills))];
  const why = new Map<string, { skill: string; subject: string; where: string; note: string }>();
  for (const r of runs) {
    const s = findScenario(r.scenarioId, locale)?.scenario;
    s?.whyCollege.forEach((w) => skills.includes(w.skill) && !why.has(w.subject + w.where) && why.set(w.subject + w.where, w)); // one entry per subject
  }
  const hints = tasks.reduce((n, x) => n + taskHints(db, x.run, x.task), 0);
  return { runs, tasks, skills, why: [...why.values()], avgScore: avg(scores), avgFeeling: avg(feelings), hints };
}

function sessionLabel(r: Run, locale: Locale) {
  const s = findScenario(r.scenarioId, locale)?.scenario;
  const sess = s?.sessions.find((x) => x.id === r.sessionId);
  return { short: `L${r.level}${s && s.sessions.length > 1 ? `·${(s.sessions.indexOf(sess!) ?? 0) + 1}` : ''}`, title: s?.title ?? r.scenarioId, sessLabel: sess?.label ?? '' };
}

export default function ReportPage() {
  const db = useDB();
  const t = useT();
  const locale = useLocale();
  const tried = allModules.filter((m) => db.runs.some((r) => r.careerId === m.careerId && r.finishedAt));
  const [tab, setTab] = useState<string | null>(null);
  const current = tried.find((m) => m.careerId === tab) ?? tried[0];

  return (
    <main className="flex flex-col gap-5">
      <header>
        <h1 className="text-2xl font-bold">{t('report.title')}</h1>
        <p className="text-muted">{t('report.intro')}</p>
      </header>
      {!current ? (
        <Card>
          <p>{t('report.empty')}</p>
        </Card>
      ) : (
        <>
          <div role="tablist" aria-label={t('report.title')} className="flex gap-2 overflow-x-auto">
            {tried.map((m) => {
              const on = m.careerId === current.careerId;
              return (
                <button
                  key={m.careerId}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setTab(m.careerId)}
                  className="min-h-11 shrink-0 rounded-full border-2 px-4 font-semibold"
                  style={{ borderColor: careerAccent(m.careerId), background: on ? careerAccent(m.careerId) : 'transparent', color: on ? 'var(--text-on-accent)' : careerAccent(m.careerId) }}
                >
                  {careerName(m, locale)}
                </button>
              );
            })}
          </div>
          <CareerReport key={current.careerId} db={db} mod={current} />
        </>
      )}
    </main>
  );
}

function CareerReport({ db, mod }: { db: DB; mod: CareerModule }) {
  const t = useT();
  const locale = useLocale();
  const accent = careerAccent(mod.careerId);
  const d = useMemo(() => careerData(db, mod, locale), [db, mod, locale]);
  const [summary, setSummary] = useState<{ summary: string; questions: string[] } | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'error'>('idle');

  const payload = useMemo(
    () =>
      JSON.stringify({
        career: mod.displayName,
        sessions: d.runs.map((r) => ({
          level: r.level,
          scenario: sessionLabel(r, locale).title,
          feeling: r.feeling ? { rating1to5: r.feeling.rating, word: r.feeling.word ?? null } : null,
          tasks: r.tasks.map((x) => ({ skills: x.skills, outcome: x.outcome, score: x.score, hintsUsed: taskHints(db, r, x), whatTheyDid: x.note ?? '' })),
        })),
      }),
    [d, db, mod, locale],
  );

  useEffect(() => {
    const hash = hashOf(payload + locale);
    const cached = store.getSummary(mod.careerId);
    /* eslint-disable react-hooks/set-state-in-effect */
    if (cached?.hash === hash) {
      setSummary(cached);
      return;
    }
    setState('loading');
    /* eslint-enable react-hooks/set-state-in-effect */
    const ctrl = new AbortController();
    callLlm(
      {
        system: REFLECTION_SYSTEM.replace('{locale}', locale === 'hi' ? 'Hindi' : 'English'),
        messages: [
          {
            role: 'user',
            content: `Here is the student's data as JSON:\n${payload}\n\nReturn JSON with this shape: {"summary": "3 to 5 short sentences", "questions": ["q1", "q2", "q3"]}`,
          },
        ],
        json: true,
      },
      ctrl.signal,
    )
      .then((text) => {
        const parsed = JSON.parse(text) as { summary?: unknown; questions?: unknown };
        if (typeof parsed.summary !== 'string' || !Array.isArray(parsed.questions)) throw new Error('bad shape');
        const v = { hash, summary: parsed.summary, questions: parsed.questions.filter((q): q is string => typeof q === 'string').slice(0, 3) };
        store.saveSummary(mod.careerId, v);
        setSummary(v);
        setState('idle');
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          console.warn('[report] summary unavailable', e);
          setState('error');
        }
      });
    return () => ctrl.abort();
  }, [payload, locale, mod.careerId]);

  const points: QuadPoint[] = [
    ...d.runs
      .filter((r) => r.feeling)
      .map((r) => {
        const l = sessionLabel(r, locale);
        const sc = avg(r.tasks.map((x) => x.score));
        return { id: `${r.scenarioId}::${r.sessionId}`, label: l.short, score: sc, feeling: r.feeling!.rating, detail: `${l.title}${l.sessLabel ? ` (${l.sessLabel})` : ''}: ${Math.round(sc)} / ${r.feeling!.rating}` };
      }),
  ];
  if (d.avgFeeling > 0) points.push({ id: 'overall', label: '', score: d.avgScore, feeling: d.avgFeeling, overall: true, detail: `${t('report.legendOverall')}: ${Math.round(d.avgScore)} / ${d.avgFeeling.toFixed(1)}` });

  const questions = summary?.questions.length === 3 ? summary.questions : [t('report.q1'), t('report.q2'), t('report.q3')];

  return (
    <div className="flex flex-col gap-5" role="tabpanel">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: t('report.sessions'), value: d.runs.length, dec: 0 },
          { label: t('report.avgScore'), value: d.avgScore, dec: 0 },
          { label: t('report.avgFeel'), value: d.avgFeeling, dec: 1, suffix: ' / 5' },
          { label: t('xp.label'), value: d.runs.reduce((s, r) => s + runXp(db, r), 0), dec: 0 },
        ].map((s) => (
          <Card key={s.label} className="p-3">
            <p className="text-sm text-muted">{s.label}</p>
            <p className="text-2xl font-bold">
              <CountUp value={s.value} decimals={s.dec} suffix={s.suffix} />
            </p>
          </Card>
        ))}
      </div>

      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('report.summary')}</h2>
        {state === 'loading' && !summary && (
          <div aria-busy="true" aria-label={t('report.summaryLoading')} className="flex flex-col gap-2">
            <p className="text-sm text-muted">{t('report.summaryLoading')}</p>
            <div className="h-3 w-full animate-pulse rounded bg-sunken" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-sunken" />
            <div className="h-3 w-4/6 animate-pulse rounded bg-sunken" />
          </div>
        )}
        {summary && <p>{summary.summary}</p>}
        {state === 'error' && !summary && <p className="text-sm text-muted">{t('report.summaryError')}</p>}
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('report.chart')}</h2>
        <Card>
          <Quadrant points={points} accent={accent} />
        </Card>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('report.tasks')}</h2>
        <ul className="flex flex-col gap-2">
          {d.runs.map((r) => {
            const l = sessionLabel(r, locale);
            return (
              <li key={`${r.scenarioId}::${r.sessionId}`}>
                <Card className="flex flex-col gap-1">
                  <p className="font-semibold">
                    {t('map.level', { n: r.level })}: {l.title}
                    {l.sessLabel && <span className="font-normal text-muted"> · {l.sessLabel}</span>}
                  </p>
                  <p className="text-sm text-muted">
                    {r.feeling ? `${t(`feel.${r.feeling.rating}` as 'feel.1')}${r.feeling.word ? ` · “${r.feeling.word}”` : ''}` : t('report.noFeeling')}
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-sm">
                    {r.tasks.map((x) => (
                      <li key={x.eventId}>
                        {x.note ?? x.eventId} <span className="text-muted">({x.score})</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('report.skills')}</h2>
        <ul className="flex flex-wrap gap-2">
          {d.skills.map((s) => (
            <li key={s} className="rounded-full border border-line bg-raised px-3 py-1 text-sm capitalize">
              {skillName(s, locale)}
            </li>
          ))}
        </ul>
      </section>

      {d.why.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{t('report.why')}</h2>
          <ul className="flex flex-col gap-2">
            {d.why.map((w) => (
              <li key={w.subject + w.where}>
                <Card className="flex gap-3">
                  <Icon name="book" style={{ color: accent }} />
                  <div>
                    <p className="font-semibold">
                      {w.subject} <span className="font-normal text-muted">· {w.where}</span>
                    </p>
                    <p className="text-sm">{w.note}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{t('report.questions')}</h2>
        <ol className="flex flex-col gap-2">
          {questions.map((q, i) => (
            <li key={i}>
              <Card className="flex gap-3">
                <span className="font-bold" style={{ color: accent }}>
                  {i + 1}
                </span>
                <p>{q}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
