"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** A centred dialog. Escape or a click outside closes it. */
export function Modal({
  title,
  sub,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return createPortal(
    <div className="lib-modal-root">
      <div className="lib-modal-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={box}
        tabIndex={-1}
        className={`lib-modal outline-none ${wide ? "lib-modal-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <h2 className="t-title">{title}</h2>
        {sub && <p className="t-item-sub mt-1.5">{sub}</p>}
        {children}
      </div>
    </div>,
    document.body
  );
}

/** Ask for a name (new collection, new album, rename). */
export function NameDialog({
  title,
  label,
  initial = "",
  withDate = false,
  confirm,
  onClose,
  onSave,
}: {
  title: string;
  label: string;
  initial?: string;
  withDate?: boolean;
  confirm: string;
  onClose: () => void;
  onSave: (name: string, date: string | null) => void;
}) {
  const [name, setName] = useState(initial);
  const [date, setDate] = useState("");
  const ok = name.trim().length >= 1;
  return (
    <Modal title={title} onClose={onClose}>
      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onSave(name.trim(), date || null);
        }}
      >
        <div>
          <label className="label" htmlFor="lib-name">
            {label}
          </label>
          <input id="lib-name" className="field" autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {withDate && (
          <div>
            <label className="label" htmlFor="lib-date">
              Date taken <span className="t-meta font-normal">(optional)</span>
            </label>
            <input id="lib-date" type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!ok}>
            {confirm}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Confirm something that can't be undone easily. */
export function ConfirmDialog({
  title,
  body,
  confirm,
  danger = false,
  onClose,
  onConfirm,
}: {
  title: string;
  body: React.ReactNode;
  confirm: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <div className="t-item-sub mt-2 space-y-2">{body}</div>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn btn-quiet" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className={`btn ${danger ? "btn-danger" : "btn-primary"}`} onClick={onConfirm} autoFocus>
          {confirm}
        </button>
      </div>
    </Modal>
  );
}

/** A heading you can click to rename. Enter saves, Escape cancels. */
export function EditableTitle({ value, onSave, className = "lib-title" }: { value: string; onSave: (v: string) => void; className?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  if (editing) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) onSave(draft.trim());
          setEditing(false);
        }}
      >
        <input
          className={`${className} lib-title-input`}
          autoFocus
          value={draft}
          maxLength={120}
          aria-label="Name"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            if (draft.trim() && draft.trim() !== value) onSave(draft.trim());
            setEditing(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
        />
      </form>
    );
  }
  return (
    <h1 className={`${className} group flex items-center gap-3`}>
      <span>{value}</span>
      <button
        type="button"
        className="lib-edit"
        aria-label={`Rename ${value}`}
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M13.5 3.5l3 3L7 16H4v-3l9.5-9.5Z" />
        </svg>
      </button>
    </h1>
  );
}

/** Small round mark for "this photo is in an event". Names on hover. */
export function InEventMark({ names }: { names: string[] }) {
  return (
    <span className="lib-inevent" title={`In ${names.join(", ")}`} aria-label={`In ${names.join(", ")}`}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2.5" y="3.5" width="11" height="10" rx="2" />
        <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3M6 10l1.5 1.5L10.5 8.5" />
      </svg>
      {names.length > 1 && <span className="lib-inevent-n">{names.length}</span>}
    </span>
  );
}

export type Toast = { text: string; action?: { label: string; run: () => void } } | null;

export function ToastBar({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onDone, 5000);
    return () => clearTimeout(t);
  }, [toast, onDone]);
  if (!toast) return null;
  return (
    <div className="lib-toast" role="status">
      <span>{toast.text}</span>
      {toast.action && (
        <button
          type="button"
          className="lib-toast-action"
          onClick={() => {
            toast.action!.run();
            onDone();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
