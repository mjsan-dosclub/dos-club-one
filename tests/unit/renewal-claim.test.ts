import { describe, it, expect } from "vitest";
import { claimSchema, idCardProblem, ID_CARD_MAX_BYTES } from "@/lib/validation/renewal";

const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2]);

describe("master's claim input (DC-161, DC-162)", () => {
  it("REN-17 the ID card must be a JPG by extension, MIME type and first bytes, at most 2 MB, and not empty", () => {
    expect(idCardProblem({ name: "meena-id-card.jpg", mime: "image/jpeg", bytes: JPG })).toBeNull();
    expect(idCardProblem({ name: "card.JPEG", mime: "image/jpeg", bytes: JPG })).toBeNull();
    expect(idCardProblem({ name: "card.png", mime: "image/jpeg", bytes: JPG })).toMatch(/JPG/);
    expect(idCardProblem({ name: "card.jpg", mime: "image/png", bytes: JPG })).toMatch(/JPG/);
    expect(idCardProblem({ name: "card.jpg", mime: "image/jpeg", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) })).toMatch(/JPG/); // a PNG renamed
    expect(idCardProblem({ name: "card.jpg", mime: "image/jpeg", bytes: new Uint8Array(0) })).toMatch(/Choose/);
    const big = new Uint8Array(ID_CARD_MAX_BYTES + 1); big.set(JPG);
    expect(idCardProblem({ name: "card.jpg", mime: "image/jpeg", bytes: big })).toMatch(/2 MB/);
    const edge = new Uint8Array(ID_CARD_MAX_BYTES); edge.set(JPG);
    expect(idCardProblem({ name: "card.jpg", mime: "image/jpeg", bytes: edge })).toBeNull();
  });
  it("REN-18 a degree level is required and must be one of the list", () => {
    expect(claimSchema.safeParse({ degreeLevel: "Master's" }).success).toBe(true);
    expect(claimSchema.safeParse({ degreeLevel: "" }).success).toBe(false);
    expect(claimSchema.safeParse({}).success).toBe(false);
  });
});
