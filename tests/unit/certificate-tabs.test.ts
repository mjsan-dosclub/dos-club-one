import { describe, expect, it } from "vitest";
import { certTabs } from "@/lib/certificate-tabs";

// DC-383: the certificate list is grouped; absent and partial students stay out of the first view.
const rows = (["ready", "no_member", "no_name", "issued", "revoked", "under_40", "under_40"] as const).map((state, id) => ({ id, state }));

describe("certTabs", () => {
  it("opens on Ready to issue and counts every group", () => {
    const t = certTabs(rows, undefined);
    expect(t.tabs.map((x) => [x.label, x.count])).toEqual([["Ready to issue", 1], ["Waiting on student", 2], ["Issued", 2], ["Not eligible", 2]]);
    expect(t.current).toBe("ready");
    expect(t.rows.map((r) => r.state)).toEqual(["ready"]);
  });
  it("shows the group asked for", () => {
    expect(certTabs(rows, "waiting").rows.map((r) => r.state)).toEqual(["no_member", "no_name"]);
    expect(certTabs(rows, "issued").rows.map((r) => r.state)).toEqual(["issued", "revoked"]);
    expect(certTabs(rows, "not_eligible").rows).toHaveLength(2);
  });
  it("falls back to Ready to issue for anything else", () => {
    for (const q of ["x", ["issued"], ""]) expect(certTabs(rows, q).current).toBe("ready");
  });
});
