import { ROLE_HELP, ROLE_LABEL, type AccountRole } from "@/lib/team";

/** "Contributor (i)": the member's role, with what it allows on hover or focus. */
export function RoleBadge({ role, className = "" }: { role: AccountRole; className?: string }) {
  if (role === "owner") return null;
  return (
    <span className={`group relative inline-flex items-center gap-1.5 ${className}`}>
      <span className="rounded-full bg-fill px-2.5 py-1 text-[12px] font-semibold text-ink-2">{ROLE_LABEL[role]}</span>
      <button
        type="button"
        aria-label={`What a ${ROLE_LABEL[role]} can do`}
        className="grid h-5 w-5 place-items-center rounded-full text-ink-3 hover:text-ink focus:text-ink focus:outline-none"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
          <path d="M8 7.2v3.6M8 5.2v.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-30 mt-2 w-64 rounded-[6px] bg-ink px-3 py-2 text-[12.5px] leading-snug text-white opacity-0 shadow-lg transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
      >
        {ROLE_HELP[role]}
      </span>
    </span>
  );
}
