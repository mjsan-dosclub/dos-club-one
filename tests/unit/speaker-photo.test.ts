import { describe, expect, it } from "vitest";
import { speakerPhotoSrc, storedPhotoSrc } from "@/lib/speaker-photo";

describe("speaker picture address", () => {
  it("SPP-01 https as is; OSF and storage paths joined to their host; anything else none", () => {
    expect(speakerPhotoSrc("https://x.example.test/a.webp")).toBe("https://x.example.test/a.webp");
    expect(speakerPhotoSrc("/api/speakers/9/photo?v=1")).toBe("https://open-source-friday.onrender.com/api/speakers/9/photo?v=1");
    expect(speakerPhotoSrc("/storage/v1/object/public/b/f.webp", "https://p.supabase.example.test/")).toBe("https://p.supabase.example.test/storage/v1/object/public/b/f.webp");
    expect(speakerPhotoSrc("/storage/v1/object/public/b/f.webp")).toBeNull();
    expect(speakerPhotoSrc("data:image/webp;base64,AAAA")).toBeNull(); // stored picture (DC-116): lists use the OSF route by id
    expect(storedPhotoSrc("data:image/webp;base64,AAAA", 7, new Date(5))).toMatch(/\/api\/speakers\/7\/photo\?v=5$/); // fresh version: a new upload shows at once
    expect(storedPhotoSrc("https://x.example.test/a.png", 7, new Date(5))).toBeNull();
    for (const bad of [null, undefined, "", "  ", "http://x.example.test/a.jpg", "javascript:alert(1)", "/api/speakers/9/photo?v=1&x=<", "/api/other"]) expect(speakerPhotoSrc(bad)).toBeNull();
  });
});
