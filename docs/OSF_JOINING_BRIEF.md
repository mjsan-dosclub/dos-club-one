# Contract draft: an individual's joining payment from OSF to One (DC-210, OQ-198)

STATUS: APPROVED in chat on 6 Dec 2026 (DC-211): every proposal in section 4 was accepted, `receiptNo` and `whatsapp` are removed from the body. One side BUILT (DC-212, tests JOIN-01 to JOIN-05). The OSF side starts only after One confirms the deploy.

## 1. Why
An individual joins on the OSF site, pays there through Razorpay, and registers in One. One needs to know a payment succeeded so it can create the member, make the personal invitation and send the Paid welcome email (template `paidWelcome`, with the claim link). Today One only hears about renewals (`/api/webhooks/renewal`), never about a new joiner.

## 2. The call (OSF server to One, after Razorpay's own confirmation)
`POST https://one.descienceosclub.com/api/webhooks/joining` (route name is a proposal)
- Signed exactly like the renewal report: header `x-joining-signature` = hex HMAC-SHA256 of the exact raw body, key `JOINING_WEBHOOK_SECRET` (new, owner sets it on One and OSF). No cookie, no `X-OSF-Key`. Server to server only; never from the browser.
- Body (JSON), every field required unless marked:
  - `paymentRef`: Razorpay payment id (the idempotency key; one member per payment).
  - `name`, `email`: as typed on the OSF Join form.
  - `status`: `YEAR_1`, `YEAR_2`, `YEAR_3`, `YEAR_4` or `PASSED_OUT` (the five options on board 56).
  - `amountRupees`: what the visitor paid including any gateway charge; One checks it against the rate card (OQ below).
  - `receiptNo`, `paidOn` (`YYYY-MM-DD`, India date).
  - `passOutYear` (optional until OSF sends it, then always: the 4 digit year typed on OSF) and `tier` (`STUDYING`, `UNDER_1Y` or `OVER_1Y`, the tier One's quote returned when the order was made). One saves the year on the member, locks it at first sign-in, and uses `tier` for the payment (DC-213). A year outside five years either side of today is refused with 400.
  - `whatsapp` (optional): only if OSF already collects it and One's profile needs it (OQ below).
- Answers: `200 {"ok":true}` (created or already created for this `paymentRef`), `400` bad body, `401` bad or missing signature, `409` the email already belongs to a member (see OQ), `503` secret not set on One. A repeat of the same `paymentRef` is safe and sends no second email.
- On a network error or 5xx, OSF retries up to 3 times, 2 seconds apart, and logs the `paymentRef` only (no personal data).

## 3. What One does on `200` (built later, with tests)
1. Check signature, validate body with one shared schema, check the amount against the rate card for `status`.
2. In one transaction: create the individual member (no chapter), a 52 week membership from `paidOn`, the personal invitation, and an audit row. Same `paymentRef` again: return `200`, change nothing.
3. After it is saved: send `paidWelcome` (name, claim link, receipt number, paid date, amount) to `email`. A failed send never undoes the member; a Super Admin can resend the invitation.
4. Payment appears in the student's Billing page and in Payment history.

## 4. Open questions for the owner (each needs an answer before building)
- A. Email already a member (current, expired or in a college chapter): refuse with `409`, or treat it as a renewal? Proposal: `409`, and OSF shows "This email already has an account. Sign in to DOS Club One to renew."
- B. Amount check: refuse a payment whose amount is not the rate card total, or accept and flag it? Proposal: accept and flag for the Super Admin, because the money has already been taken.
- C. Receipt number: does OSF issue it, or does One (OQ-184 is still open)? Proposal: One issues it, so `receiptNo` is dropped from the body.
- D. The profile fields One needs at first sign-in (year of joining, passing-out year, degree) are collected by One after claiming, not by OSF. Confirm OSF sends only the fields above.
- E. WhatsApp number: does One need it at all? Proposal: no, drop `whatsapp`.
- F. Invitation expiry: the template says 14 days. Confirm.

## 5. OSF side (after approval, same ground rules as OSF_RENEWAL_BRIEF.md)
Only add, behind a feature flag, with one-click rollback. Never change an existing page, route or table. The amount sent to Razorpay is computed on the OSF server. Send the report only after verifying Razorpay's own signature. Never log names, emails or full references.
