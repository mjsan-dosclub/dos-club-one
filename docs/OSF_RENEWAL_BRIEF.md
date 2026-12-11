# Brief for the OSF repo: prices on Join and Pay, and the renewal payment page (the site is live, read carefully)

Boards: 56 (OSF Join: three prices by study status), 57 (OSF Pay: price plus gateway charge), 95 (the One page that waits while the student pays on OSF).
The three One endpoints named below are built (DC-199) and go live when the owner deploys One. Do not call them in production until the One side confirms the deploy. Each answers `401 {"error":"Not allowed"}` without the right `X-OSF-Key`, and `429` with `Retry-After: 60` after 60 calls a minute from one visitor. Part D (the signed report) is already live.

## Ground rules
- Do NOT change, rename or remove any existing OSF page, route, API, env var or database table. Only ADD, behind a feature flag, and deploy outside peak registration time with a one-click rollback.
- No price is written in the OSF code. Every price, percent and total comes from One. If One cannot be reached, show "We couldn't load the price. Try again in a minute." and do not let the visitor pay.
- The amount sent to Razorpay is computed on the OSF server from One's answer, never taken from the browser.
- The browser never calls One. OSF's server calls One, with a 5 second timeout, no retries, `Cache-Control: no-store`.
- On every call to One send `X-OSF-Key: <OSF_CHECK_KEY>` and `X-Visitor-IP` (first value of the incoming `x-forwarded-for`, omitted if not a valid IP), exactly as in OSF_CHECK_BRIEF.md. The key stays on the server.
- Never log names, emails, WhatsApp numbers or full references. Never show a raw One error to a visitor.
- Prices are in Rs and are **without GST**. GST is off. Show no GST line.

## A. Join page (board 56): the three prices
**Call:** `GET https://one.descienceosclub.com/api/pricing`
```json
{ "studying": 1000, "passedUnderOne": 2500, "passedOverOne": 5000, "corporate": 25000, "gatewayPercent": 3, "gatewayEnabled": true }
```
**Show, copying board 56:**
- Heading "Join DOS Club"; text "One payment gives you 52 weeks of Friday sessions, certificates, Skills DNA and hackathons. Your price depends on your study status."
- A "Membership price" card with three rows: "Studying in college" = `studying`, "Passed out less than 1 year ago" = `passedUnderOne`, "Passed out more than 1 year ago" = `passedOverOne`, each as `₹` plus the number.
- `corporate` is the Corporate company price (set in One Billing settings). Use it on the OSF corporate page, not in the student card. No gateway charge is added to it (DC-162).
- Under it: "Prices do not include GST. A payment gateway charge of {gatewayPercent}% is added at payment. You see the total before you pay." If `gatewayEnabled` is false, say "Prices do not include GST." only.
- "52 weeks from the day you join. No refunds."
- Form fields exactly as the board: Full name, Email, WhatsApp number, College or organisation, Year of study (1st to 4th year), Year of passing (hint "2026, 2027, 2028 ..." and "You cannot change this after you register. It decides your price."), the three checkboxes, "Continue to payment".
- Send `yearOfPassing` with the registration exactly as the existing flow sends the other fields. One stores it once and never changes it.

## B. The price for this visitor (boards 56 and 57)
**Call, after the visitor enters Year of passing and again on the server when payment starts:** `GET https://one.descienceosclub.com/api/pricing/quote?passOutYear=2027`
```json
{ "tier": "STUDYING", "price": 1000, "gatewayCharge": 30, "total": 1030, "gatewayPercent": 3 }
```
- `tier` is one of `STUDYING`, `UNDER_1Y`, `OVER_1Y`. One decides it from the passing year and today's India date. **Do not work the tier out in OSF.**
- Show "Rs {price}" with "+ {gatewayPercent}% gateway charge", and the total before the visitor pays.
- Optional `&status=` (`YEAR_1` to `YEAR_4` or `PASSED_OUT`, the Year of study chosen on the Join form, DC-213): One answers 422 with a message when it cannot go with the year (Passed out with a year later than this year, or a study year with a year before this year). Show the message under Year of passing.
- A year One refuses (not a 4 digit year, or outside the allowed range) gets a 422 with `{"error":"..."}`: show the message under the field.

## C. Pay window (board 57)
- Razorpay is opened with `total` in paise (`total * 100`) from the quote fetched on the OSF server. Merchant name "Descience Open Source Club".
- The sheet above it reads "₹1,000.00 + 3% gateway charge" and "Total shown by Razorpay includes the charge" (numbers from the quote). Text under it: "The secure Razorpay window opens over the form. We never see your card details."

## D. Renewal payment page (opened by One, new tab)
One opens `RENEWAL_PAY_URL` with `?ref=<renewal id>` (a UUID) in a new tab. The student's One page waits. OSF's job is the payment and the report.

1. **Read the amount.** `GET https://one.descienceosclub.com/api/renewal/pay/<ref>`
```json
{ "status": "CONFIRMING", "price": 1000, "gatewayCharge": 30, "total": 1030, "gatewayPercent": 3 }
```
   - 404 for an unknown ref: show "This payment link is not valid. Go back to DOS Club One and press Continue to payment again."
   - `status` other than `CONFIRMING` (already `PAID`, `NOT_PAID`, `CANCELLED`): show "This payment is already settled. You can close this tab." and do not open Razorpay.
   - No name or email is returned. Do not ask for them.
2. **Show** "Rs {price} + {gatewayPercent}% gateway charge", the total, and the Razorpay window for `total` in paise.
3. **Report the result to One** (this endpoint is live now). `POST https://one.descienceosclub.com/api/webhooks/renewal`
   - Body (JSON): `{ "ref": "<ref>", "result": "PAID" | "NOT_PAID" | "CANCELLED", "paymentRef": "<Razorpay payment id>" }` (`paymentRef` optional, send it for PAID).
   - Header `x-renewal-signature`: the **hex HMAC-SHA256 of the exact raw body string**, key `RENEWAL_WEBHOOK_SECRET`. Sign the same bytes you send; do not re-serialise.
   - No cookie, no `X-OSF-Key` needed. Answers: `200 {"ok":true}`, `400` bad body, `401` bad or missing signature, `404` unknown ref, `503` secret not set on One.
   - Repeating a report is safe. A PAID renewal stays PAID. Send the report from the OSF server after Razorpay's own confirmation (verify Razorpay's signature first), never from the browser.
   - On a network error or 5xx from One, retry up to 3 times, 2 seconds apart, then show the visitor "We could not confirm your payment with DOS Club One. Do not pay again. Write to us with your payment reference." and log the ref (not personal data).
4. **Close message, by result.** Wording is OSF's (the One side only needs the report):
   - PAID: "Payment received. You can close this tab. The DOS Club One page updates by itself."
   - NOT_PAID: "The payment did not go through. You can close this tab and try again from DOS Club One."
   - CANCELLED: "You cancelled the payment. You can close this tab."

## Secrets (Vercel, OSF project)
- `OSF_CHECK_KEY`: already set.
- `RENEWAL_WEBHOOK_SECRET`: the same value the owner sets on One. Server only. Never in the repo, the browser, or logs.

## Pre-flight (terminal)
```bash
# the report endpoint is live: an unsigned report must be refused (401), or 503 if One has no secret yet
curl -s -o /dev/null -w "%{http_code}\n" -X POST https://one.descienceosclub.com/api/webhooks/renewal -H 'content-type: application/json' -d '{"ref":"00000000-0000-4000-8000-000000000000","result":"PAID"}'
# once One is deployed: expected 404 (unknown ref); a pricing call with the key gives 200, without it 401
curl -s -o /dev/null -w "%{http_code}\n" https://one.descienceosclub.com/api/renewal/pay/00000000-0000-4000-8000-000000000000 -H "X-OSF-Key: $OSF_CHECK_KEY"
```

## Test on a preview deployment
- A good test payment from One's Renew button: One shows Confirming, OSF takes the payment, OSF reports PAID, One's page refreshes by itself to Renewed.
- Report the same PAID twice: still `200`, nothing changes.
- A wrong signature: `401`. A stopped Razorpay payment: report CANCELLED, One shows the Cancelled card.
- One unreachable (wrong base URL): the Join page shows "We couldn't load the price", and no Razorpay window opens.

## Rollback
Flag off the new price block and the renewal page. They are independent of the existing join and payment routes.

## Done means
- Join shows the three prices from One and the quote for the typed Year of passing; Pay shows price, charge and total; the Razorpay amount is the quote total.
- The renewal page reads its amount from One and reports PAID, NOT_PAID or CANCELLED with a valid signature.
- No price, percent or tier rule in the OSF code. No existing OSF route changed. No secrets or personal data in the repo, the pages or the logs.
