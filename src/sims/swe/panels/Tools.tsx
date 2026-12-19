import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { motion } from "motion/react";
import { useState } from "react";
import deploys from "../data/deploys.json";
import logs from "../data/logs.json";
import data from "../data/metrics.json";
import { timing, prefersReducedMotion } from "../ui";
import { useTr } from "../i18n";
function timestamp(t: number) {
  return [Math.floor(t / 60) % 24, t % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function MetricsChart({
  recovered,
  current,
  healthy = false,
}: {
  recovered: number | null;
  current: number;
  healthy?: boolean;
}) {
  const { t: tx } = useTr();
  const [draw, setDraw] = useState(true);
  const rows = Array.from({ length: 61 }, (_, i) => {
    const t = current - 60 + i;
    const sample = data[Math.min(t - 794, data.length - 1)];
    const rate =
      sample && (!healthy || (recovered !== null && t < recovered))
        ? sample.rate
        : [1.3, 1.4, 1.1, 1.9, 1.2, 1.1, 1.6, 1.5, 2.1, 1.5, 1.7][t % 11];
    return { time: timestamp(t), rate };
  });
  const markers = deploys.filter((d) => rows.some((r) => r.time === d.time));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <b>{tx("Order error rate")}</b>
        <span className="text-xs text-muted">{tx("Last 60 min")}</span>
      </div>
      <strong
        className={
          "text-4xl " + (healthy ? "text-success" : "text-danger")
        }
      >
        {rows.at(-1)?.rate}%
      </strong>
      <div className="h-56">
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={1}
          initialDimension={{ width: 320, height: 224 }}
        >
          <LineChart data={rows} margin={{ right: 22, top: 18 }}>
            <XAxis
              dataKey="time"
              fontSize={11}
              minTickGap={22}
              tickLine={false}
            />
            <YAxis
              width={34}
              domain={[0, rows.some((r) => r.rate > 8) ? 40 : 8]}
              unit="%"
              fontSize={11}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip />
            <ReferenceLine y={5} stroke="var(--warning)" strokeDasharray="5 4" />
            {markers.length > 0 &&
              markers.map((d) => (
                <ReferenceLine
                  key={d.id}
                  x={d.time}
                  stroke="var(--text-muted)"
                  strokeDasharray="3 3"
                />
              ))}
            <Line
              name={tx("Errors")}
              unit="%"
              type="monotone"
              dataKey="rate"
              stroke={healthy ? "var(--success)" : "var(--danger)"}
              strokeWidth={3}
              dot={false}
              animationDuration={600}
              onAnimationEnd={() => setDraw(false)}
              isAnimationActive={draw && !prefersReducedMotion()}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="text-xs text-muted flex gap-4">
        <span className="inline-flex items-center gap-1">
            <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: healthy ? "var(--success)" : "var(--danger)" }} />
            {tx("Errors")}
          </span>
        <span className="inline-flex items-center gap-1">
            <span aria-hidden className="inline-block w-4 border-t-2 border-dashed border-warning" />
            {tx("5% limit")}
          </span>
        {markers.length > 0 && <span>┆ {tx("Deploy")}</span>}
      </div>
    </div>
  );
}
export function LogViewer({
  current,
  recovered,
  track,
}: {
  current: number;
  recovered: number | null;
  track: (s: string) => void;
}) {
  const { t: tx } = useTr();
  const entries = logs.filter(
    ([time]) =>
      time <= timestamp(current) &&
      (recovered === null || time < timestamp(recovered)),
  );
  if (recovered !== null)
    entries.push([
      timestamp(recovered),
      "INFO",
      "Payment wait restored to 5000ms. Checkout recovered.",
    ]);
  const [q, set] = useState(""),
    [level, filter] = useState("All");
  return (
    <>
      <div className="flex gap-2 mb-4">
        <input
          placeholder={tx("Search logs")}
          aria-label={tx("Search logs")}
          value={q}
          onChange={(e) => {
            set(e.target.value);
            if (e.target.value.trim()) track("search");
          }}
        />
        <select
          aria-label={tx("Log level")}
          value={level}
          onChange={(e) => {
            filter(e.target.value);
            track(e.target.value);
          }}
        >
          {["All", "ERROR", "WARN", "INFO"].map((l) => (
            <option key={l} value={l}>
              {l === "All" ? tx("All") : l}
            </option>
          ))}
        </select>
      </div>
      <div className="bg-slate-950 text-slate-100 rounded-[var(--radius)] p-3 font-mono text-sm">
        {!entries.length
          ? tx("No recent logs.")
          : entries.map(
              ([t, l, m], i) =>
                (level === "All" || l === level) &&
                m.toLowerCase().includes(q.toLowerCase()) && (
                  <p key={i} className="py-2">
                    {i + 1} {t}{" "}
                    <b
                      className={
                        l === "ERROR"
                          ? "text-red-300"
                          : l === "WARN"
                            ? "text-yellow-300"
                            : "text-blue-300"
                      }
                    >
                      {l}
                    </b>{" "}
                    {m}
                  </p>
                ),
            )}
      </div>
    </>
  );
}
export function DeployList({
  current,
  track,
}: {
  current: number;
  track: (s: string) => void;
}) {
  const { t: tx, d: dx } = useTr();
  const visible = deploys.filter((d) => d.time <= timestamp(current));
  const [open, set] = useState(0);
  return (
    <>
      {!visible.length
        ? tx("No recent deploys.")
        : visible.map((d) => (
            <div key={d.id} className="border-b py-3">
              <button
                aria-expanded={open === d.id}
                className="text-left w-full"
                onClick={() => {
                  set(open === d.id ? 0 : d.id);
                  track("diff " + d.id);
                }}
              >
                <b>
                  #{d.id} · {dx(d.author)}
                </b>{" "}
                <span className="float-right">{d.time}</span>
                <br />
                {d.file} ⌄
              </button>
              <motion.pre
                className="overflow-auto bg-sunken text-xs"
                animate={{ height: open === d.id ? "auto" : 0 }}
                initial={false}
                transition={{ duration: timing.short }}
              >
                {d.diff}
              </motion.pre>
            </div>
          ))}
    </>
  );
}
