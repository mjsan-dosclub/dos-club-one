import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { updateAdmin } from "@/server/admins";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const as = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });

beforeEach(async () => { await resetData(); });

describe("A Super Admin changing their own account (DC-250)", () => {
  it("ASC01 may change their own role or deactivate themselves while another active Super Admin exists; the last one is still protected", async () => {
    const a = (await makeAdmin("SUPER_ADMIN")).admin;
    await expect(updateAdmin(a.id, { role: "ADMIN" }, as(a), {})).rejects.toMatchObject({ status: 400 }); // the only Super Admin
    const b = (await makeAdmin("SUPER_ADMIN")).admin;
    await updateAdmin(a.id, { role: "ADMIN" }, as(a), {});
    expect((await db.adminUser.findUniqueOrThrow({ where: { id: a.id } })).role).toBe("ADMIN");
    await expect(updateAdmin(b.id, { isActive: false }, as(b), {})).rejects.toMatchObject({ status: 400 }); // b is now the last
  });
});
