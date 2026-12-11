# Brief for DOS Club One: use OSF's approved speaker pitch email

From: OSF website (osf.descienceosclub.com)
To: DOS Club One (one.descienceosclub.com)
Date: 7 Dec 2026

Since 7 Dec 2026 OSF sends the speaker pitch emails through One (`POST /api/osf/email`, `OSF_EMAIL_VIA_ONE=on` on OSF's Render server). The owner approved the OSF speaker thank-you email design. One's `osf_speaker_pitch_received` does not match it yet. Please copy OSF's template exactly, as set out below. The full OSF code is in the appendix.

## 1. Speaker pitch received (`osf_speaker_pitch_received`), sent to the speaker

**OSF's approved email** (OSF repo `server/speaker-thank-you.js`, last changed 17 Nov 2026):

| Part | OSF approved |
|---|---|
| Subject | Thank you for your speaker pitch \| Open Source Fridays |
| Preheader | Your idea is with our team. Here’s what happens next. |
| Logo | `https://osf.descienceosclub.com/dos_logo.png`, 210 px wide, links to `https://osf.descienceosclub.com/` |
| Brand bar | Dark green (#103a2c): "DESCIENCE OPEN SOURCE CLUB / OSF" |
| Eyebrow | SPEAKER ENQUIRY RECEIVED |
| Headline | Your experience.<br>A community’s next step. (Georgia, serif) |
| Greeting | Thank you, {name}. |
| Lead | Your idea has reached the Open Source Fridays team. Thank you for offering your time and experience to help our community learn, build and grow. |
| Summary box | YOUR SESSION: {title}. DOMAIN: {domain} (only if given). CALLBACK WINDOW: {call time} IST (only if given) |
| What happens next | We’ll review your proposal and get in touch to discuss the fit and next steps. A session date is confirmed only after we speak with you. |
| Reply line | Have something to add? "Reply to our team" (mailto:info@descienceosclub.com) — there’s no need to submit the form again. |
| Social section | "Good conversations keep going." Text, a "Follow DOS Club on LinkedIn →" button, then links: YouTube, Instagram, X, Facebook, Threads, GitHub |
| Footer | Descience Open Source Club. An initiative of Touchmark Descience Pvt Ltd. info@descienceosclub.com · Privacy policy. "This is an acknowledgement of your speaker enquiry, not a session confirmation. Following our social pages is optional." |
| Mobile | Stacked labels, a full-width button and smaller headline under 480 px |

**One's version today** (`templates.ts`, `osfSpeakerPitchReceived` → `speakerThankYou`), and what differs:

1. **Data:** it takes only `name` and `pitchTitle`, so the **Domain** and **Callback window** rows never show. Add two optional fields to `pitchReceived` in `src/lib/validation/osf-email.ts`:
   - `domainLabel`: text, 1 to 120 characters, optional
   - `callTime`: text, 1 to 60 characters, optional (OSF sends for example "5 PM–8 PM"; One adds " IST")

   OSF sends them already. Today One's schema drops unknown fields, so they are ignored until One adds them.
2. **Headline:** One shows "Thank you, {name}." as the title. OSF shows the headline "Your experience. A community’s next step." with the greeting under it.
3. **Label:** One says "Best time to call". OSF's email says "CALLBACK WINDOW" (its plain-text part says "Best time to call").
4. **Layout:** One uses its own ONE layout (ONE brand mark, accent strip). It has no OSF logo, no "DESCIENCE OPEN SOURCE CLUB / OSF" bar and no social section.
5. **Footer:** One's footer reads "DOS Club ONE · Descience Open Source Club … We never ask for your password or payment details". OSF's footer is the Touchmark line, the contact address, the privacy link and the "not a session confirmation" line.
6. **Reply:** One writes the address as plain text. OSF has a "Reply to our team" mailto link.
7. **Preheader:** "Here is" in One, "Here’s" in OSF.
8. **Plain-text part:** OSF's text version also lists the social links and the privacy policy link.

**Ask:** render `osf_speaker_pitch_received` with OSF's own HTML and text (appendix), not the ONE layout. Map `name` → `pitch.name`, `pitchTitle` → `pitch.title`, `domainLabel` → `pitch.domain_label`, `callTime` → `pitch.preferred_call_time`. Keep subject and wording word for word.

## 2. New speaker pitch alert (`osf_speaker_pitch_alert`), sent to OSF admins

OSF's old alert (Sender.net) listed every detail of the pitch. One's template only has the pitch title, the speaker's name and a "Review it" link. Missing today:

- Speaker email, role and company, LinkedIn profile, mobile number, preferred callback time (IST), domain, preferred Fridays, abstract.

These go only to the OSF admin addresses in `PITCH_ALERT_EMAIL`. **Question for the owner:** keep the short alert (details in the admin page only), or ask One to add these fields? If added, OSF sends them as optional `data` fields named `speakerEmail`, `role`, `company`, `linkedin`, `mobile`, `callTime`, `domainLabel`, `preferredFridays` (list of dates), `abstract` (up to 4000 characters).

## 3. Decision (owner, 7 Dec 2026)

One keeps sending the speaker pitch emails. **One changes its template content to match OSF's approved email** (section 1 and the appendix). OSF does not go back to Sender.net for these.

OSF already sends `domainLabel` and `callTime` in `data` for `osf_speaker_pitch_received` when the speaker gave them. Until One adds them to its schema they are dropped, so nothing breaks.

## Appendix: OSF's approved template, `server/speaker-thank-you.js`

```js
// Approved transactional acknowledgement, sent only for a saved enquiry or an explicit admin request.
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const socials = [
  ['LinkedIn','https://www.linkedin.com/company/descience-open-source-club/'],
  ['YouTube','https://www.youtube.com/channel/UCvF5jATxekeLcFvjLrMGjpA'],
  ['Instagram','https://www.instagram.com/descienceopensourceclub/'],
  ['X','https://x.com/descienceosclub'],
  ['Facebook','https://www.facebook.com/descienceosclub'],
  ['Threads','https://www.threads.net/@descienceosclub'],
  ['GitHub','https://github.com/descienceosclub'],
];
function speakerThankYou(pitch) {
  const subject = 'Thank you for your speaker pitch | Open Source Fridays';
  const text = `Thank you, ${pitch.name}.\n\nYour idea has reached the Open Source Fridays team.\n\nSession: ${pitch.title}\n${pitch.domain_label ? `Domain: ${pitch.domain_label}\n` : ''}${pitch.preferred_call_time ? `Best time to call: ${pitch.preferred_call_time} IST\n` : ''}\nWe’ll review your proposal and get in touch to discuss the fit and next steps. A session date is confirmed only after we speak with you.\n\nHave something to add? Reply to info@descienceosclub.com. There’s no need to submit the form again.\n\nStay close to the community:\n${socials.map(([name,url])=>`${name}: ${url}`).join('\n')}\n\nDescience Open Source Club\nAn initiative of Touchmark Descience Pvt Ltd.\nhttps://osf.descienceosclub.com/privacy-policy`;
  // Stack labels above values even when an email client strips media queries.
  const row = (label,value) => `<tr><td align="left" style="padding:10px 0;text-align:left"><p style="margin:0 0 7px;color:#66766d;font-size:11px;line-height:16px;letter-spacing:0.5px">${label}</p><p style="margin:0;color:#17392c;font-size:15px;line-height:23px;font-weight:600;overflow-wrap:break-word;word-break:break-word">${escape(value)}</p></td></tr>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${subject}</title><style>
@media only screen and (max-width:480px){.email-outer{padding:12px 8px!important}.email-content{padding-left:20px!important;padding-right:20px!important}.email-title{font-size:30px!important;line-height:1.2!important}.email-brand{font-size:10px!important;letter-spacing:1px!important}.email-summary{padding:12px 16px!important}.email-cta-table{width:100%!important}.email-cta{font-size:13px!important;padding:13px 12px!important}}
</style></head><body style="margin:0;padding:0;background:#edf2ef;color:#17392c;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;font-size:1px;color:#edf2ef;max-height:0;overflow:hidden;opacity:0;mso-hide:all">Your idea is with our team. Here’s what happens next.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#edf2ef"><tr><td align="center" class="email-outer" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;table-layout:fixed;background:#fff;border:1px solid #dce6df;border-radius:20px;overflow:hidden">
<tr><td align="left" class="email-content" style="text-align:left;padding:24px 24px;background:#ffffff"><a href="https://osf.descienceosclub.com/" style="text-decoration:none"><img src="https://osf.descienceosclub.com/dos_logo.png" width="210" height="61" alt="Descience Open Source Club" style="display:block;width:210px;max-width:100%;height:auto;border:0"></a></td></tr>
<tr><td align="left" class="email-content email-brand" style="text-align:left;padding:18px 24px;background-color:#103a2c;color:#d9f5b5;font-size:12px;font-weight:bold;letter-spacing:2px">DESCIENCE OPEN SOURCE CLUB<span style="color:#9bb9ab;font-weight:normal"> &nbsp;/&nbsp; OSF</span></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:36px 24px 12px"><p style="margin:0 0 16px;color:#64836d;font-size:11px;font-weight:bold;letter-spacing:2px">SPEAKER ENQUIRY RECEIVED</p><h1 class="email-title" style="margin:0;color:#103a2c;font-family:Georgia,serif;font-size:38px;line-height:1.15;font-weight:normal">Your experience.<br>A community’s next step.</h1></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:14px 24px 24px"><p style="margin:0 0 14px;font-size:17px;line-height:1.6">Thank you, ${escape(pitch.name)}.</p><p style="margin:0;color:#53655a;font-size:15px;line-height:1.75">Your idea has reached the Open Source Fridays team. Thank you for offering your time and experience to help our community learn, build and grow.</p></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:0 24px 26px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f1;border:1px solid #e0e9dc;border-radius:12px"><tr><td align="left" class="email-summary" style="text-align:left;padding:12px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row('YOUR SESSION',pitch.title)}${pitch.domain_label?row('DOMAIN',pitch.domain_label):''}${pitch.preferred_call_time?row('CALLBACK WINDOW',`${pitch.preferred_call_time} IST`):''}</table></td></tr></table></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:0 24px 30px"><h2 style="margin:0 0 10px;font-size:18px;color:#103a2c">What happens next</h2><p style="margin:0;color:#53655a;font-size:15px;line-height:1.75">We’ll review your proposal and get in touch to discuss the fit and next steps. A session date is confirmed only after we speak with you.</p><p style="margin:14px 0 0;color:#53655a;font-size:14px;line-height:1.7">Have something to add? <a href="mailto:info@descienceosclub.com" style="color:#176744;text-decoration:underline">Reply to our team</a> — there’s no need to submit the form again.</p></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:28px 24px;background:#e9f2e2;border-top:1px solid #dce7d5"><h2 style="margin:0 0 10px;font-family:Georgia,serif;font-size:26px;font-weight:normal;color:#103a2c">Good conversations keep going.</h2><p style="margin:0 0 20px;color:#53655a;font-size:14px;line-height:1.7">Stay connected to the community. Follow us for upcoming Fridays, practical ideas and conversations worth sharing.</p>
<table role="presentation" class="email-cta-table" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr><td align="center" bgcolor="#103a2c" style="background-color:#103a2c;background-image:linear-gradient(#103a2c,#103a2c);border-radius:8px;text-align:center;mso-padding-alt:14px 18px"><a class="email-cta" href="${socials[0][1]}" style="display:block;background-color:#103a2c;background-image:linear-gradient(#103a2c,#103a2c);border:2px solid #103a2c;border-radius:8px;padding:13px 18px;color:#ffffff!important;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:20px;font-weight:bold;text-align:center;text-decoration:none;white-space:normal">Follow DOS Club on LinkedIn &rarr;</a></td></tr></table>
<p style="margin:20px 0 0;font-size:12px;line-height:2.2">${socials.slice(1).map(([name,url])=>`<a href="${url}" style="color:#24523a;text-decoration:underline;white-space:nowrap">${name}</a>`).join(' &nbsp;·&nbsp; ')}</p></td></tr>
<tr><td align="left" class="email-content" style="text-align:left;padding:24px 24px;color:#7b887f;font-size:11px;line-height:1.8">Descience Open Source Club<br>An initiative of Touchmark Descience Pvt Ltd.<br><a href="mailto:info@descienceosclub.com" style="color:#53655a">info@descienceosclub.com</a> &nbsp;·&nbsp; <a href="https://osf.descienceosclub.com/privacy-policy" style="color:#53655a">Privacy policy</a><br>This is an acknowledgement of your speaker enquiry, not a session confirmation. Following our social pages is optional.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject,text,html };
}
module.exports={speakerThankYou};
```
