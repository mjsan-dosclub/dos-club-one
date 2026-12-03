# Brief for the OSF repo: two public check pages (the site is live, read carefully)

## Ground rules
- Do NOT change, rename or remove any existing OSF page, route, API, env var or database table.
- Only ADD new routes. Ship behind a feature flag, or deploy with the new routes unlinked until tested.
- Deploy outside peak registration time. Keep a one-click rollback (the previous Vercel deployment).
- OSF stores no passport or certificate data. One is the only data source.
- Never log full IDs or visitor IPs. Never show raw One errors to visitors.
- Both pages are public, with no sign-in, and server-rendered. The browser never calls One. OSF's server calls One.

## Order of work
1. **Page 1 (Passport check)** can ship as soon as One's Passport endpoint answers the pre-flight check below.
2. **Page 2 (Certificate check)** waits for a message from the One side saying the certificate endpoint is deployed.
3. Send the `X-OSF-Key` and `X-Visitor-IP` headers on every call from the moment One confirms the deploy (see "Secret and headers").

## Both pages: how to call One
- Server-side only. Timeout 5 seconds. No retries. Do not cache the response (no-store, no ISR).
- Uppercase and trim the ID before sending. Do not validate it further; One decides.
- Do not call One for an empty ID or one longer than 40 characters. Show Not found directly.
- A malformed ID gets the same 404 as an unknown one. Do not tell the visitor which it was.
- Add `robots: noindex` and `Cache-Control: no-store` on both pages.

## Secret and headers
- Env var `OSF_CHECK_KEY` is already set in Vercel for both projects. Read it only on the server. Never send it to the browser, log it, or put it in the repo.
- On EVERY call to One send:
  - `X-OSF-Key: <OSF_CHECK_KEY>`
  - `X-Visitor-IP: <the visitor's IP>`, taken from OSF's own incoming `x-forwarded-for` (first value only). If it is missing or not a valid IP, omit the header.
- With the right key, One counts the visitor's IP. Without it, One counts OSF's server address, so all visitors share one limit. Sending both headers is required for launch traffic.
- A wrong key is not an error. One just ignores `X-Visitor-IP`. Never retry because of it.

## Page 1: Passport check

**Route on OSF:** `/verify/passport/<ID>` which becomes `https://osf.descienceosclub.com/verify/passport/<ID>`

**Call:** `GET https://one.descienceosclub.com/api/passport/check/<ID>`

| One answers | Body | Page shows |
|---|---|---|
| 200 | `{"status":"active","passportId":"DOSCLUB-PASS-7K4Q-9M2X","issuedAt":"2026-12-03T10:00:00.000Z"}` | Active state: ID and issue date |
| 200 | same, `"status":"deactivated"` | Deactivated state |
| 200 | same, `"status":"expired"` | Expired state |
| 404 | `{"error":"Not found"}` | Not found state, with a "try another ID" input |
| 429 | `{"error":"Too many lookups. Try again in a minute."}` and header `Retry-After: 60` | "Too many lookups. Please try again in a minute." |
| any other status, timeout, network error, or a body not in the shapes above | any | "We couldn't check right now. Try again in a minute." |

**About 429:** One sends it when a visitor did more than 30 lookups in a minute, after 5 not-found answers in a row from the same visitor (a 15 minute block), and when the service-wide ceiling is hit. Show the same text every time. Do not auto-retry and do not show the 15 minutes.

**Display rules**
- Show only: status, passport ID, issue date (format `3 Dec 2026`, India time zone).
- Under an Active, Deactivated or Expired result add: "This page shows no name and no personal data."
- Never show a name, college, marks or anything else.
- Address chip on the page: `osf.descienceosclub.com/verify/passport/<ID>`.
- The four states follow board 88: Active, Deactivated, Expired, Not found.
- The "try another ID" form navigates to `/verify/passport/<typed ID>`. Do not put the ID in a query string.
- Treat any unexpected `status` value as the "couldn't check" state, never as Active.

## Page 2: Certificate check (wait for One's go-ahead)

**Route on OSF:** `/verify/<CERTIFICATE_ID>`

**Call:** `GET https://one.descienceosclub.com/api/certificate/check/<ID>`

| One answers | Body | Page shows |
|---|---|---|
| 200 | `{"state":"valid" or "revoked","kind":"PARTICIPATION" or "RECOGNITION","certificateId":"OSF-7K4Q-9M2X-TD6B","recipientName":"ASHA RAMAKRISHNAN","certificateTitle":"Docs as Code","episodeNumber":21,"sessionTitle":string or null,"sessionDate":"2026-12-04","issuedAt":"2026-12-04T10:00:00.000Z","speaker":string or null}` | Valid or Revoked, same fields as board 59 |
| 404 | `{"error":"Not found"}` | "We could not find this certificate. Check the certificate ID printed under the QR code and try again." |
| 429 | as Page 1 | "Too many lookups. Please try again in a minute." |
| other | any | "We couldn't check right now. Try again in a minute." |

**Display rules**
- Show `speaker` only when it is present.
- Show no minutes, no download, no LinkedIn button.
- An unexpected `state` means "couldn't check", never Valid.
- Fields are exactly the ones in the table, and nothing else is sent.

## Pre-flight check before going live (terminal, no key needed)
```bash
curl -s -o /dev/null -w "%{http_code}\n" https://one.descienceosclub.com/api/passport/check/DOSCLUB-PASS-2222-2222
curl -s -o /dev/null -w "%{http_code}\n" https://one.descienceosclub.com/api/certificate/check/OSF-AAAA-BBBB-CCCC
```
- Expected: `404` for both.
- A `500` from the Passport one means One's database migration is missing. Stop and tell the One side.
- A `404` from the certificate one before One confirms the deploy just means the route does not exist yet.
- Then open `/verify/passport/DOSCLUB-PASS-2222-2222` on OSF. Expected: the Not found state.
- Test the error state by pointing the base URL at an unreachable host in a preview deployment. Expected: "We couldn't check right now."
- Test a real ID only after a student has opened their Passport page in One (the ID is created on first visit).

## Rollback
If anything misbehaves, remove or flag off the new routes. They are independent of every existing page, so removing them cannot affect registrations.

## Done means
- The Passport page shows all four states plus the two error states exactly as above.
- The Certificate page shows Valid, Revoked, Not found, rate-limited and "couldn't check".
- No existing OSF route changed.
- No secrets in the repo, and no personal data on the pages or in the logs.
