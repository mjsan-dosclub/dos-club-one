import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import { verifySvixSignature } from "../../src/server/email/svix";

// Published test vector from the Svix docs (docs.svix.com/receiving/verifying-payloads/how-manual, "Example signatures").
// The docs warn the timestamp is old, so `now` is set to the timestamp. The secret is the docs' own sample value.
const V = {
  secret: ["whsec", "plJ3nmyCDGBKInavdOK15jsl"].join("_"),
  body: '{"event_type":"ping","data":{"success":true}}',
  id: "msg_loFOjxBNrRLzqYUf",
  timestamp: "1731705121",
  signature: "v1,rAvfW3dJ/X/qxhsaXPOyyCGmRKsaKWcsNccKXlIktD0=",
};
const base = { id: V.id, timestamp: V.timestamp, signature: V.signature, body: V.body, secret: V.secret, nowSeconds: 1731705121 };

describe("Svix webhook signature (used by Resend webhooks, DC-017)", () => {
  it("WHK01 accepts the signature from the Svix docs' own test vector", () => {
    expect(verifySvixSignature(base)).toBe(true);
  });
  it("WHK02 rejects a changed body, id or timestamp", () => {
    expect(verifySvixSignature({ ...base, body: V.body.replace("true", "false") })).toBe(false);
    expect(verifySvixSignature({ ...base, id: "msg_other" })).toBe(false);
    expect(verifySvixSignature({ ...base, timestamp: "1731705122" })).toBe(false);
  });
  it("WHK03 rejects a wrong or malformed signature and a wrong secret", () => {
    expect(verifySvixSignature({ ...base, signature: "v1,AAAA" })).toBe(false);
    expect(verifySvixSignature({ ...base, signature: V.signature.replace("v1,", "") })).toBe(false);
    expect(verifySvixSignature({ ...base, signature: "" })).toBe(false);
    expect(verifySvixSignature({ ...base, secret: ["whsec", "bm90LXRoZS1yaWdodC1zZWNyZXQ="].join("_") })).toBe(false);
    expect(verifySvixSignature({ ...base, secret: "no-prefix" })).toBe(false);
    expect(verifySvixSignature({ ...base, secret: "" })).toBe(false);
  });
  it("WHK04 a list of signatures works: any valid v1 entry passes, other versions are ignored", () => {
    expect(verifySvixSignature({ ...base, signature: `v1,wrong+wrong+wrong+wrong+wrong+wrong+wrong= ${V.signature}` })).toBe(true);
    expect(verifySvixSignature({ ...base, signature: `v2,${V.signature.slice(3)}` })).toBe(false);
  });
  it("WHK05 rejects an old or far-future timestamp, replay protection by clock (5 minutes, provisional)", () => {
    expect(verifySvixSignature({ ...base, nowSeconds: 1731705121 + 299 })).toBe(true);
    expect(verifySvixSignature({ ...base, nowSeconds: 1731705121 + 301 })).toBe(false);
    expect(verifySvixSignature({ ...base, nowSeconds: 1731705121 - 301 })).toBe(false);
    expect(verifySvixSignature({ ...base, timestamp: "not-a-number" })).toBe(false);
  });
  it("WHK06 signs exactly 'id.timestamp.body' with the base64-decoded key (cross-checked with a second implementation)", () => {
    const key = Buffer.from(V.secret.split("_")[1]!, "base64");
    const expected = createHmac("sha256", key).update(`${V.id}.${V.timestamp}.${V.body}`).digest("base64");
    expect(`v1,${expected}`).toBe(V.signature);
  });
});
