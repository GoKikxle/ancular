/** Tell the server a guest saved or shared photos. Fire and forget. */
export function trackSave(eventId: string, action: "save_all" | "share" | "link", extra: { photoId?: string; photos?: number } = {}) {
  try {
    void fetch(`/api/events/${eventId}/saves`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* never block a save */
  }
}
