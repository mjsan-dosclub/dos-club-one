export default function Loading() {
  return (
    <div role="status" aria-label="Loading reports">
      <div className="one-card rep-state"><div className="one-eyebrow">Loading</div><div className="rep-skel" style={{ width: "70%" }} /><div className="rep-skel" style={{ width: "45%" }} /><div className="rep-skel" style={{ width: "80%" }} /></div>
    </div>
  );
}
