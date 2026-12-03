import { describe, expect, it } from "vitest";
import { afterSavePath } from "@/lib/hackathon-redirect";

describe("Hackathons: where a save lands", () => {
  it("HKR-01 saving or approving in the review queue stays in Scraped and manual review; other buttons go where they always did", () => {
    expect(afterSavePath("approve", "e1", "queue")).toBe("/hackathons/events?tab=review&saved=approved");
    expect(afterSavePath("approve", "e1")).toBe("/hackathons/events?tab=review&saved=approved"); // the review form always sends a queue event on
    expect(afterSavePath("save", "e1", "queue")).toBe("/hackathons/events?tab=review&id=e1&saved=corrections");
    expect(afterSavePath("create", "")).toBe("/hackathons/events?tab=review&saved=created");
    expect(afterSavePath("review", "e1")).toBe("/hackathons/events?tab=review&saved=review");
    expect(afterSavePath("hide", "e1")).toBe("/hackathons/events?tab=hidden&saved=hidden");
    expect(afterSavePath("save", "e1")).toBe("/hackathons/events/e1?saved=saved"); // saving an approved event from its own page
  });
});
