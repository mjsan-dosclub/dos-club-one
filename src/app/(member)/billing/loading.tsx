export default function Loading() {
  return (
    <div className="bl-skel" aria-busy="true" aria-label="Loading your billing">
      <div className="bl-bar" style={{ width: "70%" }} /><div className="bl-bar" style={{ width: "45%" }} /><div className="bl-bar" style={{ width: "60%" }} />
    </div>
  );
}
