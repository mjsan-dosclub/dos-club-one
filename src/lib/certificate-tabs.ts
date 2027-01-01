import type { IssueRow } from "@/server/certificates";

/** The groups on the "Issue certificates" list (DC-383). Every state belongs to exactly one. */
const TAB_OF: Record<IssueRow["state"], "ready" | "waiting" | "issued" | "not_eligible"> = {
  ready: "ready", no_member: "waiting", no_name: "waiting", issued: "issued", revoked: "issued", under_40: "not_eligible",
};
const LABELS = [["ready", "Ready to issue"], ["waiting", "Waiting on student"], ["issued", "Issued"], ["not_eligible", "Not eligible"]] as const;

/** The tabs with their counts, the one asked for in ?tab= (else Ready to issue), and its rows. */
export function certTabs<T extends { state: IssueRow["state"] }>(all: T[], asked: string | string[] | undefined) {
  const current = LABELS.find(([k]) => k === asked)?.[0] ?? "ready";
  const tabs = LABELS.map(([key, label]) => ({ key, label, count: all.filter((r) => TAB_OF[r.state] === key).length }));
  return { tabs, current, rows: all.filter((r) => TAB_OF[r.state] === current) };
}
