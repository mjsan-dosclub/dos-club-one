export default function Loading() {
  return (
    <div className="one-card rn-load" role="status" aria-label="Loading">
      <div className="one-eyebrow">Loading</div>
      <div className="cs-skel" style={{ width: "70%" }} />
      <div className="cs-skel" style={{ width: "45%" }} />
    </div>
  );
}
