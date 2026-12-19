import dynamic from "next/dynamic";
import { motion } from "motion/react";
import { useState } from "react";
import { Button, Celebrate } from "../ui";
import { timing } from "../ui";
import { cases } from "../data/code";
import type { Run } from "../runner/worker";
import { useTr } from "../i18n";
const Editor = dynamic(
  async () => {
    const m = await import("@monaco-editor/react");
    m.loader.config({ paths: { vs: window.location.origin + "/monaco/vs" } });
    return m.default;
  },
  {
    ssr: false,
    loading: () => <div className="animate-pulse h-60 bg-sunken" />,
  },
);
export function CodeEditor({
  readOnly,
  code,
  change,
}: {
  readOnly: boolean;
  code: string;
  change: (v: string) => void;
}) {
  return (
    <Editor
      theme="vs-dark"
      language="javascript"
      height="260px"
      value={code}
      onChange={(v) => change(v || "")}
      options={{
        readOnly,
        fontSize: 14,
        minimap: { enabled: false },
        lineNumbersMinChars: 2,
        wordWrap: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 16 },
      }}
    />
  );
}
export function TestRunner({ result }: { result?: Run }) {
  const { t, d } = useTr();
  return (
    <div aria-live="polite">
      {result?.error && d(result.error)}
      {cases.map(({ n, value }, i) => (
        <motion.div
          className="py-4 border-b"
          key={i}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: i * 0.08 }}
        >
          <b
            className={result?.passed[i] ? "text-success" : "text-danger"}
          >
            {t(!result ? "Pending" : result.passed[i] ? "✓ Passed" : "✕ Failed")}
          </b>
          <p>
            {t(
              n === 0
                ? "An empty cart shows a {m}-minute estimate."
                : n === 1
                  ? "An order with 1 item shows a {m}-minute estimate."
                  : "An order with {n} items shows a {m}-minute estimate.",
              { n, m: value },
            )}
          </p>
        </motion.div>
      ))}
      {result?.passed.length === cases.length &&
        result.passed.every(Boolean) && <Celebrate />}
    </div>
  );
}
export function Pipeline({ stage, error }: { stage: number; error?: string }) {
  const { t, d } = useTr();
  return (
    <>
      <div className="flex text-xs gap-1">
        {(["Build", "Test", "Review", "Deploy 10%", "Deploy 100%"] as const).map(
          (s, i) => (
            <div key={s} className="flex-1">
              <motion.div
                className="rounded h-2 mb-2"
                initial={{ width: 0 }}
                animate={{
                  width: "100%",
                  backgroundColor:
                    i < stage
                      ? "var(--success)"
                      : stage === 1 && i === 1
                        ? "var(--danger)"
                        : "var(--border)",
                }}
                transition={{ duration: timing.medium }}
              />
              {t(s)}
            </div>
          ),
        )}
      </div>
      {stage === 1 && (
        <p className="text-danger">
          {t("Test failed")} ·{" "}
          {error ? d(error) : t("Empty cart returned 25 instead of 0.")}
        </p>
      )}
    </>
  );
}
export function PullRequest({
  code,
  resolve,
}: {
  code: string;
  resolve: (i: number, s: string) => void;
}) {
  const { t } = useTr();
  const [answers, set] = useState(["", ""]);
  return (
    <>
      {code.split("\n").map((line, i) => (
        <div key={i}>
          <code className="block bg-success-soft py-1 whitespace-pre-wrap break-all">
            {i + 1} + {line}
          </code>
          {[0, code.includes("return calculate(items)") ? 2 : 3].includes(
            i,
          ) && (
            <div className="p-3 border rounded-[var(--radius)] space-y-2">
              <b>{t("Isha")} · {t("Reviewer")}</b>
              <p>
                {t(
                  i
                    ? "An empty cart would show 25 minutes. Can you handle zero?"
                    : "Could we rename items to itemCount?",
                )}
              </p>
              {answers[i] ? (
                answers[i]
              ) : (
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const s =
                      String(
                        new FormData(e.currentTarget).get("reply"),
                      ).trim() || t("Resolved");
                    const a = [...answers];
                    a[i] = s;
                    set(a);
                    resolve(i, s);
                  }}
                >
                  <input
                    className="w-36"
                    name="reply"
                    placeholder={t("Reply (optional)")}
                  />
                  <Button variant="outline">{t("Reply / resolve")}</Button>
                </form>
              )}
            </div>
          )}
        </div>
      ))}
    </>
  );
}
