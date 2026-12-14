"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatTime } from "@/lib/albie/format";
import { resetWorld } from "@/lib/albie/client-store";

export type Tab = { key: string; label: string; badge?: number };

export function AppFrame({
  base,
  context,
  tabs,
  current,
  agent,
  children,
  home,
}: {
  base: string;
  context: string;
  tabs: Tab[];
  current: string;
  agent: React.ReactNode;
  children: React.ReactNode;
  home: boolean;
}) {
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-30 border-b al-hair bg-[rgba(232,231,229,0.88)] backdrop-blur-md">
        <div className="mx-auto flex max-w-[1320px] items-center gap-3 px-4 py-3 md:gap-6 md:px-6">
          <Link href="/albie" className="al-display text-[22px]">
            Albie
          </Link>
          <span className="hidden text-sm al-muted lg:inline">{context}</span>
          <nav className="-mx-1 flex flex-1 items-center gap-1 overflow-x-auto px-1" aria-label="Workspace">
            {tabs.map((tab) => (
              <Link
                key={tab.key}
                href={tab.key === "home" ? base : `${base}/${tab.key}`}
                aria-current={current === tab.key ? "page" : undefined}
                className="al-tab"
              >
                {tab.label}
                {tab.badge ? <span className="ml-1.5 rounded-full bg-[var(--al-ink)] px-1.5 py-0.5 text-[11px] text-white">{tab.badge}</span> : null}
              </Link>
            ))}
          </nav>
          <ResetButton />
        </div>
      </header>
      <div
        className={`mx-auto grid max-w-[1320px] grid-cols-1 gap-5 px-4 py-6 md:px-6 ${
          home ? "lg:grid-cols-[minmax(380px,0.85fr)_minmax(0,1fr)]" : "lg:grid-cols-[minmax(0,1fr)_380px]"
        }`}
      >
        <aside className={home ? "lg:order-1" : "order-2"}>
          <div className="lg:sticky lg:top-[76px]">{agent}</div>
        </aside>
        <main className={home ? "lg:order-2" : "order-1"}>{children}</main>
      </div>
      <footer className="mx-auto max-w-[1320px] px-4 pb-10 text-xs al-faint md:px-6">
        Demo. It runs in your browser and nothing reaches a real person. WhatsApp, Google and payments aren’t connected.
      </footer>
    </div>
  );
}

function ResetButton() {
  const [sure, setSure] = useState(false);
  if (!sure) {
    return (
      <button type="button" className="al-btn al-btn-light al-btn-small" onClick={() => setSure(true)}>
        Reset
      </button>
    );
  }
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className="hidden al-muted sm:inline">Start the demo again?</span>
      <button
        type="button"
        className="al-btn al-btn-dark al-btn-small"
        onClick={() => {
          resetWorld();
          setSure(false);
        }}
      >
        Reset
      </button>
      <button type="button" className="al-link text-sm" onClick={() => setSure(false)}>
        Keep
      </button>
    </span>
  );
}

export type ChatLine = { id: string; mine: boolean; body: string; at: string; note?: string };

/** The owner's conversation with Albie. Albie sits beside the work. */
export function AgentPanel({
  lines,
  onSend,
  status,
  suggestions,
  quickReplies,
  placeholder = "Message Albie",
  tall = true,
}: {
  lines: ChatLine[];
  onSend: (text: string) => void;
  status: string;
  suggestions: string[];
  quickReplies?: string[];
  placeholder?: string;
  tall?: boolean;
}) {
  return (
    <section className={`al-card flex flex-col p-5 ${tall ? "h-[min(78dvh,760px)]" : "h-[min(70dvh,640px)]"}`} aria-label="Albie">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Avatar />
          <div>
            <h2 className="al-display text-[22px] leading-none">Albie</h2>
            <p className="mt-1 text-xs al-muted">{status}</p>
          </div>
        </div>
      </div>
      <Thread lines={lines} onSend={onSend} suggestions={suggestions} quickReplies={quickReplies} placeholder={placeholder} meLabel="You" otherLabel="Albie" />
    </section>
  );
}

export function Avatar({ size = 40 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-[var(--al-tint-blue)]"
      style={{ width: size, height: size }}
    >
      <span className="al-arch absolute bottom-0 left-[14%] h-[62%] w-[30%] bg-[var(--al-blue)]" />
      <span className="al-arch absolute bottom-0 left-[38%] h-[78%] w-[26%] bg-[var(--al-yellow)]" />
      <span className="al-arch absolute bottom-0 right-[12%] h-[52%] w-[26%] bg-[var(--al-green)]" />
    </span>
  );
}

/** A chat thread with an input. Albie "types" for a moment before replying. */
export function Thread({
  lines,
  onSend,
  suggestions = [],
  quickReplies = [],
  placeholder,
  meLabel,
  otherLabel,
  disabled,
  disabledNote,
}: {
  lines: ChatLine[];
  onSend: (text: string) => void;
  suggestions?: string[];
  quickReplies?: string[];
  placeholder: string;
  meLabel: string;
  otherLabel: string;
  disabled?: boolean;
  disabledNote?: string;
}) {
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [lines.length, waiting]);

  function send(value: string) {
    const clean = value.trim();
    if (!clean || waiting) return;
    setText("");
    setWaiting(clean);
    window.setTimeout(() => {
      onSend(clean);
      setWaiting(null);
    }, 420);
  }

  return (
    <>
      <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1" aria-live="polite">
        {lines.length === 0 && !waiting ? <p className="al-muted">Nothing here yet.</p> : null}
        {lines.map((line) => (
          <Bubble key={line.id} line={line} meLabel={meLabel} otherLabel={otherLabel} />
        ))}
        {waiting ? (
          <>
            <Bubble line={{ id: "w", mine: true, body: waiting, at: new Date().toISOString() }} meLabel={meLabel} otherLabel={otherLabel} />
            <div className="al-bubble-agent inline-flex px-4 py-3" aria-label={`${otherLabel} is typing`}>
              <span className="al-typing">
                <span />
                <span />
                <span />
              </span>
            </div>
          </>
        ) : null}
        <div ref={end} />
      </div>
      {quickReplies.length && !waiting ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {quickReplies.map((reply, index) => (
            <button key={reply} type="button" className={`al-btn al-btn-small ${index === 0 ? "al-btn-dark" : "al-btn-light"}`} onClick={() => send(reply)}>
              {reply}
            </button>
          ))}
        </div>
      ) : null}
      {!quickReplies.length && suggestions.length && !text && !waiting ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {suggestions.map((suggestion) => (
            <button key={suggestion} type="button" className="al-chip shrink-0 bg-[var(--al-surface)] text-[13px] hover:bg-[var(--al-tint-cream)]" onClick={() => send(suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
      {disabled ? (
        <p className="mt-3 text-sm al-muted">{disabledNote}</p>
      ) : (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            send(text);
          }}
        >
          <label className="sr-only" htmlFor={`msg-${placeholder}`}>
            {placeholder}
          </label>
          <input id={`msg-${placeholder}`} value={text} onChange={(event) => setText(event.target.value)} placeholder={placeholder} className="al-field" autoComplete="off" />
          <button className="al-btn al-btn-dark" type="submit" disabled={!text.trim() || Boolean(waiting)}>
            Send
          </button>
        </form>
      )}
    </>
  );
}

function Bubble({ line, meLabel, otherLabel }: { line: ChatLine; meLabel: string; otherLabel: string }) {
  return (
    <article className={`al-rise flex flex-col ${line.mine ? "items-end" : "items-start"}`}>
      <p className="mb-1 px-1 text-[11px] al-faint">
        {line.mine ? meLabel : otherLabel} · {formatTime(line.at)}
      </p>
      <p className={`max-w-[88%] whitespace-pre-wrap px-4 py-2.5 text-[15px] leading-relaxed ${line.mine ? "al-bubble-me" : "al-bubble-agent"}`}>{line.body}</p>
      {line.note ? <p className="mt-1 max-w-[88%] px-1 text-[11px] al-faint">{line.note}</p> : null}
    </article>
  );
}

export function Stat({ label, value, detail, tint }: { label: string; value: string | number; detail?: string; tint?: string }) {
  return (
    <div className="rounded-[24px] p-5" style={{ background: tint ?? "var(--al-surface)" }}>
      <p className="text-sm al-muted">{label}</p>
      <p className="al-display mt-2 text-[34px]">{value}</p>
      {detail ? <p className="text-sm al-muted">{detail}</p> : null}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center">
      <span className="al-typing" aria-label="Loading">
        <span />
        <span />
        <span />
      </span>
    </div>
  );
}

export function SectionTitle({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="al-display text-[34px] md:text-[40px]">{title}</h1>
        {detail ? <p className="mt-2 max-w-[620px] al-muted">{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function greeting(now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(now));
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}
