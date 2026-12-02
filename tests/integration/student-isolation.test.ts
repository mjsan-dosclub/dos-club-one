import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as adminQueryPOST } from "@/app/api/students/query/route";
import { POST as adminBulkDelete } from "@/app/api/students/bulk/delete/route";
import { GET as adminsGET } from "@/app/api/admins/route";
import { GET as profileGET } from "@/app/api/student/me/profile/route";
import { bulkStudents, call, resetData, seedMasters, signedIn, studentCookie } from "../helpers";

beforeEach(async () => {
  await resetData();
  await bulkStudents(await seedMasters(), 3);
});

describe("student and admin sessions stay apart", () => {
  it("STA-09 a One student session can't reach admin APIs, and an admin session can't reach student APIs", async () => {
    const id = (await db.student.findFirstOrThrow()).id;
    const cookie = await studentCookie(id);
    const asAdminCookie = cookie.replace("dos_member_session=", "dos_session=");
    for (const r of [
      await call(adminQueryPOST, { body: {}, cookie }),
      await call(adminQueryPOST, { body: {}, cookie: asAdminCookie }),
      await call(adminBulkDelete, { body: { selection: { mode: "ids", ids: ["00000000-0000-4000-8000-000000000000"] } }, cookie }),
      await call(adminsGET, { cookie }),
    ])
      expect(r.status).toBe(401);
    expect((await call(profileGET, { cookie })).status).toBe(200);
    const admin = await signedIn("SUPER_ADMIN");
    expect((await call(profileGET, { cookie: admin.cookie })).status).toBe(401);
  });
});
