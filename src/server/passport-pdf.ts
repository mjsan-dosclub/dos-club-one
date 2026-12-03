import "server-only";
import { PDFDocument, StandardFonts, rgb as pdfColor, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { passportCheckUrl, passportFileName } from "@/lib/passport";
import palette from "./passport-palette.json";
import { HttpError } from "./http";
import { getPassport } from "./passport";

// The Passport PDF (board 87): A4, made from live data at the moment of download, with the status and the required sections re-checked then.
// It draws exactly what the page shows (an honest sheet): no minutes, no marks, no Discord, no matching or reports.
const A4 = { w: 595.28, h: 841.89 };
const M = 40;

const colour = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return pdfColor(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
};
const C = { ink: colour(palette.ink), muted: colour(palette.muted), line: colour(palette.line), green: colour(palette.green), blue: colour(palette.blue), wash: colour(palette.wash) };

const longDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");

export async function buildPassportPdf(memberId: string, now = new Date()): Promise<{ bytes: Uint8Array; fileName: string; text: string[] }> {
  const p = await getPassport(memberId, now);
  // Downloads stop when the membership ends, and the required sections must be complete (re-checked now, not trusted from the page).
  if (p.status !== "active") throw new HttpError(403, p.status === "expired" ? "Your chapter has expired. Downloads are paused until you renew." : "This membership is no longer active.");
  if (!p.checklist.every((s) => s.done)) throw new HttpError(409, "Finish the required sections before downloading your passport.");

  const pdf = await PDFDocument.create();
  const fileName = passportFileName(p.passportId);
  pdf.setTitle(fileName.replace(/\.pdf$/, ""));
  pdf.setCreator("DOS Club One");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.Courier);
  const text: string[] = [];
  const chars = new Set(font.getCharacterSet());
  const safe = (s: string) => Array.from(s.replace(/→/g, ">")).map((ch) => (chars.has(ch.codePointAt(0)!) ? ch : "?")).join("");
  const fit = (s: string, f: PDFFont, size: number, width: number) => {
    let t = safe(s);
    while (t.length > 1 && f.widthOfTextAtSize(t, size) > width) t = `${t.slice(0, -2)}…`;
    return t;
  };

  const qr = await pdf.embedPng(await QRCode.toBuffer(passportCheckUrl(p.passportId), { margin: 1, width: 220, type: "png" }));
  const issued = `Issued ${longDate(p.issuedAt)} · Passport ID ${p.passportId}`;
  const footerNote = "Valid only while the membership is active. Scan the QR code to check this passport.";

  let page!: PDFPage;
  let y = 0;
  const startPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    y = A4.h - M;
  };
  const put = (s: string, x: number, size: number, f: PDFFont, color = C.ink, maxWidth = A4.w - M - x) => {
    const t = fit(s, f, size, maxWidth);
    text.push(t);
    page.drawText(t, { x, y, size, font: f, color });
  };
  const need = (h: number) => {
    if (y - h < M + 40) startPage();
  };
  const rule = () => page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.6, color: C.line });

  startPage();
  // ---- identity ----
  put("DOS CLUB PASSPORT", M, 9, mono, C.muted);
  y -= 24;
  put(p.header.name, M, 22, bold, C.ink, 330);
  y -= 18;
  put([p.header.college, [p.header.degree, p.header.department].filter(Boolean).join(" "), p.header.year].filter(Boolean).join(" · "), M, 10, font, C.muted, 340);
  y -= 14;
  put(`Member since ${longDate(p.header.memberSince)}${p.header.validUntil ? ` · Chapter valid until ${longDate(p.header.validUntil)}` : ""}`, M, 10, font, C.muted, 340);
  page.drawImage(qr, { x: A4.w - M - 92, y: A4.h - M - 92, width: 92, height: 92 });
  // contact block: LinkedIn and GitHub always; email and mobile only if the student switched them on
  y -= 22;
  const contact: [string, string][] = [["LinkedIn", p.contact.linkedin ?? ""], ["GitHub", p.contact.github ?? ""]];
  if (p.contact.email.shown) contact.push(["Email", p.contact.email.value]);
  if (p.contact.mobile.shown && p.contact.mobile.value) contact.push(["Mobile", p.contact.mobile.value]);
  for (const [k, v] of contact) {
    put(k, M, 8, mono, C.muted);
    put(v.replace(/^https?:\/\/(www\.)?/, ""), M + 56, 10, font, C.ink, 300);
    y -= 14;
  }
  y = Math.min(y, A4.h - M - 100);
  put(p.passportId, A4.w - M - 100, 7, mono, C.ink, 100);
  y -= 10;
  put("Scan to check this passport", A4.w - M - 100, 6.5, font, C.muted, 100);
  y -= 18;

  // ---- counters ----
  const counters: [number, string][] = [[p.counters.sessions, "Sessions attended"], [p.counters.certificates, "Certificates"], [p.counters.skills, "Skills"], [p.counters.hackathons, "Hackathons"], [p.counters.internships, "Internship"]];
  const cw = (A4.w - 2 * M) / counters.length;
  need(46);
  page.drawRectangle({ x: M, y: y - 38, width: A4.w - 2 * M, height: 44, color: C.wash, borderColor: C.line, borderWidth: 0.6 });
  counters.forEach(([n, label], i) => {
    const x = M + i * cw + 10;
    const save = y;
    y = save - 14;
    put(String(n), x, 15, bold, C.green, cw - 12);
    y -= 14;
    put(label, x, 7.5, font, C.muted, cw - 12);
    y = save;
  });
  y -= 62;

  // ---- tables ----
  const table = (title: string, head: string[], widths: number[], rows: string[][], note?: string) => {
    need(40);
    put(title, M, 12, bold, C.ink);
    y -= 8;
    rule();
    y -= 13;
    let x = M;
    head.forEach((h, i) => { put(h.toUpperCase(), x, 7, mono, C.muted, widths[i]! - 6); x += widths[i]!; });
    y -= 12;
    if (rows.length === 0) {
      put("Nothing here yet.", M, 9, font, C.muted);
      y -= 14;
    }
    for (const r of rows) {
      need(18);
      x = M;
      r.forEach((c, i) => { put(c, x, 9, i === 0 ? bold : font, C.ink, widths[i]! - 8); x += widths[i]!; });
      y -= 14;
    }
    if (note) {
      need(24);
      put(note, M, 7.5, font, C.muted);
      y -= 12;
    }
    y -= 10;
  };
  const W = A4.w - 2 * M;
  table("Sessions", ["Session", "Date", "Status"], [W * 0.58, W * 0.22, W * 0.2], p.sessions.map((s) => [s.title, longDate(s.date), s.status]), "Only sessions attended for 40 minutes or more, the same rule as the certificate. Learning exposure, not proof of a skill.");
  table("Skills", ["Skill", "Label", "Source"], [W * 0.34, W * 0.28, W * 0.38], p.skills.map((s) => [s.name, s.label, s.source]));
  table("Certificates", ["Certificate ID", "Session", "Speaker"], [W * 0.28, W * 0.32, W * 0.4], p.certificates.map((c) => [c.certificateId, c.session, c.speaker]));
  table("Hackathons", ["Hackathon", "Role", "Date"], [W * 0.46, W * 0.36, W * 0.18], p.hackathons.map((h) => [h.title, h.role, h.date ?? ""]));
  table("Internships", ["Internship", "Programme", "Period"], [W * 0.4, W * 0.26, W * 0.34], p.internships.map((i) => [i.title, i.programme, i.period]));

  // ---- footer on every page: issue date, ID and the check address ----
  for (const pg of pdf.getPages()) {
    pg.drawLine({ start: { x: M, y: M + 26 }, end: { x: A4.w - M, y: M + 26 }, thickness: 0.6, color: C.line });
    for (const [s, dy, f, size, col] of [[issued, 14, bold, 8, C.ink], [`${footerNote} ${passportCheckUrl(p.passportId)}`, 4, font, 6.5, C.muted]] as const) {
      const t = fit(s, f, size, A4.w - 2 * M);
      text.push(t);
      pg.drawText(t, { x: M, y: M + dy, size, font: f, color: col });
    }
  }
  return { bytes: await pdf.save(), fileName, text };
}
