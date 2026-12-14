import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";

// DC-322: the phone app's icon is the owner's final DOS Club ONE pack (folder DOS-Club-ONE-Final-App-Icons).
const MOBILE = "mobile";
const IOS = `${MOBILE}/ios/Runner/Assets.xcassets/AppIcon.appiconset`;
const RES = `${MOBILE}/android/app/src/main/res`;

/** Width, height and colour type from a PNG's header (2 = RGB, 6 = RGBA). */
function png(path: string) {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString()).toBe("PNG");
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), colour: b[25] };
}

describe("app icon", () => {
  it("iPhone: one 1024 icon with no transparency, named in Contents.json", () => {
    const { images } = JSON.parse(readFileSync(`${IOS}/Contents.json`, "utf8")) as { images: { filename: string; size: string }[] };
    expect(images).toHaveLength(1);
    expect(images[0]!.size).toBe("1024x1024");
    const p = png(`${IOS}/${images[0]!.filename}`);
    expect([p.w, p.h]).toEqual([1024, 1024]);
    expect(p.colour).toBe(2);
  });

  it("Android: legacy 48 dp and adaptive 108 dp icons in every density", () => {
    const scale = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
    for (const [d, f] of Object.entries(scale)) {
      const l = png(`${RES}/mipmap-${d}/dos_one_launcher.png`);
      expect([l.w, l.h], `${d} launcher`).toEqual([48 * f, 48 * f]);
      const fg = png(`${RES}/mipmap-${d}/dos_one_foreground.png`);
      expect([fg.w, fg.h], `${d} foreground`).toEqual([108 * f, 108 * f]);
    }
    expect(readFileSync(`${RES}/mipmap-anydpi-v26/dos_one_launcher.xml`, "utf8")).toContain("@mipmap/dos_one_foreground");
  });

  it("Android manifest uses the new icon and the name DOS Club ONE; iPhone shows the same name", () => {
    const m = readFileSync(`${MOBILE}/android/app/src/main/AndroidManifest.xml`, "utf8");
    expect(m).toContain('android:icon="@mipmap/dos_one_launcher"');
    expect(m).toContain('android:label="DOS Club ONE"');
    expect(m).not.toContain("@mipmap/ic_launcher");
    expect(readFileSync(`${MOBILE}/ios/Runner/Info.plist`, "utf8")).toMatch(/<key>CFBundleDisplayName<\/key>\s*<string>DOS Club ONE<\/string>/);
  });

  it("keeps the Google Play 512 image for the store listing", () => {
    expect(existsSync(`${MOBILE}/assets/icon/DOS-Club-ONE-Google-Play-512.png`)).toBe(true);
    const p = png(`${MOBILE}/assets/icon/DOS-Club-ONE-Google-Play-512.png`);
    expect([p.w, p.h]).toEqual([512, 512]);
  });
});
