"use client";

/**
 * Makes every mailto: link on the site work, even when the visitor has no default email app
 * (common for Gmail/Outlook-in-the-browser users and in-app browsers). The click still tries the
 * email app first. If the page keeps focus for a moment afterwards, nothing opened, so we show a
 * small panel with the address, a Copy button, and Gmail / Outlook compose links, prefilled.
 */
import { useEffect, useState } from "react";

type Mail = { to: string; subject: string; body: string };

function parse(href: string): Mail {
  const [addr, query = ""] = href.replace(/^mailto:/i, "").split("?");
  const q = new URLSearchParams(query);
  return { to: decodeURIComponent(addr), subject: q.get("subject") ?? "", body: q.get("body") ?? "" };
}

export function MailtoFallback() {
  const [mail, setMail] = useState<Mail | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    let left = false;
    const markLeft = () => {
      left = true;
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") left = true;
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href^="mailto:"]') as HTMLAnchorElement | null;
      if (!a) return;
      const m = parse(a.getAttribute("href") ?? "");
      left = false;
      window.clearTimeout(timer);
      window.addEventListener("blur", markLeft, { once: true });
      timer = window.setTimeout(() => {
        window.removeEventListener("blur", markLeft);
        if (!left && document.visibilityState === "visible") {
          setCopied(false);
          setMail(m);
        }
      }, 1100);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", onVis);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!mail) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMail(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mail]);

  if (!mail) return null;
  const enc = encodeURIComponent;
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(mail.to)}&su=${enc(mail.subject)}&body=${enc(mail.body)}`;
  const outlook = `https://outlook.live.com/mail/0/deeplink/compose?to=${enc(mail.to)}&subject=${enc(mail.subject)}&body=${enc(mail.body)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(mail.to);
      setCopied(true);
    } catch {
      /* clipboard blocked: the address is selectable below */
    }
  };

  return (
    <div className="mf-wrap" role="dialog" aria-modal="false" aria-labelledby="mf-title">
      <div className="mf">
        <button type="button" className="mf-x" aria-label="Close" onClick={() => setMail(null)}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <p id="mf-title" className="mf-t">Email us</p>
        <p className="mf-d">No email app opened? Use one of these instead.</p>
        <div className="mf-addr">
          <span>{mail.to}</span>
          <button type="button" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
        </div>
        <div className="mf-row">
          <a href={gmail} target="_blank" rel="noopener noreferrer" onClick={() => setMail(null)}>Open in Gmail</a>
          <a href={outlook} target="_blank" rel="noopener noreferrer" onClick={() => setMail(null)}>Open in Outlook</a>
        </div>
      </div>
    </div>
  );
}
