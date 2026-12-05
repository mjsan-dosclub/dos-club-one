export default function Loading() {
  return (
    <div className="cr-skel" aria-busy="true" aria-label="Loading renewals">
      <div className="cr-bar" style={{ width: "70%" }} /><div className="cr-bar" style={{ width: "45%" }} /><div className="cr-bar" style={{ width: "60%" }} />
    </div>
  );
}
