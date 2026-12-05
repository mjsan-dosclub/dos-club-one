import type { ChapterStatus } from "@/lib/chapter";

/** Status chip as drawn in canvas 39: Active, Not started, Grace: N days, Expired, Always on. */
export function StatusBadge({ status }: { status: ChapterStatus }) {
  switch (status.kind) {
    case "active":
      return <span className="one-badge one-badge-ok">Active</span>;
    case "not_started":
      return <span className="one-badge one-badge-muted">Not started</span>;
    case "grace":
      return <span className="one-badge one-badge-warn">Grace: {status.daysLeft} day{status.daysLeft === 1 ? "" : "s"}</span>;
    case "expired":
      return <span className="one-badge one-badge-danger">Expired</span>;
    case "suspended":
      return <span className="one-badge one-badge-danger">Suspended</span>;
    case "exception":
      return <span className="one-badge one-badge-warn">Exception</span>;
    case "always_on":
      return <span className="one-badge one-badge-info">Always on</span>;
  }
}
