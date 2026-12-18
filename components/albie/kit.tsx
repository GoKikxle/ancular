"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { resetWorld } from "@/lib/albie/client-store";
import { formatTime } from "@/lib/albie/format";

export type Tab = { key: string; label: string; badge?: number };

/**
 * One frame for both demos. The toggle at the top switches between the two
 * sides of the same conversation: the person who hired Albie, and the person
 * messaging them.
 */
export function AppFrame({
  base,
  title,
  view,
  hostLabel,
  guestLabel,
  guestPath,
  tabs,
  current,
  agent,
  layout,
  strip,
  children,
}: {
  strip?: React.ReactNode;
  base: string;
  title: string;
  view: "host" | "guest";
  hostLabel: string;
  guestLabel: string;
  guestPath: string;
  tabs: Tab[];
  current: string;
  agent?: React.ReactNode;
  layout: "home" | "page" | "guest" | "desk";
  children: React.ReactNode;
}) {
  const [drawer, setDrawer] = useState(false);
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-30 bg-[rgba(232,231,229,0.9)] backdrop-blur-md">
        <div className="mx-auto grid max-w-[1240px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-3 md:px-6">
          <div className="flex min-w-0 items-baseline gap-3">
            <Link href="/albie" className="al-display text-[22px]">
              Albie
            </Link>
            <span className="hidden truncate text-sm al-muted md:inline">{title}</span>
          </div>
          <nav aria-label="Whose side" className="flex rounded-full bg-[rgba(46,41,38,0.06)] p-1">
            <Link href={base} aria-current={view === "host" ? "page" : undefined} className="al-seg">
              {hostLabel}
            </Link>
            <Link href={`${base}/${guestPath}`} aria-current={view === "guest" ? "page" : undefined} className="al-seg">
              {guestLabel}
            </Link>
          </nav>
          <div className="flex justify-end">
            <ResetButton />
          </div>
        </div>
        {strip ? <div className="mx-auto max-w-[1240px] px-4 pb-2 md:px-6">{strip}</div> : null}
        {view === "host" ? (
          <div className="mx-auto max-w-[1240px] px-4 md:px-6">
            <nav aria-label="Workspace" className="-mx-1 flex gap-1 overflow-x-auto border-b al-hair px-1 pb-2">
              {tabs.map((tab) => (
                <Link key={tab.key} href={tab.key === "home" ? base : `${base}/${tab.key}`} aria-current={current === tab.key ? "page" : undefined} className="al-tab">
                  {tab.label}
                  {tab.badge ? <span className="ml-1.5 inline-block min-w-[18px] rounded-full bg-[var(--al-ink)] px-1.5 text-center text-[11px] leading-[18px] text-white">{tab.badge}</span> : null}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      {layout === "desk" ? (
        <main className="mx-auto max-w-[860px] px-4 pb-10 pt-10 md:px-6 md:pt-14">{children}</main>
      ) : layout === "home" ? (
        <div className="mx-auto grid max-w-[1240px] grid-cols-1 gap-5 px-4 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_340px]">{children}</div>
      ) : (
        <main className="mx-auto max-w-[1240px] px-4 py-6 md:px-6">{children}</main>
      )}

      {layout === "page" && agent ? (
        <>
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="al-btn al-btn-dark fixed bottom-5 right-5 z-40 h-12 gap-2.5 pl-2 pr-5 shadow-[var(--al-shadow)]"
            aria-expanded={drawer}
          >
            <Avatar size={34} />
            Message Albie
          </button>
          {drawer ? (
            <div className="fixed inset-0 z-50" role="dialog" aria-label="Albie">
              <button type="button" aria-label="Close" className="absolute inset-0 bg-[rgba(46,41,38,0.18)]" onClick={() => setDrawer(false)} />
              <div className="al-rise absolute bottom-3 right-3 top-3 w-[420px] max-w-[calc(100vw-1.5rem)]">
                {agent}
                <button type="button" onClick={() => setDrawer(false)} className="al-btn al-btn-light al-btn-small absolute right-4 top-4">
                  Close
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}

      <footer className="mx-auto max-w-[1240px] px-4 pb-24 pt-4 text-xs al-faint md:px-6">
        A demo in your browser. Nobody real is contacted. WhatsApp, Google and payments aren’t connected.
      </footer>
    </div>
  );
}

function ResetButton() {
  const [sure, setSure] = useState(false);
  if (!sure) {
    return (
      <button type="button" className="al-link text-sm al-muted" onClick={() => setSure(true)}>
        Reset demo
      </button>
    );
  }
  return (
    <span className="flex items-center gap-3 text-sm">
      <button
        type="button"
        className="al-btn al-btn-dark al-btn-small"
        onClick={() => {
          resetWorld();
          setSure(false);
        }}
      >
        Start again
      </button>
      <button type="button" className="al-link" onClick={() => setSure(false)}>
        Cancel
      </button>
    </span>
  );
}

export type ChatLine = { id: string; mine: boolean; body: string; at: string; note?: string };

/** The host's conversation with Albie. */
export function AgentPanel({
  lines,
  onSend,
  status,
  suggestions,
  quickReplies,
  intro,
}: {
  lines: ChatLine[];
  onSend: (text: string) => void;
  status: string;
  suggestions: string[];
  quickReplies?: string[];
  intro?: string;
}) {
  return (
    <section className="al-card flex h-full min-h-[520px] flex-col p-5" aria-label="Albie">
      <div className="flex items-center gap-3">
        <Avatar />
        <div>
          <h2 className="font-medium leading-none">Albie</h2>
          <p className="mt-1 text-xs al-muted">{status}</p>
        </div>
      </div>
      {intro ? (
        <div className="mt-4 rounded-[18px] bg-[var(--al-tint-cream)] px-4 py-3">
          <p className="text-xs al-muted">Today</p>
          <p className="mt-0.5 text-[15px] leading-relaxed">{intro}</p>
        </div>
      ) : null}
      <Thread
        lines={lines}
        onSend={onSend}
        suggestions={suggestions}
        quickReplies={quickReplies}
        placeholder="Message Albie"
        meLabel="You"
        otherLabel="Albie"
      />
    </section>
  );
}

export function Avatar({ size = 40 }: { size?: number }) {
  return (
    <span aria-hidden className="relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full bg-[var(--al-tint-blue)]" style={{ width: size, height: size }}>
      <span className="al-arch absolute bottom-0 left-[14%] h-[62%] w-[30%] bg-[var(--al-blue)]" />
      <span className="al-arch absolute bottom-0 left-[38%] h-[78%] w-[26%] bg-[var(--al-yellow)]" />
      <span className="al-arch absolute bottom-0 right-[12%] h-[52%] w-[26%] bg-[var(--al-green)]" />
    </span>
  );
}

/** A chat thread with an input. Albie takes a moment before replying. */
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
  compact,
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
  compact?: boolean;
}) {
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [lines.length, waiting]);

  function send(value: string) {
    const clean = value.trim();
    if (!clean || waiting) return;
    setText("");
    setWaiting(clean);
    window.setTimeout(() => {
      onSend(clean);
      setWaiting(null);
    }, 450);
  }

  const showSuggestions = !quickReplies.length && suggestions.length > 0 && !text && !waiting;

  return (
    <>
      <div ref={scroller} className={`flex-1 space-y-3 overflow-y-auto ${compact ? "px-3 py-4" : "mt-4 pr-1"}`} aria-live="polite">
        {lines.length === 0 && !waiting ? <p className="pt-6 text-center text-sm al-muted">Say hello to start.</p> : null}
        {lines.map((line) => (
          <Bubble key={line.id} line={line} meLabel={meLabel} otherLabel={otherLabel} compact={compact} />
        ))}
        {waiting ? (
          <>
            <Bubble line={{ id: "w", mine: true, body: waiting, at: new Date().toISOString() }} meLabel={meLabel} otherLabel={otherLabel} compact={compact} />
            <div className="al-bubble-agent inline-flex px-4 py-3" aria-label={`${otherLabel} is typing`}>
              <span className="al-typing">
                <span />
                <span />
                <span />
              </span>
            </div>
          </>
        ) : null}
      </div>
      <div className={compact ? "px-3 pb-3" : ""}>
        {quickReplies.length && !waiting ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {quickReplies.map((reply, index) => (
              <button key={reply} type="button" className={`al-btn al-btn-small ${index === 0 ? "al-btn-dark" : "al-btn-light"}`} onClick={() => send(reply)}>
                {reply}
              </button>
            ))}
          </div>
        ) : null}
        {showSuggestions ? (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1" aria-label="Try saying">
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
      </div>
    </>
  );
}

function Bubble({ line, meLabel, otherLabel, compact }: { line: ChatLine; meLabel: string; otherLabel: string; compact?: boolean }) {
  return (
    <article className={`al-rise flex flex-col ${line.mine ? "items-end" : "items-start"}`}>
      {compact ? null : (
        <p className="mb-1 px-1 text-[11px] al-faint">
          {line.mine ? meLabel : otherLabel} · {formatTime(line.at)}
        </p>
      )}
      <p className={`max-w-[86%] whitespace-pre-wrap px-4 py-2.5 leading-relaxed ${compact ? "text-[14px]" : "text-[15px]"} ${line.mine ? "al-bubble-me" : "al-bubble-agent"}`}>
        {line.body}
      </p>
      {line.note ? <p className="mt-1 max-w-[86%] px-1 text-[11px] al-faint">{line.note}</p> : null}
    </article>
  );
}

/** What the guest sees: a phone, a chat, nothing else. */
export function Phone({ name, subtitle, children }: { name: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[380px] rounded-[48px] bg-[var(--al-ink)] p-[10px] shadow-[0_40px_80px_rgba(46,41,38,0.22)]">
      <div className="flex h-[min(720px,calc(100dvh-180px))] min-h-[560px] flex-col overflow-hidden rounded-[38px] bg-[var(--al-paper)]">
        <div className="flex items-center gap-3 border-b al-hair bg-white px-4 pb-3 pt-6">
          <Avatar size={36} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium leading-tight">{name}</p>
            <p className="truncate text-xs al-muted">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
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

export function PageTitle({ title, detail, action }: { title: string; detail?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="al-display text-[32px] md:text-[40px]">{title}</h1>
        {detail ? <p className="mt-1.5 max-w-[620px] al-muted">{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** A thing that needs the host, with the decision right there. */
export function Decision({
  who,
  what,
  actions,
}: {
  who: string;
  what: string;
  actions: { label: string; onClick?: () => void; href?: string; primary?: boolean }[];
}) {
  return (
    <li className="rounded-[20px] bg-white p-4 shadow-[var(--al-shadow-soft)]">
      <p className="font-medium">{who}</p>
      <p className="mt-0.5 text-sm al-muted">{what}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {actions.map((action) =>
          action.href ? (
            <Link key={action.label} href={action.href} className="al-link text-sm">
              {action.label}
            </Link>
          ) : (
            <button key={action.label} type="button" onClick={action.onClick} className={`al-btn al-btn-small ${action.primary ? "al-btn-dark" : "al-btn-light"}`}>
              {action.label}
            </button>
          ),
        )}
      </div>
    </li>
  );
}

/** A quiet label for the "what the other side sees" column. */
export function Caption({ children }: { children: React.ReactNode }) {
  return <p className="text-xs font-medium uppercase tracking-[0.08em] al-faint">{children}</p>;
}

/** Three steps beside the phone: what happens, in order. */
export function HowItWorks({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="hidden space-y-6 lg:block lg:pt-12">
      {steps.map(([title, body], index) => (
        <li key={title} className="flex gap-3">
          <span className="al-display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sm shadow-[var(--al-shadow-soft)]">{index + 1}</span>
          <span>
            <span className="block font-medium">{title}</span>
            <span className="mt-0.5 block text-sm al-muted">{body}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}


/**
 * The agent's desk: give Albie a job in one line, watch it work, see the answer.
 * Everything else on the page is the work itself.
 */
export function AgentDesk({
  title,
  subtitle,
  briefing,
  lines,
  onSend,
  chips,
  quickReplies = [],
  stepsFor,
  placeholder = "Give Albie a job…",
}: {
  title: string;
  subtitle: string;
  briefing: string;
  lines: ChatLine[];
  onSend: (text: string) => void;
  chips: string[];
  quickReplies?: string[];
  stepsFor: (text: string) => string[];
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [working, setWorking] = useState<{ text: string; steps: string[]; done: number } | null>(null);
  const [history, setHistory] = useState(false);

  useEffect(() => {
    if (!working) return;
    if (working.done >= working.steps.length) {
      const job = working.text;
      const timer = window.setTimeout(() => {
        onSend(job);
        setWorking(null);
      }, 220);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => setWorking((current) => (current ? { ...current, done: current.done + 1 } : current)), 420);
    return () => window.clearTimeout(timer);
  }, [working, onSend]);

  function send(value: string) {
    const clean = value.trim();
    if (!clean || working) return;
    setText("");
    setHistory(false);
    setWorking({ text: clean, steps: stepsFor(clean), done: 0 });
  }

  const lastMine = lines.map((line) => line.mine).lastIndexOf(true);
  const asked = lastMine >= 0 ? lines[lastMine] : undefined;
  // "Send it" means little on its own: show the job it answered too.
  const job =
    asked && /^(send it|not yet|yes|no|cancel them|offer them other times)$/i.test(asked.body.trim())
      ? lines.slice(0, lastMine).filter((line) => line.mine).pop()
      : undefined;
  const answer = lastMine >= 0 ? lines.slice(lastMine + 1).filter((line) => !line.mine) : [];
  const earlier = lastMine >= 0 ? lines.slice(0, lastMine) : lines;

  return (
    <section aria-label="Albie">
      <h1 className="al-display text-[40px] md:text-[54px]">{title}</h1>
      <p className="mt-2 al-muted">{subtitle}</p>
      <p className="mt-6 max-w-[640px] text-[17px] leading-relaxed">{briefing}</p>

      <form
        className="mt-6 flex items-center gap-3 rounded-[28px] bg-white p-2 pl-3 shadow-[var(--al-shadow)]"
        onSubmit={(event) => {
          event.preventDefault();
          send(text);
        }}
      >
        <Avatar size={36} />
        <label className="sr-only" htmlFor="desk-input">
          {placeholder}
        </label>
        <input
          id="desk-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent py-2 text-[16px] outline-none placeholder:text-[var(--al-faint)]"
        />
        <button type="submit" className="al-btn al-btn-dark" disabled={!text.trim() || Boolean(working)}>
          Ask
        </button>
      </form>
      {!working && !quickReplies.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button key={chip} type="button" onClick={() => send(chip)} className="al-chip border al-hair text-[13px] hover:bg-white">
              {chip}
            </button>
          ))}
        </div>
      ) : null}

      {working ? (
        <div className="al-rise mt-6 rounded-[24px] bg-[rgba(255,255,255,0.6)] p-5">
          <p className="text-sm al-muted">You: {working.text}</p>
          <ul className="mt-3 space-y-2">
            {working.steps.map((step, index) => (
              <li key={step} className={`flex items-center gap-2.5 text-[15px] ${index > working.done ? "opacity-0" : "al-rise"}`}>
                {index < working.done ? (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--al-green)] text-[11px] text-white" aria-hidden>
                    ✓
                  </span>
                ) : (
                  <span className="al-typing inline-flex w-5 justify-center" aria-hidden>
                    <span />
                  </span>
                )}
                {step}
              </li>
            ))}
          </ul>
        </div>
      ) : asked ? (
        <div className="al-rise mt-6 rounded-[24px] bg-white p-5 shadow-[var(--al-shadow-soft)]">
          <p className="text-sm al-muted">
            You: {job ? `${job.body} → ${asked.body}` : asked.body}
          </p>
          {answer.map((line) => (
            <p key={line.id} className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">
              {line.body}
            </p>
          ))}
          {quickReplies.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {quickReplies.map((reply, index) => (
                <button key={reply} type="button" className={`al-btn al-btn-small ${index === 0 ? "al-btn-dark" : "al-btn-light"}`} onClick={() => send(reply)}>
                  {reply}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {earlier.length ? (
        <div className="mt-3">
          <button type="button" className="al-link text-sm al-muted" onClick={() => setHistory((open) => !open)}>
            {history ? "Hide conversation" : `Conversation with Albie (${earlier.length + (asked ? 1 + answer.length : 0)})`}
          </button>
          {history ? (
            <ul className="mt-3 space-y-2 border-l-2 al-hair pl-4">
              {earlier.map((line) => (
                <li key={line.id} className="text-sm">
                  <span className="al-faint">{line.mine ? "You" : "Albie"} · {formatTime(line.at)} </span>
                  <span className="whitespace-pre-wrap">{line.body}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** A quiet section on the desk: a heading, then rows separated by hairlines. */
export function DeskSection({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <div className="flex items-baseline justify-between gap-3 border-b al-hair pb-2">
        <h2 className="text-[15px] font-medium">{title}</h2>
        {note ? <p className="text-sm al-faint">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

export function OwnerTag({ who }: { who: string }) {
  if (who === "Albie") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[13px]">
        <Avatar size={18} />
        Albie
      </span>
    );
  }
  if (who === "—") return <span className="text-[13px] al-faint">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px]">
      <span className="h-[18px] w-[18px] rounded-full bg-[var(--al-ink)]" aria-hidden />
      {who}
    </span>
  );
}

/** A small status mark: done, in hand, ready to send, still to do. */
export function StateDot({ state }: { state: "done" | "doing" | "todo" | "ready" }) {
  const map = {
    done: ["var(--al-green)", "Done"],
    doing: ["var(--al-blue)", "In hand"],
    ready: ["var(--al-yellow)", "Ready"],
    todo: ["rgba(46,41,38,0.18)", "To do"],
  } as const;
  const [colour, label] = map[state];
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] al-muted">
      <span className="h-2 w-2 rounded-full" style={{ background: colour }} aria-hidden />
      {label}
    </span>
  );
}
