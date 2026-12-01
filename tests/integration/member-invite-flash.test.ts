import { describe, it, expect, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { getInvitePreview, maskEmail } from "@/server/identity/invite";
import { decodeFlash, encodeFlash } from "@/server/identity/flash";
import { formatClock, formatDay, timeAgo } from "@/lib/format-time";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
});

describe("invite page data (canvas 05)", () => {
  it("I03 masks the invited email as the canvas shows it", () => {
    expect(maskEmail("meena.r@gmail.com")).toBe("m*****r@gmail.com");
    expect(maskEmail("ab@x.test")).toBe("a*@x.test");
    expect(maskEmail("a@x.test")).toBe("a*@x.test");
  });

  it("I03 a valid invite previews the masked email and the college, never the raw email", async () => {
    const m = await db.member.create({ data: { name: "Meena", email: "meena.r@gmail.com", emailKey: normaliseEmail("meena.r@gmail.com"), college: "Sample College of Engineering" } });
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("tok"), expiresAt: new Date(Date.now() + 864e5) } });
    const p = await getInvitePreview("tok");
    expect(p).toEqual({ maskedEmail: "m*****r@gmail.com", college: "Sample College of Engineering" });
    expect(JSON.stringify(p)).not.toContain("meena.r@gmail.com");
  });

  it("I03 a used, expired or unknown invite previews nothing", async () => {
    const m = await db.member.create({ data: { name: "Meena", email: "meena.r@gmail.com", emailKey: normaliseEmail("meena.r@gmail.com") } });
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("used"), expiresAt: new Date(Date.now() + 864e5), usedAt: new Date() } });
    await db.invite.create({ data: { memberId: m.id, tokenHash: sha("old"), expiresAt: new Date(Date.now() - 1000) } });
    expect(await getInvitePreview("used")).toBeNull();
    expect(await getInvitePreview("old")).toBeNull();
    expect(await getInvitePreview("nope")).toBeNull();
    expect(await getInvitePreview("")).toBeNull();
  });
});

describe("one-shot flash note", () => {
  it("FLASH round-trips, is not readable as plain text, and rejects tampering and unknown kinds", () => {
    const raw = encodeFlash({ kind: "not_enrolled", email: "meena.r@gmail.com" });
    expect(raw).not.toContain("meena");
    expect(decodeFlash(raw)).toEqual({ kind: "not_enrolled", email: "meena.r@gmail.com" });
    expect(decodeFlash(raw.slice(0, -3) + "xyz")).toBeNull();
    expect(decodeFlash("garbage")).toBeNull();
    expect(decodeFlash(undefined)).toBeNull();
    expect(decodeFlash(encodeFlash({ kind: "made_up" as never }))).toBeNull();
  });
});

describe("times shown on the screens (India time)", () => {
  it("FMT formats day, clock time and 'minutes ago' as the canvas does", () => {
    expect(formatDay(new Date("2026-11-12T10:00:00Z"))).toBe("12 Nov");
    expect(formatClock(new Date("2026-11-12T14:12:00Z"))).toBe("7:42 PM");
    const now = new Date("2026-11-12T12:00:00Z");
    expect(timeAgo(new Date("2026-11-12T11:57:00Z"), now)).toBe("3 minutes ago");
    expect(timeAgo(new Date("2026-11-12T11:59:40Z"), now)).toBe("just now");
    expect(timeAgo(new Date("2026-11-12T11:59:00Z"), now)).toBe("1 minute ago");
    expect(timeAgo(new Date("2026-11-12T09:00:00Z"), now)).toBe("3 hours ago");
  });
});
