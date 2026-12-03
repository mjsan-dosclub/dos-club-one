import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { listFavourites, toggleFavourite } from "@/server/admin-favourites";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });

beforeEach(async () => { await resetData(); await db.adminFavourite.deleteMany(); });

describe("Sidebar favourites (DC-090)", () => {
  it("FAV-01 pin and unpin keep each admin's own list, in the order pinned", async () => {
    const a = sess((await makeAdmin("SUPER_ADMIN")).admin), b = sess((await makeAdmin("SUPER_ADMIN")).admin);
    expect(await toggleFavourite(a, "/announcements")).toBe(true);
    expect(await toggleFavourite(a, "/platform/certificates")).toBe(true);
    expect(await toggleFavourite(b, "/insights")).toBe(true);
    expect(await listFavourites(a.id)).toEqual(["/announcements", "/platform/certificates"]);
    expect(await listFavourites(b.id)).toEqual(["/insights"]);
    expect(await toggleFavourite(a, "/announcements")).toBe(false);
    expect(await listFavourites(a.id)).toEqual(["/platform/certificates"]);
  });
  it("FAV-02 only real menu entries can be pinned, and only by a Super Admin", async () => {
    const a = sess((await makeAdmin("SUPER_ADMIN")).admin);
    await expect(toggleFavourite(a, "/not-in-the-menu")).rejects.toMatchObject({ status: 400 });
    await expect(toggleFavourite(a, "https://evil.example.test")).rejects.toMatchObject({ status: 400 });
    await expect(toggleFavourite(sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN"), "/insights")).rejects.toMatchObject({ status: 403 });
    expect(await db.adminFavourite.count()).toBe(0);
  });
  it("FAV-03 an entry that left the menu is not listed", async () => {
    const a = sess((await makeAdmin("SUPER_ADMIN")).admin);
    await db.adminFavourite.create({ data: { adminId: a.id, href: "/gone" } });
    await toggleFavourite(a, "/insights");
    expect(await listFavourites(a.id)).toEqual(["/insights"]);
  });
});
