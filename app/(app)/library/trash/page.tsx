export default function Trash() {
  return (
    <div>
      <h1 className="lib-title">Trash</h1>
      <p className="t-meta mt-1.5">Deleted photos stay here for 30 days, then they&apos;re gone for good.</p>
      <div className="lib-empty">
        <p className="t-item">Trash is empty</p>
        <p className="t-item-sub mt-1">Photos you delete from the library show up here first.</p>
      </div>
    </div>
  );
}
