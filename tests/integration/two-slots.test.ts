import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail, type ProviderProfile } from "@/server/identity/resolve";
import { signInWithProfile } from "@/server/identity/service";
import { createMemberSession, describeActiveSession, hasOtherActiveSession, resolveMemberSession, sessionEndReason } from "@/server/identity/session";

// DC-361 (owner, 17 Dec 2026, "Option A: web + phone"): a student may be signed in on one browser AND one phone at the same time.
// A second browser still replaces the first browser, a second phone still replaces the first phone. Supersedes the one-session rule of DC-269.
const prof = (): ProviderProfile => ({ provider: "google", providerUserId: "g-2", email: "meena@college.example.test", emailVerified: true });
beforeEach(async () => {
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
});
const member = () => db.member.create({ data: { name: "Meena Test", email: "meena@college.example.test", emailKey: normaliseEmail("meena@college.example.test"), status: "ACTIVE" } });

describe("web and phone at the same time", () => {
  it("TSL-01 a browser session and a phone session are both valid together", async () => {
    const m = await member();
    const web = await createMemberSession(m.id, { kind: "WEB" });
    const phone = await createMemberSession(m.id, { kind: "PHONE", ttlMs: 30 * 86_400_000 });
    expect((await resolveMemberSession(web))?.memberId).toBe(m.id);
    expect((await resolveMemberSession(phone))?.memberId).toBe(m.id);
    expect(await db.memberSession.count({ where: { memberId: m.id } })).toBe(2);
    expect(await sessionEndReason(web)).toBeNull();
    expect(await sessionEndReason(phone)).toBeNull();
  });

  it("TSL-02 a second browser replaces the first browser only; the phone stays signed in", async () => {
    const m = await member();
    const web1 = await createMemberSession(m.id, { kind: "WEB" });
    const phone = await createMemberSession(m.id, { kind: "PHONE" });
    const web2 = await createMemberSession(m.id, { kind: "WEB" });
    expect(await resolveMemberSession(web1)).toBeNull();
    expect(await sessionEndReason(web1)).toMatchObject({ kind: "replaced" });
    expect(await resolveMemberSession(web2)).not.toBeNull();
    expect(await resolveMemberSession(phone)).not.toBeNull();
  });

  it("TSL-03 a second phone replaces the first phone only; the browser stays signed in", async () => {
    const m = await member();
    const web = await createMemberSession(m.id, { kind: "WEB" });
    const p1 = await createMemberSession(m.id, { kind: "PHONE" });
    const p2 = await createMemberSession(m.id, { kind: "PHONE" });
    expect(await resolveMemberSession(p1)).toBeNull();
    expect(await sessionEndReason(p1)).toMatchObject({ kind: "replaced" });
    expect(await resolveMemberSession(p2)).not.toBeNull();
    expect(await resolveMemberSession(web)).not.toBeNull();
  });

  it("TSL-04 the 'signed in elsewhere' check looks only at the same kind of device", async () => {
    const m = await member();
    await createMemberSession(m.id, { kind: "PHONE" });
    expect(await hasOtherActiveSession(m.id, null, new Date(), "WEB")).toBe(false); // a phone is no conflict for a browser
    expect(await hasOtherActiveSession(m.id, null, new Date(), "PHONE")).toBe(true);
    expect(await describeActiveSession(m.id, new Date(), "WEB")).toBeNull();
    expect(await describeActiveSession(m.id, new Date(), "PHONE")).not.toBeNull();
  });

  it("TSL-05 signing in with a browser while the phone is signed in opens the browser at once, with no question and no change to the phone", async () => {
    const m = await member();
    const phone = await createMemberSession(m.id, { kind: "PHONE" });
    const r = await signInWithProfile(prof(), null, { userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/126.0" });
    expect(r.takeoverTicket).toBeUndefined();
    expect(r.sessionToken).toBeTruthy();
    expect(await resolveMemberSession(phone)).not.toBeNull();
    expect(await resolveMemberSession(r.sessionToken!)).not.toBeNull();
  });

  it("TSL-06 the phone's own sign-in goes into the phone slot and never touches the browser session", async () => {
    const m = await member();
    const web = await createMemberSession(m.id, { kind: "WEB" });
    const r = await signInWithProfile(prof(), null, { kind: "PHONE", userAgent: "DOSClubApp" });
    expect(r.takeoverTicket).toBeUndefined();
    expect(await resolveMemberSession(web)).not.toBeNull();
    expect((await db.memberSession.findMany({ where: { memberId: m.id }, orderBy: { kind: "asc" } })).map((s) => s.kind)).toEqual(["PHONE", "WEB"]);
  });
});
