import { afterAll } from "vitest";
import { db } from "@/lib/db";

// Tests behave like the live site unless a test passes its own flags (the environment guard, DC-051, treats an unknown environment as not live).
process.env.ONE_ENV ??= "production";

afterAll(async () => {
  await db.$disconnect();
});
