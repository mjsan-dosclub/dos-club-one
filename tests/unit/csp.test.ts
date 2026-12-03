import { describe, it, expect, afterEach } from "vitest";
import { buildCsp } from "../../src/lib/csp";

const saved = process.env.SUPABASE_URL;
afterEach(() => { if (saved === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = saved; });

describe("content security policy", () => {
  it("MED08 pictures may load from our own storage host only, and only over https", () => {
    delete process.env.SUPABASE_URL;
    expect(buildCsp("n")).toContain("img-src 'self' blob: data: https://open-source-friday.onrender.com;");
    process.env.SUPABASE_URL = "https://proj.supabase.co/";
    expect(buildCsp("n")).toContain("img-src 'self' blob: data: https://proj.supabase.co https://open-source-friday.onrender.com;");
    process.env.SUPABASE_URL = "http://insecure.test";
    expect(buildCsp("n")).not.toContain("insecure.test");
    expect(buildCsp("n")).toContain("default-src 'self'");
  });
});
