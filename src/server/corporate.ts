import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { gatewayCharge } from "@/lib/renewal";
import { corporateSchema, type CorporateInput } from "@/lib/validation/osf-email";
import { audit } from "./audit";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { corporatePaymentConfirmation, emailAssets } from "./email/templates";
import { formatDay } from "@/lib/format-time";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { hookValid } from "./signed-hook";

// A company's supporting-membership payment reported by the OSF site (DC-231, brief section 4). One records it and sends the payer a confirmation
// and the club a copy. Same pattern as the joining report: signed body, the payment reference is the idempotency key.
export type CorporateDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; flags?: RuntimeFlags; origin?: string };

export async function handleCorporateHook(i: { rawBody: string; signature: string | null; secret: string | undefined }, deps: CorporateDeps = {}): Promise<{ status: number; body: { ok: boolean; error?: string } }> {
  if (!i.secret) return { status: 503, body: { ok: false, error: "Corporate reports are not set up." } };
  if (!hookValid(i.secret, i.rawBody, i.signature)) return { status: 401, body: { ok: false, error: "Bad signature." } };
  let json: unknown;
  try { json = JSON.parse(i.rawBody); } catch { return { status: 400, body: { ok: false, error: "Not JSON." } }; }
  const v = corporateSchema.safeParse(json);
  if (!v.success) return { status: 400, body: { ok: false, error: "Invalid report." } };
  await registerCorporate(v.data, deps);
  return { status: 200, body: { ok: true } };
}

export async function registerCorporate(d: CorporateInput, deps: CorporateDeps = {}): Promise<void> {
  const settings = await db.billingSettings.findUniqueOrThrow({ where: { id: 1 }, select: { corporatePrice: true, gatewayPercent: true, gatewayEnabled: true, contactEmail: true } });
  try {
    await db.$transaction(async (tx) => {
      const row = await tx.corporatePayment.create({ data: { paymentRef: d.paymentRef, company: d.company, contact: d.contact, email: d.email, mobile: d.mobile, gstin: d.gstin ?? null, price: d.price, gatewayCharge: d.gatewayCharge, amountRupees: d.amountRupees, paidOn: new Date(`${d.paidOn}T00:00:00Z`) } });
      // The report is kept as sent. A price or total that differs from One's rate card is flagged for a Super Admin, never refused: the company has paid.
      const expectedCharge = settings.gatewayEnabled ? gatewayCharge(settings.corporatePrice, Number(settings.gatewayPercent)) : 0;
      if (d.price !== settings.corporatePrice || Math.abs(d.gatewayCharge - expectedCharge) > 0.01 || Math.abs(d.amountRupees - (d.price + d.gatewayCharge)) > 0.01)
        await audit(tx, { actorId: null, action: "corporate.amount_flagged", entity: "corporate_payment", entityId: row.id, after: { paymentRef: d.paymentRef, price: d.price, gatewayCharge: d.gatewayCharge, amountRupees: d.amountRupees, expectedPrice: settings.corporatePrice, expectedCharge } });
      await audit(tx, { actorId: null, action: "corporate.paid", entity: "corporate_payment", entityId: row.id, after: { paymentRef: d.paymentRef, amountRupees: d.amountRupees } });
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return; // the same report again: nothing changes, nothing is sent
    throw e;
  }

  // After it is saved. A failed send never undoes the record. Off the live site only addresses on the test list get email (DC-051).
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const facts = { company: d.company, contact: d.contact, gstin: d.gstin, price: d.price, gatewayCharge: d.gatewayCharge, amountRupees: d.amountRupees, paidOn: `${formatDay(new Date(`${d.paidOn}T00:00:00Z`))} ${d.paidOn.slice(0, 4)}`, paymentRef: d.paymentRef };
  const send = deps.mail ?? sendEmail;
  const flags = deps.flags ?? runtimeFlags();
  const to: { email: string; name?: string; copy: boolean }[] = [{ email: d.email, name: d.contact, copy: false }];
  if (settings.contactEmail) to.push({ email: settings.contactEmail, copy: true });
  else console.warn(`corporate: no club copy sent, Billing settings have no contact email (payment ${d.paymentRef})`);
  for (const t of to) {
    try {
      if (!zoomMayRegister(flags, { email: t.email, isTest: false })) { console.warn(`corporate: email skipped, this environment may not email this address (payment ${d.paymentRef})`); continue; }
      const mail = corporatePaymentConfirmation({ ...facts, clubCopy: t.copy });
      const res = await send({ to: { email: t.email, ...(t.name ? { name: t.name } : {}) }, subject: mail.subject, text: mail.text, html: mail.html, idempotencyKey: `corporate-${t.copy ? "club" : "payer"}-${d.paymentRef}` });
      if (!res.ok) console.warn(`corporate: email not sent, reason ${res.reason} (payment ${d.paymentRef})`);
    } catch (e) {
      console.warn(`corporate: email failed with ${e instanceof Error ? e.name : "an error"} (payment ${d.paymentRef})`);
    }
  }
}
