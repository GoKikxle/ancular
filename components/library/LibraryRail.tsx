"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { folderCover } from "@/lib/folder-cover";
import { childrenOf, formatBytes, type LibraryFolder } from "@/lib/library-demo";

type Props = { used: number; quota: number; clients: LibraryFolder[] };

/** Library sidebar: places, collections and their folders, and storage used. Keeps "picking for an event" mode in links. */
export function LibraryRail({ used, quota, clients }: Props) {
  const path = usePathname();
  const params = useSearchParams();
  const keep = params.get("for") ? `?${new URLSearchParams({ for: params.get("for")!, name: params.get("name") ?? "" })}` : "";
  const share = Math.min(1, used / quota);

  const place = (href: string, label: string, icon: React.ReactNode) => (
    <Link href={href + keep} className="lib-nav" aria-current={path === href ? "page" : undefined}>
      {icon}
      {label}
    </Link>
  );

  return (
    <nav className="lib-rail" aria-label="Library">
      <div className="grid gap-0.5">
        {place("/library", "Library home", <IconHome />)}
        {place("/library/all", "All photos", <IconGrid />)}
        {place("/library/unsorted", "Unsorted uploads", <IconInbox />)}
        {place("/library/published", "Published to events", <IconSend />)}
        {place("/library/trash", "Trash", <IconTrash />)}
      </div>

      <p className="t-meta mt-6 px-2.5">Collections</p>
      <ul className="mt-1.5 grid gap-0.5">
        {clients.map((c) => {
          const open = path.startsWith(`/library/f/${c.id}`) || childrenOf(c.id).some((s) => path === `/library/f/${s.id}`);
          return (
            <li key={c.id}>
              <Link href={`/library/f/${c.id}${keep}`} className="lib-nav" aria-current={path === `/library/f/${c.id}` ? "page" : undefined}>
                <span className="lib-swatch" style={{ background: folderCover(c.id).background }} aria-hidden="true" />
                <span className="truncate">{c.name}</span>
              </Link>
              {open && (
                <ul className="ml-5 mt-0.5 grid gap-0.5 border-l border-hairline pl-2">
                  {childrenOf(c.id).map((s) => (
                    <li key={s.id}>
                      <Link href={`/library/f/${s.id}${keep}`} className="lib-nav lib-nav-sub" aria-current={path === `/library/f/${s.id}` ? "page" : undefined}>
                        <span className="truncate">{s.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-8 rounded-[8px] bg-fill p-3">
        <p className="t-ui font-semibold">Storage</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[rgba(0,0,0,0.08)]">
          <div className="h-full rounded-full bg-ink" style={{ width: `${Math.max(2, share * 100)}%` }} />
        </div>
        <p className="t-meta mt-2">
          {formatBytes(used)} of {formatBytes(quota)} · Pro
        </p>
        <p className="t-meta mt-1">Photos you publish to events don&apos;t use extra space.</p>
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
const IconGrid = () => svg(<><rect x="3.5" y="3.5" width="5" height="5" rx="1" /><rect x="11.5" y="3.5" width="5" height="5" rx="1" /><rect x="3.5" y="11.5" width="5" height="5" rx="1" /><rect x="11.5" y="11.5" width="5" height="5" rx="1" /></>);
const IconInbox = () => svg(<><path d="M3.5 11.5 5.5 4h9l2 7.5V16a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-4.5Z" /><path d="M3.5 11.5h4l1 2h3l1-2h4" /></>);
const IconSend = () => svg(<path d="M17 3 9 11M17 3l-5 14-3-6-6-3 14-5Z" />);
const IconTrash = () => svg(<><path d="M4 6h12M8 6V4h4v2M5.5 6l.8 10a1 1 0 0 0 1 1h5.4a1 1 0 0 0 1-1l.8-10" /></>);
