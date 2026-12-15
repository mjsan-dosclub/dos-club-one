export default function Loading() {
  return (
    <div className="fp" aria-busy="true">
      <h1 className="m-h1-lg">My progress</h1>
      <p className="one-card fp-empty" role="status">Loading your progress…</p>
    </div>
  );
}
