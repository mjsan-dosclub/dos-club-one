import { describe, it, expect, beforeEach, afterAll } from "vitest";
import pg from "pg";
import { db } from "@/lib/db";
import { CONTENT_TABLES, COPY_ORDER, copyOsf } from "../../scripts/osf-copy-lib";

const URL_ = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const SRC = "osfsrc";
let c: pg.Client;

async function wipe() {
  for (const t of [...COPY_ORDER].reverse()) await db.$executeRawUnsafe(`DELETE FROM osf.${t}`);
}

beforeEach(async () => {
  c = new pg.Client({ connectionString: URL_ });
  await c.connect();
  await c.query(`DROP SCHEMA IF EXISTS ${SRC} CASCADE; CREATE SCHEMA ${SRC}`);
  // A stand-in for Neon: same tables, no keys to other tables, so fake rows can be written in any order.
  for (const t of COPY_ORDER) await c.query(`CREATE TABLE ${SRC}.${t} (LIKE osf.${t} INCLUDING DEFAULTS INCLUDING CONSTRAINTS)`);
  await wipe();
});
afterAll(async () => {
  await c?.query(`DROP SCHEMA IF EXISTS ${SRC} CASCADE`);
  await c?.end();
  await wipe();
});

async function fakeSource() {
  await c.query(`INSERT INTO ${SRC}.students (id, email, full_name, college) VALUES (1, 'a@example.test', 'Student A', 'Alpha'), (2, 'b@example.test', 'Student B', 'Beta')`);
  await c.query(`INSERT INTO ${SRC}.episodes (id, episode_number, title, event_date, event_time, presenter_name) VALUES (7, 19, 'Intro', '2026-11-20', '7:00 PM - 8:00 PM', 'Asha')`);
  await c.query(`INSERT INTO ${SRC}.episode_registrations (id, student_id, episode_id, whatsapp_opt_in) VALUES (11, 1, 7, true), (12, 2, 7, false)`);
}
const count = async (t: string) => Number((await c.query(`SELECT count(*) AS n FROM osf.${t}`)).rows[0].n);

describe("OSF copy script", () => {
  it("OSC01 a dry run reports counts and writes nothing", async () => {
    await fakeSource();
    const rep = await copyOsf(c, c, { apply: false, sourceSchema: SRC });
    expect(rep.find((r) => r.table === "episode_registrations")).toMatchObject({ source: 2, targetBefore: 0, inserted: 0 });
    expect(await count("students")).toBe(0);
  });
  it("OSC02 apply copies parents before children; counts match; ids keep going after the highest copied id", async () => {
    await fakeSource();
    const rep = await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    expect(rep.find((r) => r.table === "students")).toMatchObject({ source: 2, inserted: 2, updated: 0 });
    expect(await count("episodes")).toBe(1);
    expect(await count("episode_registrations")).toBe(2);
    const next = await db.osfStudents.create({ data: { email: "c@example.test", full_name: "New" } });
    expect(next.id).toBe(3);
  });
  it("OSC03 running again adds nothing; a changed source row is updated; nothing is deleted", async () => {
    await fakeSource();
    await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    const again = await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    expect(again.every((r) => r.inserted === 0)).toBe(true);
    expect(await count("students")).toBe(2);
    await c.query(`UPDATE ${SRC}.students SET college = 'Gamma' WHERE id = 1`);
    await c.query(`INSERT INTO ${SRC}.episode_registrations (id, student_id, episode_id) VALUES (13, 1, 7)`);
    await c.query(`DELETE FROM ${SRC}.episode_registrations WHERE id = 12`);
    const last = await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    expect(last.find((r) => r.table === "episode_registrations")).toMatchObject({ inserted: 1 });
    expect((await c.query(`SELECT college FROM osf.students WHERE id = 1`)).rows[0].college).toBe("Gamma");
    expect(await count("episode_registrations")).toBe(3); // the removed source row stays in the archive
  });
  it("OSC04 admins are never copied and the order respects every foreign key", async () => {
    expect(COPY_ORDER).not.toContain("admins" as never);
    expect(COPY_ORDER).not.toContain("admin_login_attempts" as never);
    const fks = (await c.query(`SELECT cl.relname AS child, pl.relname AS parent FROM pg_constraint k JOIN pg_class cl ON cl.oid = k.conrelid JOIN pg_class pl ON pl.oid = k.confrelid JOIN pg_namespace n ON n.oid = cl.relnamespace WHERE k.contype = 'f' AND n.nspname = 'osf'`)).rows as { child: string; parent: string }[];
    expect(fks.length).toBeGreaterThan(5);
    for (const f of fks) expect(COPY_ORDER.indexOf(f.parent as never), `${f.parent} before ${f.child}`).toBeLessThan(COPY_ORDER.indexOf(f.child as never));
  });
  it("OSC05 prune removes archive rows the source does not have, only when asked, and reports them in a dry run", async () => {
    await fakeSource();
    await copyOsf(c, c, { apply: true, sourceSchema: SRC }); // archive now has everything
    await c.query(`INSERT INTO osf.students (id, email, full_name) VALUES (500, 'stale@example.test', 'From the wrong database')`);
    await c.query(`INSERT INTO osf.episode_registrations (id, student_id, episode_id) VALUES (900, 500, 7)`);
    // without the flag nothing is removed
    const plain = await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    expect(plain.every((r) => !r.pruned)).toBe(true);
    expect(await count("students")).toBe(3);
    // a dry run with the flag only counts
    const dry = await copyOsf(c, c, { apply: false, prune: true, sourceSchema: SRC });
    expect(dry.find((r) => r.table === "students")).toMatchObject({ pruned: 1 });
    expect(dry.find((r) => r.table === "episode_registrations")).toMatchObject({ pruned: 1 });
    expect(await count("students")).toBe(3);
    // apply removes the child first, then the parent, and keeps everything the source has
    const done = await copyOsf(c, c, { apply: true, prune: true, sourceSchema: SRC });
    expect(done.find((r) => r.table === "students")).toMatchObject({ pruned: 1 });
    expect(done.find((r) => r.table === "students")).toMatchObject({ targetBefore: 3 });
    expect(await count("students")).toBe(2);
    expect(await count("episode_registrations")).toBe(2);
    expect((await c.query(`SELECT 1 FROM osf.students WHERE id = 500`)).rowCount).toBe(0);
  });
  it("OSC06 a column the source does not have (certificate title) is never overwritten by a re-copy", async () => {
    await fakeSource();
    await c.query(`ALTER TABLE ${SRC}.episodes DROP COLUMN certificate_title`); // Neon has no such column
    await copyOsf(c, c, { apply: true, sourceSchema: SRC });
    await c.query(`UPDATE osf.episodes SET certificate_title = 'Git for Teams' WHERE id = 7`);
    await c.query(`UPDATE ${SRC}.episodes SET title = 'Intro (renamed)' WHERE id = 7`);
    await copyOsf(c, c, { apply: true, sourceSchema: SRC }); // the final pull on 25 Dec
    const row = (await c.query(`SELECT title, certificate_title FROM osf.episodes WHERE id = 7`)).rows[0];
    expect(row).toEqual({ title: "Intro (renamed)", certificate_title: "Git for Teams" });
  });
  it("OSC07 beta mode copies only the content tables: registrations are not touched and One's own registration survives", async () => {
    await fakeSource();
    await copyOsf(c, c, { apply: true, sourceSchema: SRC, tables: CONTENT_TABLES });
    expect(await count("students")).toBe(2);
    expect(await count("episodes")).toBe(1);
    expect(await count("episode_registrations")).toBe(0);
    await c.query("INSERT INTO osf.episode_registrations (id, student_id, episode_id) VALUES (500, 1, 7)"); // a beta student registered in One
    const rep = await copyOsf(c, c, { apply: true, prune: true, sourceSchema: SRC, tables: CONTENT_TABLES });
    expect(rep.map((r) => r.table)).toEqual(["domains", "site_settings", "speakers", "students", "episodes", "episode_speakers", "tips"]);
    expect(await count("episode_registrations")).toBe(1);
  });
});
