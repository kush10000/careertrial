"use client";
import { useEffect, useRef, useState } from "react";
import { MotionConfig, motion } from "motion/react";
import {
  TriangleAlert,
  Clock3,
  Lightbulb,
  ArrowRight,
  Activity,
  Terminal,
  GitBranch,
  FlaskConical,
  CheckCircle2,
} from "lucide-react";
import type {
  SimModuleProps,
  TaskResult,
  TelemetryEvent,
} from "../../contracts";
import { Badge, Button, Card, Toast, ProgressBar } from "./ui";
import { prefersReducedMotion, timing } from "./ui";
import { LocaleContext, tr, trData, type Text } from "./i18n";
import { ChatPanel, Message } from "./panels/ChatPanel";
import { DeployList, LogViewer, MetricsChart } from "./panels/Tools";
import { CodeEditor, Pipeline, PullRequest, TestRunner } from "./panels/Work";
import { score, Actions } from "./scoring";
import { pm, grade } from "./team";
import { run, Run } from "./runner/worker";
import { starter, candidate, handoffs, loadWeek, saveWeek, order, cases } from "./data/code";
type Tool = "Tests" | "Logs" | "Metrics" | "Deploys";
const blank: Actions = {
  wrong: 0,
  facts: [],
  passes: 0,
  total: cases.length,
  deploy: 0,
  fix: "",
  watched: false,
  grade: 0,
};
export default function SweSim(props: SimModuleProps) {
  return (
    <LocaleContext value={props.locale}>
      <SessionWorkspace
        key={props.scenario.id + ":" + props.session.id}
        {...props}
      />
    </LocaleContext>
  );
}
function SessionWorkspace({
  scenario,
  session,
  locale,
  mentor,
  onComplete,
  onTelemetry,
}: SimModuleProps) {
  const t = (text: Text, vars?: Record<string, string | number>) =>
    tr(locale, text, vars);
  const friday = scenario.duration === "week" && session.id === "s4";
  const events = session.events,
    level = scenario.level;
  const handoff = handoffs[scenario.duration];
  const [index, setIndex] = useState(0),
    e = events[index],
    type = e.type,
    p = e.payload as { name: string; brief: string },
    first = type === "standup",
    wrap = type === "wrap_up",
    incident = events.some((x) => x.type === "alert"),
    release = events.some((x) => x.type === "canary_deploy"),
    details = events[1].payload as typeof p;
  const [messages, chat] = useState<Message[]>([
    [
      0,
      t("Good morning! Today’s focus is {name}. I’m here if you need a hand.", {
        name: details.name.toLowerCase(),
      }),
    ],
    [
      1,
      t(
        incident
          ? "Please keep an eye on checkout today. It’s our lunch rush."
          : release
            ? "Let’s get delivery estimates out to customers today."
            : "Customers want to see estimated delivery time on the order page.",
      ),
    ],
  ]);
  const [tab, tool] = useState(incident ? "Metrics" : "Tests"),
    [pane, show] = useState("Code"),
    [dots, notify] = useState<string[]>(["Chat"]),
    [a, update] = useState(blank),
    [busy, wait] = useState(false),
    [hint, hints] = useState(0),
    [feedback, tell] = useState(""),
    [line, pick] = useState(-1),
    [code, edit] = useState(() => starter(locale)),
    [result, tests] = useState<Run>(),
    [text, write] = useState(""),
    [review, resolve] = useState<number[]>([]),
    [stage, step] = useState(0),
    [percent, slide] = useState(10),
    [tick, clock] = useState(0),
    [sample, watch] = useState(-1),
    [seen, inspect] = useState<string[]>([]);
  const [recovered, recover] = useState<number | null>(null);
  const [offset, advance] = useState(events[0].atMinute);
  const alertHints = useRef(0);
  const start = useRef(0),
    alert = useRef(0),
    lock = useRef(false),
    results = useRef<TaskResult[]>([]),
    edited = useRef(false);
  const say = (id: number, s: string) => {
    chat((m) => [...m, [id, s]]);
    notify((d) => [...d, "Chat"]);
  };
  function emit(kind: TelemetryEvent["kind"], data?: Record<string, unknown>) {
    onTelemetry({
      kind,
      data,
      ts: Date.now(),
      scenarioId: scenario.id,
      sessionId: session.id,
      eventId: e.id,
    });
  }
  function track(action: string) {
    if (
      type === "alert" &&
      ["search", "ERROR", "INFO", "WARN"].includes(action)
    )
      inspect((s) => [...s, "Logs"]);
    if (type === "alert" && action.startsWith("diff "))
      inspect((s) => [...s, "Deploys"]);
    emit("action", { action });
  }
  // Sets up each step when it starts (index changes). Intentional state updates; reviewed at merge.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (start.current) return;
    start.current = Date.now();
    lock.current = false;
    emit("started");
    if (first && scenario.duration === "week") {
      loadWeek();
      if (session.id === "s0") {
        Object.assign(handoff, { brief: "", feature: "", release: "" });
        saveWeek();
      }
    }
    if (type === "code_review") edit(candidate(handoff.feature, locale));
    if (type === "code_task" && incident)
      say(
        0,
        t("Please recheck Tuesday’s estimate. Interrupt this if checkout needs help."),
      );
    if (type === "alert") {
      inspect([]);
      alert.current = start.current;
      say(
        0,
        t("Checkout is failing! Compare the first errors with recent releases."),
      );
      tool("Metrics");
      notify(["Chat", "Logs", "Metrics", "Deploys"]);
    }
    if (type === "pm_message")
      say(1, t("What would you like to clarify before building this?"));
    if (type === "code_review")
      say(2, t("I left two comments on estimate.js. Please review both."));
    if (type === "ci_fix") {
      notify(["Tests"]);
      const source = candidate(handoff.feature, locale);
      edit(source);
      wait(true);
      run(source).then((r) => {
        const passes = r.passed.filter(Boolean).length;
        update((v) => ({ ...v, passes }));
        tests(r);
        step(passes === cases.length ? 3 : 1);
        emit("action", { action: "CI checks", passes });
        wait(false);
      });
      tool("Tests");
    }
    if (type === "canary_deploy") {
      watch(-1);
      step(3);
      tool("Metrics");
    }
    if (type === "code_task") {
      notify(["Tests"]);
      edit((incident && handoff.feature) || starter(locale));
      tool("Tests");
      tests(undefined);
    }
  }, [index]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    const timer = setInterval(() => {
      clock((t) => t + 1);
    }, 6000);
    return () => clearInterval(timer);
  }, [index]);
  // Reacts to the sim clock ticking (interruptions, auto-finish). Intentional; reviewed at merge.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (tick >= 2 && incident && type === "code_task" && !busy) {
      finish(t("Paused estimate testing for the checkout alert."));
      return;
    }
    if (tick === 1 && !first && !wrap && index === 1 && level > 1 && !incident)
      say(
        0,
        t("Quick interruption — support needs a progress update before we finish."),
      );
    if (
      stage === 4 &&
      sample >= 0 &&
      tick > sample &&
      !a.watched &&
      tab === "Metrics" &&
      (pane === "Tools" || window.innerWidth >= 1024) &&
      !document.hidden
    ) {
      update({ ...a, watched: true });
      track("watched metrics");
    }
  }, [tick]);
  /* eslint-enable react-hooks/set-state-in-effect */
  function finish(note: string, state = a) {
    if (lock.current) return;
    lock.current = true;
    const time =
      (Date.now() -
        (type === "incident_decision" ? alert.current : start.current)) /
      1000;
    if (type === "pm_message")
      handoff.brief = messages
        .filter(([id]) => id === 1)
        .slice(2)
        .map(([, msg]) => msg)
        .join(" ");
    if (type === "code_task" && !incident && state.passes === cases.length)
      handoff.feature = code;
    if (type === "ci_fix") handoff.release = code;
    if (scenario.duration === "week") saveWeek();
    track(note);
    if (e.skills.length) {
      const r = score(
        e,
        state,
        Math.floor(time),
        hint + (type === "incident_decision" ? alertHints.current : 0),
        note,
      );
      results.current.push(r);
      emit("completed", { ...r });
    } else emit("completed");
    if (wrap) {
      onComplete({
        scenarioId: scenario.id,
        sessionId: session.id,
        tasks: results.current,
      });
      return;
    }
    if (type === "alert") alertHints.current = hint;
    start.current = 0;
    advance(Math.max(offset + tick, events[index + 1].atMinute));
    setIndex(index + 1);
    clock(0);
    tell("");
    write("");
    hints(0);
    show("Code");
    edited.current = false;
  }
  async function send(q: string) {
    if (busy) return;
    say(3, q);
    track("asked teammate");
    wait(true);
    try {
      if (type === "pm_message") {
        const r = await pm(q, locale);
        say(1, r.reply);
        const facts = Array.from(new Set([...a.facts, ...r.ids]));
        update({ ...a, facts });
        emit("action", { facts });
      } else
        say(0, await mentor.ask(q, { scenarioId: scenario.id, eventId: e.id }));
    } catch {
      say(0, t("Try opening a hint."));
    } finally {
      wait(false);
    }
  }
  function select(t: string) {
    track("open " + t);
    notify((d) => d.filter((v) => v !== t));
    if (["Chat", "Code"].includes(t)) show(t);
    else {
      show("Tools");
      tool(t);
      if (t === "Metrics") inspect((s) => [...s, t]);
    }
  }
  async function check() {
    wait(true);
    select("Tests");
    track("run tests");
    const r = await run(code);
    tests(r);
    const passes = r.passed.filter(Boolean).length;
    update({ ...a, passes });
    emit("action", { passes });
    wait(false);
    if (type === "ci_fix") step(passes === cases.length ? 3 : 1);
  }
  const current = 540 + offset + tick, // 9:00 + minutes from session start
    minutes = String(current % 60).padStart(2, "0");
  const emergency = ["alert", "incident_decision"].includes(type);
  const tabs: Tool[] =
    level === 2 ? ["Tests"] : ["Tests", "Logs", "Metrics", "Deploys"];
  const tools = (
    <Card>
      <nav className="flex justify-around border-b px-1">
        {tabs.map((name) => {
          const Icon = {
            Metrics: Activity,
            Tests: FlaskConical,
            Logs: Terminal,
            Deploys: GitBranch,
          }[name]!;
          return (
            <button
              key={name}
              onClick={() => select(name)}
              className={
                "flex min-h-11 items-center gap-1 text-sm font-semibold py-3 border-b-2 " +
                (tab === name
                  ? "border-swe text-swe"
                  : "border-transparent text-muted")
              }
            >
              <Icon size={14} />
              {t(name)}
            </button>
          );
        })}
      </nav>
      <motion.div
        key={tab + String(emergency)}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="p-4"
      >
        {stage === 4 && tab === "Metrics" && (
          <Toast>
            {t(
              a.watched
                ? "Sample checked. Return to Code to promote."
                : "Canary at 10%. Waiting for a new sample…",
            )}
          </Toast>
        )}
        {tab === "Metrics" ? (
          <MetricsChart
            current={current}
            recovered={recovered}
            healthy={!emergency}
          />
        ) : tab === "Logs" ? (
          <LogViewer current={current} recovered={recovered} track={track} />
        ) : tab === "Deploys" ? (
          <DeployList current={current} track={track} />
        ) : (
          <TestRunner key={JSON.stringify(result)} result={result} />
        )}
      </motion.div>
    </Card>
  );
  const next = (label: Text, note: string, disabled = false) => (
    <Button disabled={busy || disabled} onClick={() => finish(note)}>
      {t(label)}
      <ArrowRight size={16} />
    </Button>
  );
  function work() {
    switch (type) {
      case "standup":
        return (
          <>
            <div className="bg-swe-soft rounded-[var(--radius)] px-5 py-4 space-y-3">
              <Badge>{t("09:30 AM · Standup")}</Badge>
              <h2 className="font-bold text-2xl">{scenario.title}</h2>
              <p>
                {t("You’re ChaiCart’s junior engineer. {brief}", {
                  brief: details.brief,
                })}
              </p>
              {level === 1 && (
                <video
                  aria-label={t("A day at ChaiCart")}
                  className="h-64 mx-auto rounded-[var(--radius)]"
                  controls
                  muted
                  playsInline
                  src="/day.mp4"
                />
              )}
            </div>
            <h3 className="font-semibold">{t("Today’s plan")}</h3>
            {events.slice(1, -1).map((x, i) => (
              <div className="flex gap-3 items-center" key={x.id}>
                <span className="bg-sunken rounded-full w-8 h-8 grid place-items-center font-semibold">
                  {i + 1}
                </span>
                {String(x.payload.name)}
              </div>
            ))}
            {next("Start shift", t("Joined standup."))}{" "}
          </>
        );
      case "spot_bug":
        return (
          <>
            {(tick >= 1 || line !== -1) && (
              <Toast>
                {t(
                  "Support just called. A ₹10 coupon made a ₹100 order cost ₹110.",
                )}
              </Toast>
            )}
            <div className="bg-slate-950 text-white rounded-[var(--radius)] overflow-auto">
              {order.split("\n").map((s, i) => (
                <div key={i}>
                  <motion.button
                    disabled={line === 10}
                    animate={line === i && i !== 10 ? { x: [0, -5, 5, 0] } : {}}
                    transition={{ duration: 0.15 }}
                    onClick={() => {
                      track("line " + (i + 1));
                      pick(i);
                      if (i !== 10) update({ ...a, wrong: a.wrong + 1 });
                      tell(
                        t(
                          i === 10
                            ? "Exactly. Subtract the discount to lower the total."
                            : i === 6
                              ? "Price times quantity is the subtotal."
                              : i === 7
                                ? "Delivery is a fee, so adding it is correct."
                                : i === 9
                                  ? "This checks for a coupon without changing the bill."
                                  : "This line does not change the bill amount.",
                        ),
                      );
                    }}
                    className={
                      "block text-left font-mono text-sm whitespace-pre min-w-full px-2 " +
                      (line === i
                        ? i === 10
                          ? "bg-[var(--success)]"
                          : "bg-red-900"
                        : "hover:bg-slate-800")
                    }
                  >
                    <span className="inline-block text-muted w-7">
                      {i + 1}
                    </span>
                    {s}
                  </motion.button>
                  {line === i && <Toast>{feedback}</Toast>}
                </div>
              ))}
            </div>
            {line === 10 &&
              next(
                "Continue",
                t("Found the discount bug after {n} incorrect selections.", {
                  n: a.wrong,
                }),
              )}
          </>
        );
      case "pm_message":
        return (
          <>
            <Toast>
              “
              {t(
                "Customers want to see estimated delivery time on the order page.",
              )}
              ”
            </Toast>
            <b>{t("{n} of 4 requirements found", { n: a.facts.length })}</b>
            <ProgressBar value={a.facts.length * 25} />
            <Button variant="outline" onClick={() => select("Chat")}>
              {t("Open chat")}
            </Button>{" "}
            {next(
              "Save brief",
              t("Clarified {n} delivery requirements.", { n: a.facts.length }),
              !a.facts.length,
            )}
          </>
        );
      case "code_task":
      case "ci_fix":
        return (
          <>
            {type === "ci_fix" && (
              <Pipeline
                stage={stage}
                error={
                  result?.error ||
                  (result?.passed[0]
                    ? "Check the failing examples in Tests."
                    : undefined)
                }
              />
            )}
            {type === "code_task" && handoff.brief && (
              <Toast>
                {t("Mira’s brief")} · {handoff.brief}
              </Toast>
            )}
            {type === "ci_fix" && handoff.feature && (
              <Toast>
                {t(
                  "Your estimate is below the new fallback. Check what happens when the result is zero.",
                )}
              </Toast>
            )}
            <b>estimate.js</b>
            <CodeEditor
              readOnly={busy}
              code={code}
              change={(v) => {
                if (!edited.current) {
                  track("edit");
                  edited.current = true;
                }
                if (type === "ci_fix") step(0);
                edit(v);
                tests(undefined);
                update({ ...a, passes: 0 });
              }}
            />
            <div className="sticky bottom-0 bg-raised py-1 z-10 flex gap-2 flex-wrap">
              <Button disabled={busy} onClick={check}>
                {t(busy ? "Running…" : "Run tests")}
              </Button>
              {a.passes === cases.length &&
                next("Continue", t("Passed all delivery estimate tests."))}
              {incident &&
                next(
                  "Pause for incident",
                  t("Paused estimate testing for the checkout alert."),
                )}
            </div>
            {result && (
              <p>
                {t("{n} of {total} passed.", {
                  n: a.passes,
                  total: cases.length,
                })}{" "}
                {result.error && trData(locale, result.error)}
              </p>
            )}
          </>
        );
      case "alert":
        return (
          <>
            <Toast>
              {t(
                "Open Metrics, filter the logs and expand a deploy to compare its changes.",
              )}
            </Toast>
            {(["Metrics", "Logs", "Deploys"] as const).map((name) => (
              <button
                key={name}
                className="flex items-center gap-3 w-full border rounded-[var(--radius)] p-3"
                onClick={() => select(name)}
              >
                <CheckCircle2
                  className={
                    seen.includes(name) ? "text-success" : "text-muted"
                  }
                />
                {t("Inspect {tab}", { tab: t(name) })}
                <ArrowRight className="ml-auto" size={16} />
              </button>
            ))}
            {next(
              "Identify the cause",
              t("Inspected incident evidence."),
              !["Metrics", "Logs", "Deploys"].every((name) => seen.includes(name)),
            )}
          </>
        );
      case "incident_decision":
        return (
          <>
            <label className="block">
              {t("Which deploy caused the spike?")}{" "}
              <select
                aria-label={t("Cause")}
                value={a.deploy}
                onChange={(ev) => {
                  track(ev.target.value);
                  update({ ...a, deploy: +ev.target.value });
                }}
              >
                <option value="0">{t("Choose")}</option>
                {[481, 482, 483].map((n) => (
                  <option key={n} value={n}>
                    #{n}
                  </option>
                ))}
              </select>
            </label>
            {(["Rollback", "Hotfix"] as const).map((s) => (
              <Button
                key={s}
                variant={a.fix === s ? undefined : "outline"}
                onClick={() => {
                  track(s);
                  update({ ...a, fix: s });
                }}
              >
                {t(s)}
              </Button>
            ))}
            <div>
              <Button
                disabled={!a.fix || !a.deploy}
                onClick={() => {
                  if (a.deploy !== 482) {
                    track("wrong deploy");
                    tell(
                      t("That change did not affect payment waits. Check the diffs again."),
                    );
                    return;
                  }
                  recover(current);
                  say(
                    0,
                    t("Payment wait restored to 5000 ms. Errors are below 5% again."),
                  );
                  finish(
                    t(
                      a.fix === "Rollback"
                        ? "Found #482 and applied a rollback."
                        : "Found #482 and applied a hotfix.",
                    ),
                  );
                }}
              >
                {t("Apply fix")}
              </Button>
            </div>
          </>
        );
      case "team_update":
        return (
          <>
            <Toast>
              {t("{fix} applied · #482 · Errors below 5%", {
                fix: trData(locale, a.fix),
              })}
            </Toast>
            <textarea
              aria-label={t("Team update")}
              className="w-full"
              rows={5}
              placeholder={t(
                "What broke?\nWhat did you do?\nWhat happens next?",
              )}
              value={text}
              onChange={(ev) => write(ev.target.value)}
            />
            <Button
              disabled={
                busy ||
                text
                  .trim()
                  .split("\n")
                  .filter((s) => s.trim()).length !== 3
              }
              onClick={async () => {
                wait(true);
                const g = await grade(text, a.fix, locale);
                say(3, text);
                wait(false);
                finish(g.note, { ...a, grade: g.score });
              }}
            >
              {t("Send three lines")}
            </Button>
          </>
        );
      case "code_review":
        return (
          <>
            <PullRequest
              code={code}
              resolve={(i, s) => {
                track("review " + i + " " + s);
                resolve([...review, i]);
              }}
            />
            {next(
              "Check CI",
              t("Responded to both review comments."),
              review.length < 2,
            )}
          </>
        );
      case "canary_deploy":
        return (
          <>
            <Pipeline stage={stage} />
            {handoff.release && (
              <details>
                <summary className="cursor-pointer py-3">
                  {t("Release candidate")} · estimate.js
                </summary>
                <pre className="overflow-auto text-sm">{handoff.release}</pre>
              </details>
            )}
            {stage === 3 ? (
              <Button
                onClick={() => {
                  track("canary");
                  watch(tick);
                  step(4);
                }}
              >
                {t("Deploy to 10%")}
              </Button>
            ) : stage === 4 ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    select("Metrics");
                    if (sample < 0) watch(tick);
                  }}
                >
                  {t(
                    a.watched
                      ? "Metrics checked"
                      : sample >= 0 && pane === "Tools"
                        ? "Watching for new data…"
                        : "Watch metrics",
                  )}
                </Button>
                <label className="block">
                  {t("Rollout · {n}%", { n: percent })}
                  <input
                    className="block w-full"
                    type="range"
                    min="10"
                    max="100"
                    step="10"
                    value={percent}
                    onChange={(ev) => {
                      track(ev.target.value);
                      slide(+ev.target.value);
                    }}
                  />
                </label>
                <Button
                  disabled={percent !== 100}
                  onClick={() => {
                    step(5);
                    watch(-1);
                    track("promote");
                  }}
                >
                  {t("Promote to 100%")}
                </Button>
              </>
            ) : (
              next(
                "Finish deployment",
                t(
                  a.watched
                    ? "Promoted to everyone after checking metrics."
                    : "Promoted to everyone without checking metrics.",
                ),
              )
            )}
          </>
        );
      default:
        return (
          <>
            {results.current.map((r) => (
              <Toast key={r.eventId}>{r.note}</Toast>
            ))}
            {friday && (
              <textarea
                aria-label={t("Friday retrospective")}
                className="w-full"
                placeholder={t("Retro · What would you do differently?")}
                value={text}
                onChange={(ev) => write(ev.target.value)}
              />
            )}
            {next(
              "Finish day",
              text || t("Signed off."),
              friday && !text.trim(),
            )}
          </>
        );
    }
  }
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto w-full max-w-6xl px-4 py-4 lg:px-8 space-y-5">
        {/* Same status row as the other modules: day · time, step, progress. */}
        <header>
          <div className="mb-2 flex items-baseline justify-between text-sm text-muted">
            <span className="inline-flex items-center gap-1">
              <Clock3 size={14} aria-hidden />
              {session.label} · {Math.floor(current / 60) % 12 || 12}:{minutes}{" "}
              {current >= 720 ? "PM" : "AM"}
            </span>
            <span>
              {t("Step {n} of {total}", { n: index + 1, total: events.length })}
            </span>
          </div>
          <ProgressBar value={((index + 1) * 100) / events.length} />
        </header>
        {emergency && (
          <motion.div
            role="alert"
            initial={{ y: -20 }}
            animate={{
              y: 0,
              opacity: prefersReducedMotion() ? 1 : [1, 0.65, 1, 0.65, 1],
            }}
            transition={{
              y: { duration: timing.medium },
              opacity: { duration: 1.3 },
            }}
            className="flex gap-3 p-4 bg-danger-soft text-danger border border-danger rounded-[var(--radius)] font-bold"
          >
            <TriangleAlert />
            {t("2:14 PM · Orders failing: error rate 32%")}
          </motion.div>
        )}
        {level > 1 && (
          <nav aria-label={t("Workspace")} className="lg:hidden flex gap-2 overflow-x-auto">
            {(["Chat", "Code", ...tabs.slice(0, 2)] as const).map((name) => {
              const on = pane === name || (pane === "Tools" && tab === name);
              return (
                <button
                  key={name}
                  aria-current={on ? "page" : undefined}
                  className={
                    "relative min-h-11 shrink-0 rounded-full border-2 border-swe px-4 font-semibold " +
                    (on ? "bg-swe text-on-accent" : "text-swe")
                  }
                  onClick={() => select(name)}
                >
                  {t(name)}
                  {dots.includes(name) && (
                    <span className="ml-1.5 inline-block size-2 rounded-full bg-danger align-middle">
                      <span className="sr-only"> {t("(new)")}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}
        <div
          className={
            level === 1
              ? "max-w-2xl mx-auto"
              : "grid gap-4 lg:grid-cols-[280px_minmax(0,1.2fr)_minmax(340px,1fr)]"
          }
        >
          {level > 1 && (
            <aside className={pane === "Chat" ? "" : "hidden lg:block"}>
              <Card>
                <ChatPanel
                  messages={messages}
                  busy={busy}
                  send={send}
                  suggest={type === "pm_message"}
                />
              </Card>
            </aside>
          )}
          <div
            className={pane === "Code" ? "min-w-0" : "hidden lg:block min-w-0"}
          >
            <Card>
              <div className="flex justify-between p-4 items-center border-b">
                <b>{t("Task brief")}</b>
                <Badge>
                  {t(first ? "Standup" : wrap ? "Wrap-up" : "In progress")}
                </Badge>
              </div>
              <div className="p-5 space-y-4">
                {!first && (
                  <>
                    <h2 className="text-xl font-bold">{p.name}</h2>
                    <div className="rounded-[var(--radius)] bg-swe-soft p-3">
                      <b className="text-xs text-swe">{t("30-second brief")}</b>
                      <p>{p.brief}</p>
                    </div>
                  </>
                )}
                {!first && !wrap && (
                  <>
                    <Button
                      variant="outline"
                      disabled={hint === 3}
                      onClick={() => {
                        emit("hint_used", { number: hint + 1 });
                        hints(hint + 1);
                      }}
                    >
                      <Lightbulb size={16} />
                      {t("Hint {n}/3", { n: hint })}
                    </Button>
                    {hint > 0 && <Toast>{e.mentorHints?.[hint - 1]}</Toast>}
                  </>
                )}
                {work()}
                {type !== "spot_bug" && feedback && <Toast>{feedback}</Toast>}
              </div>
            </Card>
          </div>
          {level > 1 && (
            <aside
              className={
                pane === "Tools" ? "min-w-0" : "hidden lg:block min-w-0"
              }
            >
              {tools}
            </aside>
          )}
        </div>
      </main>
    </MotionConfig>
  );
}
