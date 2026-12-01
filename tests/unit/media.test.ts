import { describe, it, expect } from "vitest";
import { IMAGE_KINDS, sniffImage } from "../../src/lib/media";

const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20)]);
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20)]);
const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.from([1, 0, 0, 0]), Buffer.from("WEBP"), Buffer.alloc(10)]);

describe("image types and shapes (DC-041, DC-044)", () => {
  it("MED01 the real file type is read from the first bytes, not the name", () => {
    expect(sniffImage(png)).toBe("png");
    expect(sniffImage(jpg)).toBe("jpeg");
    expect(sniffImage(webp)).toBe("webp");
    expect(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(sniffImage(Buffer.from("GIF89a....."))).toBeNull();
    expect(sniffImage(Buffer.alloc(3))).toBeNull();
  });
  it("MED02 each picture kind has the OSF shape: profile square, banners 16:9", () => {
    expect(IMAGE_KINDS.profile).toMatchObject({ width: 800, height: 800 });
    expect(IMAGE_KINDS.cover).toMatchObject({ width: 1600, height: 900 });
    expect(IMAGE_KINDS.past_cover).toMatchObject({ width: 1600, height: 900 });
  });
});

import { cropOutputSize } from "../../src/lib/media";
describe("crop output", () => {
  it("MED10 the cropped area is kept at its size unless it is larger than 2000 px, then scaled down with the same shape", () => {
    expect(cropOutputSize({ width: 800, height: 450 })).toEqual({ width: 800, height: 450 });
    expect(cropOutputSize({ width: 4000, height: 2250 })).toEqual({ width: 2000, height: 1125 });
    expect(cropOutputSize({ width: 3000, height: 3000 })).toEqual({ width: 2000, height: 2000 });
    expect(cropOutputSize({ width: 0.4, height: 0.4 })).toEqual({ width: 1, height: 1 });
  });
});
