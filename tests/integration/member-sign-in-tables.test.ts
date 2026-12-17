import { describe, it, expect, beforeEach } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
async function member(email = "asha@college.example.test") {
  return db.member.create({ data: { name: "Asha Test", email, emailKey: normaliseEmail(email) } });
}

beforeEach(async () => {
  await db.$executeRawUnsafe(`TRUNCATE one.member_sessions, one.invites, one.identity_links, one.members CASCADE`);
});

describe("M1 sign-in tables (schema one)", () => {
  it("I00 tables live in schema one", async () => {
    const rows = await db.$queryRaw<{ table_schema: string; table_name: string }[]>`SELECT table_schema, table_name FROM information_schema.tables WHERE table_name IN ('members','identity_links','invites','member_sessions')`;
    expect(rows.map((r) => `${r.table_schema}.${r.table_name}`).sort()).toEqual(["one.identity_links", "one.invites", "one.member_sessions", "one.members"]);
  });
  it("I10 one provider account can belong to only one member", async () => {
    const a = await member("a@example.test");
    const b = await member("b@example.test");
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-1" } });
    await expect(db.identityLink.create({ data: { memberId: b.id, provider: "GOOGLE", providerUserId: "g-1" } })).rejects.toThrow();
  });
  it("I07 a member has at most one identity per provider but can link another provider", async () => {
    const a = await member();
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-1" } });
    await expect(db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-2" } })).rejects.toThrow();
    await expect(db.identityLink.create({ data: { memberId: a.id, provider: "GITHUB", providerUserId: "gh-1" } })).resolves.toBeTruthy();
  });
  it("I04 two spellings of one Gmail address cannot become two members", async () => {
    await member("a.b+x@gmail.com");
    await expect(member("ab@googlemail.com")).rejects.toThrow();
  });
  it("I03 an invite stores only the token hash and the hash is unique", async () => {
    const a = await member();
    const token = randomBytes(24).toString("base64url");
    const inv = await db.invite.create({ data: { memberId: a.id, tokenHash: sha(token), expiresAt: new Date(Date.now() + 864e5) } });
    expect(JSON.stringify(inv)).not.toContain(token);
    await expect(db.invite.create({ data: { memberId: a.id, tokenHash: sha(token), expiresAt: new Date() } })).rejects.toThrow();
  });
  it("I11 a member can have only one active session row (single active session)", async () => {
    const a = await member();
    const mk = (id: string) => ({ id: sha(id), memberId: a.id, expiresAt: new Date(Date.now() + 864e5) });
    await db.memberSession.create({ data: mk("t1") });
    await expect(db.memberSession.create({ data: mk("t2") })).rejects.toThrow();
    await db.memberSession.upsert({ where: { memberId_kind: { memberId: a.id, kind: "WEB" } }, create: mk("t2"), update: { id: sha("t2") } });
    expect(await db.memberSession.count({ where: { memberId: a.id } })).toBe(1);
  });
  it("I14 deactivating a member keeps the row and its identity links (soft delete)", async () => {
    const a = await member();
    await db.identityLink.create({ data: { memberId: a.id, provider: "GOOGLE", providerUserId: "g-1" } });
    await db.member.update({ where: { id: a.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } });
    expect(await db.identityLink.count({ where: { memberId: a.id } })).toBe(1);
  });
});
