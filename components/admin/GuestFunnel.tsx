import { n, pct, type FunnelRow } from "@/lib/admin-overview";

/**
 * Did guests get their photos? Searched → found → saved or shared, per event.
 * "Found" is guests with at least one matched photo they didn't reject; "Saved" is
 * guests who saved or shared at least one (Save all, Save full size, WhatsApp).
 */
export function GuestFunnel({ rows }: { rows: FunnelRow[] | null }) {
  return (
    <section aria-labelledby="guest-funnel">
      <h2 id="guest-funnel" className="t-title">
        Did guests get their photos?
      </h2>
      <p className="t-meta mt-1 max-w-2xl">
        Guests who searched, found at least one photo, then saved or shared one. Saves are recorded from 6 Dec 2026, so
        earlier events show no saves.
      </p>
      {rows === null ? (
        <p className="t-meta mt-4">The saves log isn&apos;t in the database yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[0.875rem]">
            <thead className="t-meta">
              <tr className="border-b border-hairline">
                <th className="py-2 pr-4 font-medium">Event</th>
                <th className="py-2 pr-4 text-right font-medium">Searched</th>
                <th className="py-2 pr-4 text-right font-medium">Found photos</th>
                <th className="py-2 pr-4 text-right font-medium">Saved or shared</th>
                <th className="py-2 text-right font-medium">Photos saved</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-hairline">
                  <td className="py-2.5 pr-4 font-semibold">{r.name}</td>
                  <td className="py-2.5 pr-4 text-right">{n(r.searched)}</td>
                  <td className="py-2.5 pr-4 text-right">
                    {n(r.found)} <span className="t-meta">{pct(r.found, r.searched)}</span>
                  </td>
                  <td className="py-2.5 pr-4 text-right">
                    {r.tracking_since || r.saved > 0 ? (
                      <>
                        {n(r.saved)} <span className="t-meta">{pct(r.saved, r.found)}</span>
                      </>
                    ) : (
                      <span className="t-meta">–</span>
                    )}
                  </td>
                  <td className="py-2.5 text-right">{r.tracking_since ? n(r.photos_saved) : <span className="t-meta">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
