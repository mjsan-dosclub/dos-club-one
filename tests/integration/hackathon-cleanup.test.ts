import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { deleteBulkHackathons } from "../../scripts/delete-bulk-hackathons";
import { resetData } from "../helpers";

const base = { organizer: "Sample", format: "ONLINE", regStatus: "UPCOMING", startsOn: new Date("2027-07-01"), endsOn: new Date("2027-07-02") };

describe("One-time cleanup of bulk-imported hackathons", () => {
  beforeEach(async () => {
    await resetData();
    await db.hackathonEvent.deleteMany();
  });

  it("HKD-01 without --yes it only counts; with --yes it deletes every Bulk event (any state) with its rewards, and keeps manual ones", async () => {
    const mk = (n: number, source: string, state: string) => db.hackathonEvent.create({ data: { ...base, title: `E${n}`, source, state, officialUrl: `https://example.test/hk-${n}` } });
    const a = await mk(1, "BULK", "APPROVED");
    await mk(2, "BULK", "NEEDS_REVIEW");
    await mk(3, "BULK", "HIDDEN");
    const keep = await mk(4, "MANUAL", "APPROVED");
    await db.hackathonReward.create({ data: { eventId: a.id, kind: "CASH", label: "First prize" } });

    const dry = await deleteBulkHackathons(db as never, false);
    expect(dry).toEqual({ found: 3, deleted: 0 });
    expect(await db.hackathonEvent.count()).toBe(4);

    const done = await deleteBulkHackathons(db as never, true);
    expect(done).toEqual({ found: 3, deleted: 3 });
    expect((await db.hackathonEvent.findMany()).map((e) => e.id)).toEqual([keep.id]);
    expect(await db.hackathonReward.count()).toBe(0);
    expect(await deleteBulkHackathons(db as never, true)).toEqual({ found: 0, deleted: 0 }); // safe to run twice
  });
});
