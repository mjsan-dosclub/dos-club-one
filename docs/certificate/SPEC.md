# Certificate design, final (v4, 30 Nov 2026 21:06)

Two certificates: Participation and Recognition. Templates: `student.template.html`, `speaker.template.html`. Background: `bg.png` (keep beside the template). Previews with blank signature areas: `preview-student.png`, `preview-speaker.png`.

Every issued certificate MUST print both signatures (the certificate is digital; nobody signs by hand). The signature images are NOT in this repo and must never be committed or served from a public URL: the server loads them at render time from private storage (location: OQ-22) and draws them into the PDF and PNG. The previews here have blank signature areas only so the files are safe to share.

## Layout

| Item | Spec |
|---|---|
| Page | 1308 x 924 px landscape (CSS pixels), no margin. PDF page size = same. PNG export = same ratio. |
| Background | bg.png: DOS Club, Open Source Fridays and Touchmark Descience logos, wave artwork, soft green stripes. Used as is. |
| Fonts | Lora (serif, all text) and Poppins 700 (recipient name). Both Google Fonts; the PDF renderer must have them installed or embedded. |
| Colours | Title #333333, CERTIFICATE #0FA55A, body text #3A4468, certificate title #1F2A55, rule and dots #1D8FB8, signature lines #2E8A6E, signatory names #1D4FB8. |
| Heading | Line 1 (PARTICIPATION or RECOGNITION): top 196, 70px, letter-spacing 5px. Line 2 CERTIFICATE: top 274, 66px bold, letter-spacing 4px. |
| Presented to | THIS CERTIFICATE IS PRESENTED TO: top 376, 21px, letter-spacing 3.5px. Recipient name: top 424, Poppins 52px bold, letter-spacing 1px. |
| Rule | Left 237, top 495, width 833, height 3. End dots 11px circles at left 232 and 1065, top 491. |
| Student text | top 545 sentence, top 572 certificate title (25px bold), top 612 date line. 19px, centred. |
| Speaker text | tops 522, 548 (sentence), 580 (certificate title), 620 and 646 (thanks lines). 19px, centred. |
| Signatures | Left image: left 335, top 688, width 200. Right image: left 718, top 710, width 215. Lines at top 775 (left 285, width 324; left 676, width 346). Names top 795, 23px. Roles top 838, 11px bold. |
| QR and ID | QR 56 x 56 at left 630, top 858. Text 'Verify: <certificate ID>' at left 696, top 876, 10px. |

## Template variables

| Variable | Meaning |
|---|---|
| `{{RECIPIENT_NAME}}` | Name the student confirmed (speaker: the speaker's own name). The sample shows capitals. |
| `{{CERTIFICATE_TITLE}}` | Short title typed by Super Admin when the event is created, about 60 characters at most. Separate from the event title. |
| `{{SESSION_DATE_LONG}}` | Session date as in the sample, for example Friday, December 4, 2026. Printed once. The issue date is stored, not printed. |
| `{{CERTIFICATE_ID}}` | Random and unguessable, for example OSF-7K4Q-9M2X-TD6B. Not a running number. Does not contain the episode. |
| `{{QR_IMAGE_URL}}` | QR code image that encodes the public verification link for this ID. |
| `SIGNATURE_LEFT_URL / SIGNATURE_RIGHT_URL` | Signature images for Mr. Mohanraaj Govindasamy and Mr. Bharathiraja Thangappalam. Stored server-side only. Never committed, never in an artifact. |
| `{{CERTIFICATE_FILE_NAME}}` | EP 21, then 'Open Source Friday Participation Certificate'. Speaker version: 'Speaker Recognition'. |

## Rules (from the scenarios doc, certificate sections)

- One certificate per session. 40 minutes or more is Present and earns the certificate. 30 to 39 minutes is Present with no certificate. Under 30 minutes: no certificate.
- Participants get a Participation Certificate. Speakers get a Recognition Certificate. A speaker who also attended as a student gets two separate certificates.
- Both certificates are signed by Mr. Mohanraaj Govindasamy (Chairperson, Descience Open Source Club; CTO, Touchmark Descience Pvt Ltd) and Mr. Bharathiraja Thangappalam (CEO, Touchmark Descience Pvt Ltd).
- No speaker name, designation or company is printed on a student certificate, its PDF, PNG or LinkedIn text, emails or the passport. A speaker's own certificate shows only that speaker as recipient.
- The student confirms the name before the first certificate. After that, only Super Admin changes it, with a reason.
- Super Admin sees a preview before issuing. An event with no episode number cannot issue certificates.
- A certificate issued in error is revoked and the audit log records why. A certificate stays valid for that session after a later deactivation.
- The public verification page lives on the OSF website. It shows name, session date, Valid or Revoked, plus the episode and speaker details. It has no LinkedIn button, no download and no minutes. Lookups are rate-limited.
- The student's own certificate page has the download, the LinkedIn button and the 'your certificate is ready' message, for the holder only after sign-in.

## Open items (owner to answer; do not guess)

- **Verify address.** The sample QR and text use members.descienceosclub.com. Decision N04 puts verification on the OSF website. Please give the exact address and path.
- **Episode on the face.** Option A (episode in the file name, LinkedIn name and verification page only) or option B (also in the sentence on the certificate). The approved sample shows option A.
- **Certificate ID format.** One older line in the scenarios doc says the ID could contain the episode (OSF-EP21-S0001). The rule table says random, not containing the episode. This spec follows the rule table.
- **Name in capitals.** The sample shows capitals. Should the system always print the name in capitals, or as typed?
- **Colours in code.** The certificate uses its own colours, not tokens.css. Claude Code should keep them in one palette file, like the emails, so the colour guard test still passes.
