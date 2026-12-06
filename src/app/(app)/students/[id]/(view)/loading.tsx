export default function Loading() {
  return (
    <div className="sl-card sl-skel" aria-busy="true" aria-label="Loading student">
      <div className="one-eyebrow">Loading</div>
      {["70%", "45%", "60%"].map((w) => <div key={w} className="sl-bar-s" style={{ width: w }} />)}
    </div>
  );
}
