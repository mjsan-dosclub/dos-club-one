// DOS Club ONE emails. Table layout, inline styles, no remote images (they are blocked by default in many clients).
// Colours come from palette.json, which mirrors src/styles/tokens.css (guard test GRD-13). Copy is DRAFT until the owner approves it.
import palette from "./palette.json";

const P = palette;
const FONT = "'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "'JetBrains Mono','SFMono-Regular',Menlo,Consolas,monospace";

/** Logo image used in the email header. Default: the public asset on this app's origin (APP_ORIGIN must be https in production).
 *  Mail clients load remote images only from absolute https URLs. Set `emailAssets.logoUrl` to override (preview uses a data URI). */
export const emailAssets: { logoUrl?: string } = {};
export const LOGO_PATH = "/brand/dos-club-logo.png";
function logoSrc(): string | null {
  if (emailAssets.logoUrl) return emailAssets.logoUrl;
  const o = process.env.APP_ORIGIN;
  return o && o.startsWith("https://") ? `${o.replace(/\/$/, "")}${LOGO_PATH}` : null;
}
function brandMark(): string {
  const src = logoSrc();
  const img = src ? `<td style="padding-right:14px"><img src="${esc(src)}" width="161" height="48" alt="Descience Open Source Club" style="display:block;border:0;outline:none;width:161px;height:48px"></td>` : `<td style="font:700 20px/1 ${FONT};color:${P.deep};letter-spacing:-.01em;padding-right:10px">DOS Club</td>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr>${img}<td><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:${P.deep};font:700 11px/1 ${MONO};letter-spacing:.16em;color:${P.surface}">ONE</span></td></tr></table>`;
}

export type Email = { subject: string; preheader: string; html: string; text: string };

export function esc(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
/** Only https links go into an email (no javascript:, data: or plain http). */
export function safeUrl(u: string): string {
  const url = new URL(u);
  // https only. The one exception is a local development address (never in production), so invite emails can be tried on this machine.
  const local = process.env.NODE_ENV !== "production" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new Error("Email links must be https");
  return url.toString();
}

type Row = { label: string; value: string };
type Block = { eyebrow?: string; title: string; lead: string; rows?: Row[]; benefits?: Row[]; cta?: { label: string; url: string }; notes: string[]; footnote?: string; hero?: boolean; links?: { heading: string; items: [string, string][] } };

function button(label: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px"><tr><td align="center" bgcolor="${P.accentDark}" style="border-radius:999px;background:${P.accentDark}"><a href="${esc(url)}" style="display:inline-block;padding:15px 34px;font:600 16px/1 ${FONT};color:${P.surface};text-decoration:none;border-radius:999px">${esc(label)}</a></td></tr></table>`;
}

function rowsTable(rows: Row[]) {
  const tr = rows.map((r, i) => `<tr><td style="padding:12px 18px;${i ? `border-top:1px solid ${P.bgSoft};` : ""}font:500 12px/1.3 ${FONT};letter-spacing:.08em;text-transform:uppercase;color:${P.textMuted};width:38%">${esc(r.label)}</td><td style="padding:12px 18px;${i ? `border-top:1px solid ${P.bgSoft};` : ""}font:600 15px/1.4 ${FONT};color:${P.text}">${esc(r.value)}</td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;background:${P.bg};border-radius:16px;border-left:4px solid ${P.accent}">${tr}</table>`;
}

function benefitsTable(items: Row[]) {
  const tr = items.map((b) => `<tr><td width="30" valign="top" style="padding:10px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="22" height="22" bgcolor="${P.primaryDark}" style="border-radius:11px;background:${P.primaryDark};color:${P.surface};font:700 13px/22px ${FONT}">&#10003;</td></tr></table></td><td style="padding:10px 0;font:400 15px/1.5 ${FONT};color:${P.text}"><strong style="font-weight:600">${esc(b.label)}</strong><br><span style="color:${P.textMuted}">${esc(b.value)}</span></td></tr>`).join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0">${tr}</table>`;
}

function layout(b: Block, preheader: string): string {
  const hero = b.hero
    ? `<tr><td bgcolor="${P.deep}" style="background:${P.deep};padding:42px 40px 38px;border-radius:0">
        ${b.eyebrow ? `<div style="font:600 12px/1 ${MONO};letter-spacing:.18em;text-transform:uppercase;color:${P.primarySoft};margin-bottom:16px">${esc(b.eyebrow)}</div>` : ""}
        <div style="font:700 34px/1.15 ${FONT};color:${P.surface};letter-spacing:-.01em">${esc(b.title)}</div>
        <div style="font:400 17px/1.55 ${FONT};color:${P.bgSoft};margin-top:14px">${esc(b.lead)}</div></td></tr>`
    : `<tr><td style="padding:38px 40px 0">
        ${b.eyebrow ? `<div style="font:600 12px/1 ${MONO};letter-spacing:.18em;text-transform:uppercase;color:${P.accentDark};margin-bottom:14px">${esc(b.eyebrow)}</div>` : ""}
        <div style="font:700 27px/1.2 ${FONT};color:${P.deep};letter-spacing:-.01em">${esc(b.title)}</div>
        <div style="font:400 16px/1.6 ${FONT};color:${P.text};margin-top:12px">${esc(b.lead)}</div></td></tr>`;
  const notes = b.notes.map((n) => `<div style="font:400 13px/1.6 ${FONT};color:${P.textMuted};margin-top:8px">${esc(n)}</div>`).join("");
  const links = b.links ? `<div style="font:600 15px/1.4 ${FONT};color:${P.deep};margin-top:22px">${esc(b.links.heading)}</div><div style="font:400 13px/2 ${FONT};margin-top:6px">${b.links.items.map(([n, u]) => `<a href="${esc(safeUrl(u))}" style="color:${P.accentDark};text-decoration:underline;white-space:nowrap">${esc(n)}</a>`).join(" &middot; ")}</div>` : "";
  const fallback = b.cta ? `<div style="font:400 12px/1.6 ${FONT};color:${P.textMuted};margin-top:10px;word-break:break-all">If the button does not work, copy this address into your browser:<br><span style="font-family:${MONO};color:${P.accentDark}">${esc(b.cta.url)}</span></div>` : "";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(b.title)}</title></head>
<body style="margin:0;padding:0;background:${P.bg}"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${P.bg}">${esc(preheader)}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${P.bg}" style="background:${P.bg}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 6px 16px">${brandMark()}</td></tr>
<tr><td style="border-radius:24px;overflow:hidden;background:${P.surface};box-shadow:0 18px 50px ${P.deep}1F"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td height="5" bgcolor="${P.accent}" style="height:5px;line-height:5px;font-size:0;background:${P.accent};background-image:linear-gradient(90deg,${P.accent},${P.primary})">&nbsp;</td></tr>
${hero}
<tr><td style="padding:${b.hero ? "30px" : "6px"} 40px 40px">
${b.rows ? rowsTable(b.rows) : ""}${b.benefits ? benefitsTable(b.benefits) : ""}${b.cta ? button(b.cta.label, b.cta.url) : ""}${fallback}
<div style="border-top:1px solid ${P.bgSoft};margin-top:26px;padding-top:6px">${notes}</div>${links}
${b.footnote ? `<div style="font:400 12px/1.6 ${FONT};color:${P.textMuted};margin-top:14px">${esc(b.footnote)}</div>` : ""}
</td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 20px 0;font:400 12px/1.7 ${FONT};color:${P.textMuted}">DOS Club ONE &middot; Descience Open Source Club<br>Open Source Friday, Skills, Hackathons and Talent in one place.<br>We never ask for your password or payment details by email.</td></tr>
</table></td></tr></table></body></html>`;
}

function text(b: Block, preheader: string): string {
  const parts = [b.title, "", b.lead, ""];
  for (const r of [...(b.rows ?? []), ...(b.benefits ?? [])]) parts.push(`${r.label}: ${r.value}`);
  if (b.rows || b.benefits) parts.push("");
  if (b.cta) parts.push(`${b.cta.label}: ${b.cta.url}`, "");
  parts.push(...b.notes, "");
  if (b.links) parts.push(b.links.heading, ...b.links.items.map(([n, u]) => `${n}: ${u}`), "");
  if (b.footnote) parts.push(b.footnote, "");
  parts.push("DOS Club ONE, Descience Open Source Club", "We never ask for your password or payment details by email.");
  void preheader;
  return parts.join("\n");
}

function make(subject: string, preheader: string, b: Block): Email {
  if (b.cta) b.cta.url = safeUrl(b.cta.url);
  return { subject, preheader, html: layout(b, preheader), text: text(b, preheader) };
}

const BENEFITS: Row[] = [
  { label: "Open Source Friday", value: "Live sessions with a personal join link, attendance and a certificate for each session you complete." },
  { label: "Your skills profile", value: "A career plan built on your target role, with nudges when something new fits you." },
  { label: "Hackathons and internships", value: "Opportunities matched to your skills, in one place." },
];
const PERSONAL = (days: number) => `This link is personal to you. It works once and expires in ${days} days. Please do not forward it.`;
const NOT_YOU = "Did not expect this email? You can ignore it. Nothing happens unless you open the link.";

export function studentInvite(p: { firstName: string; chapterName: string; inviteUrl: string; expiresInDays?: number }): Email {
  const d = p.expiresInDays ?? 14;
  return make(`${p.firstName}, your seat at DOS Club ONE is ready`, `You have been accepted through ${p.chapterName}. Claim your seat.`, {
    hero: true, eyebrow: "You are in",
    title: `Welcome to DOS Club ONE, ${p.firstName}.`,
    lead: `${p.chapterName} has reserved a seat for you. Claim it with Google, Microsoft or GitHub. No new password to remember.`,
    rows: [{ label: "Chapter", value: p.chapterName }, { label: "Access", value: "52 weeks" }],
    benefits: BENEFITS, cta: { label: "Claim your seat", url: p.inviteUrl }, notes: [PERSONAL(d), NOT_YOU],
  });
}

export function paidWelcome(p: { firstName: string; inviteUrl: string; receiptNo: string; paidOn: string; amountRupees: number; expiresInDays?: number }): Email {
  const d = p.expiresInDays ?? 14;
  return make(`Payment received. Welcome to DOS Club ONE, ${p.firstName}`, "Your payment is confirmed. Claim your seat to get started.", {
    hero: true, eyebrow: "Payment confirmed",
    title: `You are in, ${p.firstName}.`,
    lead: "Thank you for joining DOS Club ONE. Your seat is reserved. Claim it with Google, Microsoft or GitHub.",
    rows: [{ label: "Amount paid", value: `Rs ${p.amountRupees.toLocaleString("en-IN")}` }, { label: "Access", value: "52 weeks" }, { label: "Receipt", value: p.receiptNo }, { label: "Paid on", value: p.paidOn }],
    benefits: BENEFITS, cta: { label: "Claim your seat", url: p.inviteUrl }, notes: [PERSONAL(d), NOT_YOU], footnote: "Payments are non-refundable. Keep this email as your receipt.",
  });
}

const TONE: Record<number, { subject: (c: string) => string; lead: (c: string, e: string) => string; label: string }> = {
  30: { label: "30 days to go", subject: (c) => `${c}: your DOS Club ONE access ends in 30 days`, lead: (c, e) => `Your chapter's access ends on ${e}. A quick renewal keeps every student's seat running without a break.` },
  14: { label: "14 days to go", subject: (c) => `${c}: 14 days left on DOS Club ONE`, lead: (c, e) => `Two weeks remain. Access for ${c} ends on ${e}.` },
  7: { label: "7 days to go", subject: (c) => `${c}: 7 days left on DOS Club ONE`, lead: (c, e) => `One week remains. Access for ${c} ends on ${e}. Please arrange renewal so students are not interrupted.` },
  1: { label: "Ends tomorrow", subject: (c) => `${c}: DOS Club ONE access ends tomorrow`, lead: (c, e) => `Access for ${c} ends tomorrow, ${e}.` },
  0: { label: "Ended today", subject: (c) => `${c}: DOS Club ONE access has ended`, lead: (c, e) => `Access for ${c} ended on ${e}. A 7-day grace period applies. Students see a message asking them to check with you.` },
};
export function renewalReminder(p: { adminName: string; chapterName: string; endDate: string; daysLeft: 30 | 14 | 7 | 1 | 0; seatsUsed: number; seatsTotal: number }): Email {
  const t = TONE[p.daysLeft]!;
  return make(t.subject(p.chapterName), t.lead(p.chapterName, p.endDate), {
    eyebrow: t.label, title: `Hello ${p.adminName}`, lead: t.lead(p.chapterName, p.endDate),
    rows: [{ label: "Chapter", value: p.chapterName }, { label: "Access ends", value: p.endDate }, { label: "Seats in use", value: `${p.seatsUsed} of ${p.seatsTotal}` }],
    notes: ["To renew, reply to this email and the DOS Club team will arrange it with you. College payments are handled offline.", "This reminder also goes to the DOS Club team and the chapter contact address."],
  });
}

/** To the college admin when the DOS Club team records an offline renewal (DC-208, OQ-192). `waiting`: fewer seats than students, so the admin must choose who to keep. */
export function renewalRecorded(p: { adminName: string; chapterName: string; termStart: string; termEnd: string; seats: number; students: number; waiting: boolean; subscriptionUrl: string }): Email {
  const rows = [{ label: "Chapter", value: p.chapterName }, { label: "New term", value: `${p.termStart} to ${p.termEnd}` }, { label: "Seats", value: String(p.seats) }];
  return p.waiting
    ? make(`${p.chapterName}: choose the students to keep`, `Your renewal has ${p.seats} seats for ${p.students} students.`, {
        eyebrow: "Your choice is needed", title: `Hello ${p.adminName}`,
        lead: `We have recorded the renewal of ${p.chapterName} for ${p.seats} seats, and ${p.students} students are on your list. Please choose which ${p.seats} to keep and confirm. Nothing changes until you confirm.`,
        rows, cta: { label: "Choose students", url: p.subscriptionUrl }, notes: ["Students you do not keep keep their access until the new term starts."],
      })
    : make(`${p.chapterName}: your renewal is recorded`, `Access now runs to ${p.termEnd}.`, {
        eyebrow: "Renewal recorded", title: `Hello ${p.adminName}`,
        lead: `We have recorded the renewal of ${p.chapterName}. Access continues with ${p.seats} seats and every student stays. No choice is needed.`,
        rows, cta: { label: "Open Subscription", url: p.subscriptionUrl }, notes: ["If anything here looks wrong, reply to this email and the DOS Club team will check."],
      });
}

export function chapterStarted(p: { firstName: string; chapterName: string; signInUrl: string }): Email {
  return make(`${p.chapterName} has started on DOS Club ONE`, "Your seat is open. Sign in to join your first session.", {
    eyebrow: "Your chapter has started", title: `Hello ${p.firstName}`,
    lead: `${p.chapterName} starts today. Your seat is ready, so you can sign in and register for sessions.`,
    cta: { label: "Sign in", url: p.signInUrl }, notes: ["You asked us to email you when your chapter starts. This is the only email we will send about it."],
  });
}

export function approvalRequest(p: { adminName: string; chapterName: string; signedInEmail: string; provider: string; enrolledName: string; enrolledEmail: string; approveUrl: string }): Email {
  return make("A student is waiting for your approval", `Check the details before you approve: ${p.signedInEmail}`, {
    eyebrow: "Approval needed", title: `Hello ${p.adminName}`,
    lead: `Someone signed in to DOS Club ONE with an account that does not match the email on your ${p.chapterName} list. Please compare the details below before you approve.`,
    rows: [{ label: "Signed in as", value: p.signedInEmail }, { label: "Provider", value: p.provider }, { label: "Enrolled student", value: p.enrolledName }, { label: "Enrolled email", value: p.enrolledEmail }],
    cta: { label: "Review and approve", url: p.approveUrl }, notes: ["Look closely at the full address. Lookalike emails can differ by one letter.", "If you do not recognise this person, do not approve. Nothing is shared until you do."],
  });
}

export function approvalResult(p: { firstName: string; chapterName: string; approved: boolean; signInUrl: string }): Email {
  return p.approved
    ? make(`You are approved, ${p.firstName}`, `${p.chapterName} approved your account.`, {
        hero: true, eyebrow: "Approved", title: `Welcome aboard, ${p.firstName}.`, lead: `${p.chapterName} has approved your account. You can sign in now.`,
        benefits: BENEFITS, cta: { label: "Sign in", url: p.signInUrl }, notes: ["Sign in with the same account you used before."],
      })
    : make("Your DOS Club ONE request needs a check", `${p.chapterName} could not approve your account.`, {
        eyebrow: "Not approved yet", title: `Hello ${p.firstName}`, lead: `${p.chapterName} could not approve this account. Please check with your college admin and ask them to confirm the email on your enrolment.`,
        notes: ["You can try again with the email your college has on record."],
      });
}

export function claimDecision(p: { firstName: string; approved: boolean; reason?: string; renewUrl: string }): Email {
  return p.approved
    ? make("Your ID card is approved", "You can now continue to payment.", {
        eyebrow: "Approved", title: `Hello ${p.firstName}`, lead: "Your student ID card is approved. You can now continue to payment on the renewal page.",
        cta: { label: "Continue to payment", url: p.renewUrl }, notes: ["Never share card details or OTPs by email. We will not ask for them."],
      })
    : make("Your ID card was not approved", "Please send a clearer ID card.", {
        eyebrow: "Not approved", title: `Hello ${p.firstName}`, lead: "We could not approve your student ID card.",
        rows: [{ label: "Reason", value: p.reason ?? "" }], cta: { label: "Send another ID card", url: p.renewUrl }, notes: ["You can send a new JPG from the renewal page."],
      });
}

export function paymentFailed(p: { firstName: string; retryUrl: string }): Email {
  return make("Your DOS Club ONE payment did not go through", "No seat was reserved. You can try again.", {
    eyebrow: "Payment not completed", title: `Hello ${p.firstName}`, lead: "Your payment was not completed, so no seat has been reserved. If money left your account, your bank usually returns it automatically.",
    cta: { label: "Try again", url: p.retryUrl }, notes: ["Never share card details or OTPs by email. We will not ask for them."],
  });
}

export function certificateIssued(p: { firstName: string; episodeTitle: string; sessionDate: string; certificateUrl: string; verifyUrl: string }): Email {
  return make(`Your certificate for ${p.episodeTitle}`, "Well done. Your certificate is ready.", {
    hero: true, eyebrow: "Certificate issued", title: `Well done, ${p.firstName}.`, lead: "You completed the session. Your certificate is ready to download and share.",
    rows: [{ label: "Session", value: p.episodeTitle }, { label: "Date", value: p.sessionDate }],
    cta: { label: "View your certificate", url: p.certificateUrl }, notes: [`Anyone can check that it is genuine at ${safeUrl(p.verifyUrl)}`],
  });
}

export function speakerCertificate(p: { firstName: string; episodeTitle: string; sessionDate: string; certificateUrl: string; verifyUrl: string }): Email {
  return make(`Your speaker certificate for ${p.episodeTitle}`, "Thank you for speaking. Your certificate is ready.", {
    hero: true, eyebrow: "Speaker recognition", title: `Thank you, ${p.firstName}.`, lead: "Thank you for sharing your knowledge with the Descience Opensource Club community. Your recognition certificate is ready to download and share.",
    rows: [{ label: "Session", value: p.episodeTitle }, { label: "Date", value: p.sessionDate }],
    cta: { label: "View your certificate", url: p.certificateUrl }, notes: ["This link is private to you. Please do not forward it.", `Anyone can check that the certificate is genuine at ${safeUrl(p.verifyUrl)}`],
  });
}

const OSF_SOCIALS: [string, string][] = [
  ["LinkedIn", "https://www.linkedin.com/company/descience-open-source-club/"],
  ["YouTube", "https://www.youtube.com/channel/UCvF5jATxekeLcFvjLrMGjpA"],
  ["Instagram", "https://www.instagram.com/descienceopensourceclub/"],
  ["X", "https://x.com/descienceosclub"],
  ["Facebook", "https://www.facebook.com/descienceosclub"],
  ["Threads", "https://www.threads.net/@descienceosclub"],
  ["GitHub", "https://github.com/descienceosclub"],
];

/** Wording is OSF's approved speaker thank-you (owner, 7 Dec 2026, DC-232, docs/OSF_SPEAKER_PITCH_TEMPLATE.md). The design stays One's own layout. */
export function speakerThankYou(p: { name: string; title: string; domainLabel?: string | null; callTime?: string | null }): Email {
  const rows: Row[] = [{ label: "Your session", value: p.title }];
  if (p.domainLabel) rows.push({ label: "Domain", value: p.domainLabel });
  if (p.callTime) rows.push({ label: "Callback window", value: `${p.callTime} IST` });
  return make("Thank you for your speaker pitch | Open Source Fridays", "Your idea is with our team. Here\u2019s what happens next.", {
    hero: true, eyebrow: "Speaker enquiry received", title: "Your experience. A community\u2019s next step.",
    lead: `Thank you, ${p.name}. Your idea has reached the Open Source Fridays team. Thank you for offering your time and experience to help our community learn, build and grow.`,
    rows, notes: ["What happens next: We\u2019ll review your proposal and get in touch to discuss the fit and next steps. A session date is confirmed only after we speak with you.", "Have something to add? Reply to info@descienceosclub.com. There\u2019s no need to submit the form again."],
    links: { heading: "Good conversations keep going. Follow DOS Club:", items: [...OSF_SOCIALS, ["Privacy policy", "https://osf.descienceosclub.com/privacy-policy"]] },
    footnote: "An initiative of Touchmark Descience Pvt Ltd. This is an acknowledgement of your speaker enquiry, not a session confirmation. Following our social pages is optional.",
  });
}

// ───────── Email asked for by the OSF site (DC-231). Wording of the first three is the text OSF sent itself; the corporate and outreach wording is new and unreviewed (OQ-221). ─────────

export function osfLoungeCode(p: { code: string; episode: number; expiresInMinutes: number }): Email {
  return make(`${p.code} is your code for the Episode ${p.episode} lounge`, `Your code is ${p.code}.`, {
    eyebrow: "Open Source Fridays", title: `Episode ${p.episode} lounge`,
    lead: `Your code to unlock the Open Source Fridays Episode ${p.episode} lounge is ${p.code}. It expires in ${p.expiresInMinutes} minutes.`,
    rows: [{ label: "Your code", value: p.code }], notes: ["If you didn\u2019t ask for it, ignore this email."],
  });
}

export function osfSpeakerPitchReceived(p: { name: string; pitchTitle: string; domainLabel?: string; callTime?: string }): Email {
  return speakerThankYou({ name: p.name, title: p.pitchTitle, domainLabel: p.domainLabel, callTime: p.callTime });
}

export function osfSpeakerPitchAlert(p: { pitchTitle: string; speakerName: string; adminUrl: string }): Email {
  return make(`New speaker pitch: ${p.pitchTitle}`.slice(0, 200), "A new speaker pitch is waiting for review.", {
    eyebrow: "Speaker pitch", title: `New speaker pitch: ${p.pitchTitle}`, lead: "A speaker pitch came in on the Open Source Fridays site.",
    rows: [{ label: "Speaker", value: p.speakerName }, { label: "Pitch", value: p.pitchTitle }], cta: { label: "Review it", url: p.adminUrl }, notes: [],
  });
}

export function corporatePaymentConfirmation(p: { company: string; contact: string; gstin?: string | undefined; price: number; gatewayCharge: number; amountRupees: number; paidOn: string; paymentRef: string; clubCopy?: boolean }): Email {
  const rupees = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;
  const rows: Row[] = [{ label: "Company", value: p.company }];
  if (p.gstin) rows.push({ label: "GSTIN", value: p.gstin });
  rows.push({ label: "Price", value: rupees(p.price) }, { label: "Gateway charge", value: rupees(p.gatewayCharge) }, { label: "Total", value: rupees(p.amountRupees) }, { label: "Paid on", value: p.paidOn }, { label: "Payment reference", value: p.paymentRef });
  return make(p.clubCopy ? `Corporate payment received: ${p.company}` : "Your DOS Club payment is confirmed", "We have received your payment.", {
    eyebrow: "Corporate supporting membership", title: p.clubCopy ? `Payment received from ${p.company}` : `Thank you, ${p.contact}`,
    lead: p.clubCopy ? `${p.contact} paid for a corporate supporting membership.` : "We have received your payment for a corporate supporting membership.",
    rows, notes: ["Company sign-in, posting internships and jobs, and finding students come in the next phase."],
  });
}

export function osfOutreachInvite(p: { subject: string; body: string; unsubscribeUrl: string }): Email {
  const [first = "", ...rest] = p.body.split(/\n{2,}/).map((x) => x.trim()).filter(Boolean);
  return make(p.subject, first.slice(0, 120), { title: p.subject, lead: first, notes: rest, footnote: `To stop these invitations: ${p.unsubscribeUrl}` });
}

/** Wording approved by the owner in chat, 9 Dec 2026 (DC-243, OQ-227). */
export function finishRegistrationReminder(p: { firstName: string; signInUrl: string; last?: boolean }): Email {
  return make("Finish your DOS Club ONE registration", "A few details are still missing from your profile.", {
    eyebrow: "One step left", title: `Hello ${p.firstName}, your registration is not finished`,
    lead: "You signed in to DOS Club ONE but have not completed the first-time form. It takes about two minutes. Until then your student page stays locked.",
    cta: { label: "Finish registration", url: p.signInUrl }, notes: p.last ? ["This is the last reminder we will send.", NOT_YOU] : [NOT_YOU],
  });
}

/** Wording approved by the owner in chat, 9 Dec 2026 (DC-243): sent to the DOS Club inbox each time a member finishes registration. */
export function newRegistrationAlert(p: { name: string; email: string; college: string; chapter: string; when: string }): Email {
  return make(`New registration: ${p.name}`.slice(0, 200), "A member finished the first-time registration.", {
    eyebrow: "New registration", title: `${p.name} finished registration`, lead: "A member completed the first-time form on DOS Club ONE.",
    rows: [{ label: "Name", value: p.name }, { label: "Email", value: p.email }, { label: "College", value: p.college }, { label: "Chapter", value: p.chapter }, { label: "When (India time)", value: p.when }], notes: [],
  });
}

/** Sent when Super Admin or Admin resets a student's registration (DC-248). Wording approved by the owner in chat, 9 Dec 2026 (OQ-232). */
export function registrationReset(p: { firstName: string; signInUrl: string }): Email {
  return make("You can do your DOS Club ONE registration step now", "Your registration was reset so you can fill it in again.", {
    eyebrow: "Registration reset", title: `Hello ${p.firstName}, please fill in your registration again`,
    lead: "We reset your registration so you can correct your details. You can do the registration step now. Sign in and the form opens with your earlier answers filled in. Check each one, fix what is wrong and save.",
    cta: { label: "Do the registration step", url: p.signInUrl }, notes: [NOT_YOU],
  });
}

/** Wording approved by the owner in chat, 16 Dec 2026 (DC-360): sent to the person a teammate request is for, and again once after 48 hours if it is still open. No names. */
export function teamRequestReceived(p: { firstName: string; hackathon: string; url: string; reminder?: boolean }): Email {
  return make(`${p.reminder ? "Reminder: a" : "A"} teammate request is waiting for ${p.hackathon}`.slice(0, 200), "Someone matched with you wants to team up.", {
    eyebrow: p.reminder ? "Still waiting" : "Teammate request", title: `Hello ${p.firstName}, a teammate request is waiting`,
    lead: `Someone matched with you wants to team up for ${p.hackathon}. Open My network to read it and answer. They cannot see your LinkedIn, GitHub or Discord unless you accept.`,
    cta: { label: "Open My network", url: p.url }, notes: ["You can turn these emails off with the Intro requests and replies switch on Saved and alerts."],
  });
}

/** DC-360: sent to the sender when the request is accepted. It carries no contact details; they are shown only after sign-in. */
export function teamRequestAccepted(p: { firstName: string; hackathon: string; url: string }): Email {
  return make("Your team request was accepted", "You can now see their contact links.", {
    eyebrow: "Request accepted", title: `Hello ${p.firstName}, your team request was accepted`,
    lead: `Someone you asked to team up for ${p.hackathon} said yes. Open My network to see their LinkedIn, GitHub and Discord.`,
    cta: { label: "Open My network", url: p.url }, notes: ["You can turn these emails off with the Intro requests and replies switch on Saved and alerts."],
  });
}

/** DC-360: sent at once to every active Super Admin when a student reports another student. It names the report and the reason, never a student. */
export function memberReportAlert(p: { number: string; reason: string; url: string }): Email {
  return make(`Member report ${p.number} needs review`, "A student reported another student.", {
    eyebrow: "Member report", title: p.reason, lead: `A student reported another student from a team request. Report ${p.number} needs review.`,
    cta: { label: "Open the report", url: p.url }, notes: ["Names are not in this email. Sign in to see them."],
  });
}

export const ALL = { studentInvite, paidWelcome, renewalReminder, renewalRecorded, approvalRequest, approvalResult, paymentFailed, certificateIssued };
