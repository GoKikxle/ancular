"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { coverStyle, folderCover } from "@/lib/folder-cover";
import { childrenOf, formatBytes } from "@/lib/library";
import { useLibrary } from "./store";

/** Library sidebar: home, trash, collections with their albums, and storage used. */
export function LibraryRail() {
  const { state, actions } = useLibrary();
  const path = usePathname();
  const { used, quota } = state.usage;
  const share = quota ? Math.min(1, used / quota) : 0;
  const trashed = state.photos.filter((p) => p.deletedAt).length;
  const current = state.folders.find((f) => path === `/library/f/${f.id}`);
  const openCollection = current ? (current.parentId ?? current.id) : null;

  return (
    <nav className="lib-rail" aria-label="Library">
      {!!state.teams?.length && state.owner && (
        <label className="mb-4 block px-2.5">
          <span className="t-meta">Library</span>
          <select
            className="field mt-1 h-9 w-full py-0 text-[14px]"
            value={state.owner.id}
            onChange={(e) => actions.switchLibrary(e.target.value)}
          >
            <option value={state.owner.role === "owner" ? state.owner.id : "self"}>Your library</option>
            {state.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-0.5">
        <Link href="/library" className="lib-nav" aria-current={path === "/library" ? "page" : undefined}>
          <IconHome />
          Library home
        </Link>
        <Link href="/library/trash" className="lib-nav" aria-current={path === "/library/trash" ? "page" : undefined}>
          <IconTrash />
          Trash
          {trashed > 0 && <span className="t-meta ml-auto">{trashed}</span>}
        </Link>
      </div>

      <p className="t-meta mt-6 px-2.5">Collections</p>
      <ul className="mt-1.5 grid gap-0.5">
        {childrenOf(state, null).map((c) => (
          <li key={c.id}>
            <Link href={`/library/f/${c.id}`} className="lib-nav" aria-current={path === `/library/f/${c.id}` ? "page" : undefined}>
              <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
              <span className="truncate">{c.name}</span>
            </Link>
            {openCollection === c.id && (
              <ul className="ml-5 mt-0.5 grid gap-0.5 border-l border-hairline pl-2">
                {childrenOf(state, c.id).map((a) => {
                  const { look, image } = coverStyle(a);
                  return (
                    <li key={a.id}>
                      <Link href={`/library/f/${a.id}`} className="lib-nav lib-nav-sub" aria-current={path === `/library/f/${a.id}` ? "page" : undefined}>
                        <span className="lib-swatch lib-swatch-sm" style={{ background: image ? `center/cover url(${image})` : look.background }} aria-hidden="true" />
                        <span className="truncate">{a.name}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-8 rounded-[8px] bg-fill p-3">
        <p className="t-ui font-semibold">Storage</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[rgba(0,0,0,0.08)]">
          <div className="h-full rounded-full bg-ink" style={{ width: `${used ? Math.max(2, share * 100) : 0}%` }} />
        </div>
        <p className="t-meta mt-2">
          {used ? formatBytes(used) : "Nothing stored yet"}{quota ? ` of ${formatBytes(quota)}` : ""}
        </p>
        <p className="t-meta mt-1">Photos you add to events don&apos;t use extra space.</p>
      </div>
    </nav>
  );
}

const svg = (d: React.ReactNode) => (
  <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);
const IconHome = () => svg(<path d="M3.5 9 10 3.5 16.5 9v7a1 1 0 0 1-1 1h-3.5v-5h-4v5H4.5a1 1 0 0 1-1-1V9Z" />);
const IconTrash = () => svg(<path d="M4 6h12M8 6V4h4v2M5.5 6l.8 10a1 1 0 0 0 1 1h5.4a1 1 0 0 0 1-1l.8-10" />);
