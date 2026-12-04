export default function Loading() {
  return (
    <div className="cs-page"><div className="one-card cs-state" role="status" aria-label="Loading sessions">
      <div className="one-eyebrow">Loading</div>
      <div className="cs-skel" style={{ width: "70%" }} />
      <div className="cs-skel" style={{ width: "45%" }} />
      <div className="cs-skel" style={{ width: "60%" }} />
    </div></div>
  );
}
