import { motion } from "motion/react";
import { Send } from "lucide-react";
import { useState } from "react";
import { timing } from "../ui";
import { useTr, type Text } from "../i18n";
export type Message = [number, string];
export const prompts: Text[] = [
  "What is the base time?",
  "How much per item?",
  "What if the cart is empty?",
  "What format should I return?",
];
export function ChatPanel({
  messages,
  busy,
  send,
  suggest,
}: {
  messages: Message[];
  busy: boolean;
  send: (q: string) => void;
  suggest: boolean;
}) {
  const { t } = useTr();
  const [q, set] = useState("");
  return (
    <div className="flex flex-col h-full">
      <h2 className="border-b p-4 font-bold text-base">
        <span className="text-muted mr-2">#</span> {t("engineering")}{" "}
        <span className="text-success float-right text-xs mt-1">
          ● {t("Online")}
        </span>
      </h2>
      <div
        className="p-4 space-y-5 overflow-auto max-h-[440px]"
        aria-live="polite"
      >
        {messages.map(([id, s], i) => (
          <motion.div
            ref={(el) => {
              if (el && i === messages.length - 1)
                el.parentElement!.scrollTop = el.parentElement!.scrollHeight;
            }}
            key={i}
            initial={{ y: 8, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: timing.short }}
            className="flex gap-2"
          >
            <span className="rounded-full bg-warning-soft text-xl h-9 w-9 shrink-0 grid place-items-center">
              <svg
                viewBox="0 0 40 40"
                aria-hidden="true"
                className="rounded-full"
              >
                <circle
                  cx="20"
                  cy="20"
                  r="20"
                  fill={["#d9eaff", "#fce3d3", "#dceedd", "#ebe5ff"][id]}
                />
                <path
                  d="M4 42Q20 15 36 42"
                  fill={["#325593", "#d54028", "#047857", "#5843dc"][id]}
                />
                <rect
                  x="8"
                  y="4"
                  width="24"
                  height={id === 1 || id === 2 ? 27 : 18}
                  rx="10"
                  fill="#352638"
                />
                <ellipse
                  cx="20"
                  cy="19"
                  rx="10"
                  ry="11"
                  fill={["#cd8458", "#ffcc94", "#ae623b", "#f6aa6f"][id]}
                />
                <path
                  d={
                    id % 2
                      ? "M9 17Q10 1 28 8L31 16L21 10Z"
                      : "M9 16Q11 0 28 8L31 15L15 11Z"
                  }
                  fill="#352638"
                />
                <g stroke="#322137" strokeLinecap="round" fill="none">
                  <path d="M16 18v1m8-1v1M17 24q3 3 6 0" />
                  {id === 0 && (
                    <path d="M12 17h7v4h-7zM21 17h7v4h-7zM19 18h2" />
                  )}
                </g>
              </svg>
            </span>
            <div className="break-words min-w-0">
              <b>{t((["Arjun", "Mira", "Isha", "You"] as const)[id])}</b>{" "}
              <small className="text-muted">
                {t(
                  (
                    [
                      "Senior engineer",
                      "Product manager",
                      "Reviewer",
                      "Junior engineer",
                    ] as const
                  )[id],
                )}
              </small>
              <p className="text-muted whitespace-pre-line mt-1">{s}</p>
            </div>
          </motion.div>
        ))}
        {busy && <span className="animate-pulse">{t("Typing •••")}</span>}
      </div>
      <div className="mt-auto p-3">
        {suggest &&
          prompts.map((p) => (
            <button
              key={p}
              disabled={busy}
              className="text-left px-2 text-swe hover:underline"
              onClick={() => send(t(p))}
            >
              {t(p)}
            </button>
          ))}
        <form
          className="flex border rounded-[var(--radius)] px-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) {
              send(q);
              set("");
            }
          }}
        >
          <input
            className="border-none flex-1"
            aria-label={t("Message")}
            placeholder={t(suggest ? "Ask Mira…" : "Ask Arjun…")}
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button
            aria-label={t("Send")}
            disabled={busy}
            className="text-swe w-11"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
