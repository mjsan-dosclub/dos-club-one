import palette from "../palette.json";

// Student invite email, ported from the owner's template #0 (docs/email-templates/tpl-0.html, DC-020).
// Every value that comes from a person or a chapter is HTML-escaped; colours come from palette.json (all are FACTS F3 colours).
const c = palette;
const esc = (v: string) => v.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export type StudentInviteParams = { firstName: string; chapterName: string; link: string; logoUrl: string; days: number };
export type RenderedEmail = { subject: string; html: string; text: string };

export function renderStudentInvite(p: StudentInviteParams): RenderedEmail {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>Welcome to DOS Club ONE, ${esc(p.firstName)}.</title></head>
<body style="margin:0;padding:0;background:${c.bg}"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${c.bg}">You have been accepted through ${esc(p.chapterName)}. Claim your seat.&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.bg}" style="background:${c.bg}"><tr><td align="center" style="padding:28px 12px 40px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 6px 16px"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="padding-right:14px"><img src="${esc(p.logoUrl)}" width="161" height="48" alt="Descience Open Source Club" style="display:block;border:0;outline:none;width:161px;height:48px"></td><td><span style="display:inline-block;padding:5px 11px;border-radius:999px;background:${c.deep};font:700 11px/1 'JetBrains Mono','SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:.16em;color:${c.white}">ONE</span></td></tr></table></td></tr>
<tr><td style="border-radius:24px;overflow:hidden;background:${c.white};box-shadow:0 18px 50px ${c.deep}1F"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td height="5" bgcolor="${c.accent}" style="height:5px;line-height:5px;font-size:0;background:${c.accent};background-image:linear-gradient(90deg,${c.accent},${c.primary})">&nbsp;</td></tr>
<tr><td bgcolor="${c.deep}" style="background:${c.deep};padding:42px 40px 38px;border-radius:0">
        <div style="font:600 12px/1 'JetBrains Mono','SFMono-Regular',Menlo,Consolas,monospace;letter-spacing:.18em;text-transform:uppercase;color:${c.soft};margin-bottom:16px">You are in</div>
        <div style="font:700 34px/1.15 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.white};letter-spacing:-.01em">Welcome to DOS Club ONE, ${esc(p.firstName)}.</div>
        <div style="font:400 17px/1.55 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.line};margin-top:14px">${esc(p.chapterName)} has reserved a seat for you. Claim it with Google, Microsoft or GitHub. No new password to remember.</div></td></tr>
<tr><td style="padding:30px 40px 40px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;background:${c.bg};border-radius:16px;border-left:4px solid ${c.accent}"><tr><td style="padding:12px 18px;font:500 12px/1.3 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:${c.muted};width:38%">Chapter</td><td style="padding:12px 18px;font:600 15px/1.4 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.text}">${esc(p.chapterName)}</td></tr><tr><td style="padding:12px 18px;border-top:1px solid ${c.line};font:500 12px/1.3 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:${c.muted};width:38%">Access</td><td style="padding:12px 18px;border-top:1px solid ${c.line};font:600 15px/1.4 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.text}">52 weeks</td></tr></table><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0 0"><tr><td width="30" valign="top" style="padding:10px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="22" height="22" bgcolor="${c.check}" style="border-radius:11px;background:${c.check};color:${c.white};font:700 13px/22px 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif">&#10003;</td></tr></table></td><td style="padding:10px 0;font:400 15px/1.5 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.text}"><strong style="font-weight:600">Open Source Friday</strong><br><span style="color:${c.muted}">Live sessions with a personal join link, attendance and a certificate for each session you complete.</span></td></tr><tr><td width="30" valign="top" style="padding:10px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="22" height="22" bgcolor="${c.check}" style="border-radius:11px;background:${c.check};color:${c.white};font:700 13px/22px 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif">&#10003;</td></tr></table></td><td style="padding:10px 0;font:400 15px/1.5 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.text}"><strong style="font-weight:600">Your skills profile</strong><br><span style="color:${c.muted}">A career plan built on your target role, with nudges when something new fits you.</span></td></tr><tr><td width="30" valign="top" style="padding:10px 0"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" width="22" height="22" bgcolor="${c.check}" style="border-radius:11px;background:${c.check};color:${c.white};font:700 13px/22px 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif">&#10003;</td></tr></table></td><td style="padding:10px 0;font:400 15px/1.5 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.text}"><strong style="font-weight:600">Hackathons and internships</strong><br><span style="color:${c.muted}">Opportunities matched to your skills, in one place.</span></td></tr></table><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px"><tr><td align="center" bgcolor="${c.button}" style="border-radius:999px;background:${c.button}"><a href="${esc(p.link)}" style="display:inline-block;padding:15px 34px;font:600 16px/1 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.white};text-decoration:none;border-radius:999px">Claim your seat</a></td></tr></table><div style="font:400 12px/1.6 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.muted};margin-top:10px;word-break:break-all">If the button does not work, copy this address into your browser:<br><span style="font-family:'JetBrains Mono','SFMono-Regular',Menlo,Consolas,monospace;color:${c.button}">${esc(p.link)}</span></div>
<div style="border-top:1px solid ${c.line};margin-top:26px;padding-top:6px"><div style="font:400 13px/1.6 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.muted};margin-top:8px">This link is personal to you. It works once and expires in ${p.days} days. Please do not forward it.</div><div style="font:400 13px/1.6 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.muted};margin-top:8px">Did not expect this email? You can ignore it. Nothing happens unless you open the link.</div></div>

</td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 20px 0;font:400 12px/1.7 'Space Grotesk','Segoe UI',Helvetica,Arial,sans-serif;color:${c.muted}">DOS Club ONE &middot; Descience Open Source Club<br>Open Source Friday, Skills, Hackathons and Talent in one place.<br>We never ask for your password or payment details by email.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Welcome to DOS Club ONE, ${p.firstName}.

${p.chapterName} has reserved a seat for you. Claim it with Google, Microsoft or GitHub. No new password to remember.

Chapter: ${p.chapterName}
Access: 52 weeks
Open Source Friday: Live sessions with a personal join link, attendance and a certificate for each session you complete.
Your skills profile: A career plan built on your target role, with nudges when something new fits you.
Hackathons and internships: Opportunities matched to your skills, in one place.

Claim your seat: ${p.link}

This link is personal to you. It works once and expires in ${p.days} days. Please do not forward it.
Did not expect this email? You can ignore it. Nothing happens unless you open the link.

DOS Club ONE, Descience Open Source Club
We never ask for your password or payment details by email.`;
  return { subject: `${p.firstName}, your seat at DOS Club ONE is ready`, html, text };
}
