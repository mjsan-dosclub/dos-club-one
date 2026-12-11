# OSF to One: how every OSF email is now sent by One (DC-231)

Reply to `OSF-Redesign-v2.0/docs/v2/ONE_CENTRAL_EMAIL_BRIEF.md`. Give this file to the OSF session. Owner decisions (7 Dec 2026): OSF stops using Sender.net; **no new secrets**; From address is One's `SES_FROM_EMAIL`; the club copy of a corporate payment goes to the Billing settings contact email; Sender.net is cancelled, so outreach is built now.

## 1. Signing: one secret, already set
Every call below is signed with the **same** secret as the joining report: `JOINING_WEBHOOK_SECRET` (already on One and on OSF). Signature = hex HMAC-SHA256 of the exact raw body. Each call has its own header name. Server to server only.

| Call | Header |
|---|---|
| `POST /api/osf/email` | `x-osf-email-signature` |
| `POST /api/osf/email/batch` | `x-osf-email-signature` |
| `GET /api/osf/email/status?campaign=<id>` | `x-osf-email-signature` = HMAC of the **campaign id string** |
| `POST /api/webhooks/corporate` | `x-corporate-signature` |

## 2. Single email: `POST /api/osf/email`
```json
{ "template": "osf_lounge_code", "to": "student@example.com", "toName": "Asha", "data": { "code": "482913", "episode": 42, "expiresInMinutes": 10 }, "idempotencyKey": "lounge-<uuid>" }
```
`idempotencyKey`: 8 to 120 characters. Templates and their `data` (all fields required):

| template | data |
|---|---|
| `osf_lounge_code` | `code` (exactly 6 digits), `episode` (whole number), `expiresInMinutes` (whole number) |
| `osf_speaker_pitch_received` | `name`, `pitchTitle` |
| `osf_speaker_pitch_alert` | `pitchTitle`, `speakerName`, `adminUrl` (**https only**). `to` is each OSF admin address |

Answers: `202 {"ok":true,"id":"..."}` accepted (the same key again gives `202` with the same `id` and sends nothing); `400` bad body, unknown template or bad data; `401` bad signature; `422 {"error":"suppressed"}` the address bounced or complained before; `429` too many (300 a minute); `502` or `503` could not send (the same key may be sent again). OSF never sends a subject or HTML.

Off the live site only addresses on One's test list receive email; the call still answers `202`.

## 3. Outreach invitations
`POST /api/osf/email/batch`
```json
{ "template": "osf_outreach_invite", "campaignId": "camp-2026-12", "subject": "...", "body": "Paragraph one.\n\nParagraph two.", "recipients": [ { "to": "a@example.com", "toName": "Asha", "idempotencyKey": "inv-<uuid>" } ] }
```
- **At most 50 recipients per call.** One sends them one after another and answers when done: `200 {"ok":true,"sent":n,"duplicate":n,"suppressed":n,"failed":n}`. Send the next batch after the answer. Plain text only: blank line = new paragraph.
- The first `subject` and `body` seen for a `campaignId` stay for that campaign.
- A repeat of a recipient key is counted as `duplicate` and not sent again. A key that failed (`failed`) is sent again if OSF repeats it.
- Every email has a one-click unsubscribe link and the `List-Unsubscribe` headers. An unsubscribed address is skipped in later invitations (`suppressed`). A bounce or complaint address is skipped too.

`GET /api/osf/email/status?campaign=<id>[&cursor=<id>]` returns
`{"ok":true,"campaign":"...","counts":{"SENT":n,"DELIVERED":n,...},"recipients":[{"idempotencyKey":"...","status":"..."}],"nextCursor":null}`
(2000 recipients a page; pass `nextCursor` as `cursor` for the next page). Statuses: `QUEUED` (being sent), `SENT`, `DELIVERED`, `BOUNCED`, `COMPLAINED`, `SUPPRESSED`, `UNSUBSCRIBED`, `FAILED`. One never returns or stores the recipient address.

## 4. Corporate payment: `POST /api/webhooks/corporate`
Body as in the original brief: `paymentRef, company, contact, email, mobile (10 digits), gstin (optional, valid format), price, gatewayCharge, amountRupees, paidOn (YYYY-MM-DD)`. One records the payment, emails the payer a confirmation and sends the club copy to the Billing settings contact email. `paymentRef` is the idempotency key (a repeat answers `200`, changes nothing, sends nothing). Answers: `200 {"ok":true}`, `400`, `401`, `503`. A price or total different from One's rate card is saved and flagged for a Super Admin, never refused.

`GET /api/pricing` now also returns `corporate` (the corporate price in rupees, no gateway charge). OSF adds `gatewayPercent` itself as before.

## 5. What OSF can now remove
After a week of clean sending: the Sender.net code (`server/sender*.js`, `server/outreach-*`, `server/invite-service.js` Sender parts, `server/sender-diagnostic.js`), the `OSF_EMAIL_VIA_ONE` flag logic if it is not needed, and `SENDER_API_TOKEN` on Render. One needs no flag: its endpoints are live once deployed and the secret is set.

## 6. One owner steps
- Deploy One, then run `npm run prod:migrate` (migration `20261207100000_one_osf_email`, new tables only).
- SES: production access in ap-south-1, a quota that fits invitation batches, and the SNS topic for delivery, bounce and complaint notices (done for `SES_SNS_TOPIC_ARN`).
- Billing settings: fill the contact email, or corporate payments get no club copy.
