import { describe, it, expect, vi, afterEach } from "vitest";

const saved = process.env.DATABASE_URL;
afterEach(() => { if (saved === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = saved; vi.resetModules(); });

describe("the database client loads lazily (DC-228)", () => {
  it("DBL-01 importing the client without DATABASE_URL does not throw (a build needs no database); the first use does, with the same message", async () => {
    delete process.env.DATABASE_URL;
    vi.resetModules();
    const { db } = await import("@/lib/db");
    expect(db).toBeTruthy();
    expect(() => db.member).toThrow("DATABASE_URL is not set");
  });

  it("DBL-02 with DATABASE_URL set it is the same client on every use and its methods still work", async () => {
    vi.resetModules();
    const { db } = await import("@/lib/db");
    expect(db.member).toBe(db.member);
    expect(await db.$queryRaw`select 1 as one`).toEqual([{ one: 1 }]);
  });
});
