export default function Loading() {
  return (
    <div className="rv-skel" aria-busy="true" aria-label="Loading the reviews">
      <div className="rv-bar" style={{ width: "70%" }} /><div className="rv-bar" style={{ width: "45%" }} /><div className="rv-bar" style={{ width: "60%" }} />
    </div>
  );
}
