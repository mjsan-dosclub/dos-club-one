export default function Loading() {
  return (
    <div className="one-card pp-state" role="status" aria-label="Loading your passport">
      <div className="one-eyebrow">Loading</div>
      <div className="pp-skel" style={{ width: "70%" }} />
      <div className="pp-skel" style={{ width: "45%" }} />
      <div className="pp-skel" style={{ width: "80%" }} />
    </div>
  );
}
