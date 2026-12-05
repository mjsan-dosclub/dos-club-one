# Email templates (owner's design, from the shared artifact "DOS Club ONE emails")
Reference copies of the owner's 10 templates (tpl-N.html and tpl-N.txt). The logo image is replaced by the text LOGO in these files; the real emails
link the hosted logo `/brand/dos-club-logo.png` (many mail apps, Gmail included, do not show embedded `data:` images). Names and numbers are samples.
All emails are sent through the email module (Amazon SES over SMTP, DC-157) and written in the same look as these templates.

## What exists (10)
| # | Name | When | Status |
|---|---|---|---|
| 0 | Student invite | A chapter invites a student | Built in M2 step 5 (src/server/email/templates/student-invite.ts) |
| 1 | Paid welcome | Individual, after Razorpay | Reuse (payment milestone) |
| 2 | Approved | Student, after approval | On hold: conflicts with DC-011 (invite only) |
| 3 | Approval request | To college admin | On hold: same conflict |
| 4 | Not approved | Student, declined | On hold: same conflict |
| 5 | Renewal 30 days | College admin and additional email | Built (DC-206): one template for 30, 14, 7, 1 and 0 days, sent by the daily job |
| 6 | Renewal 7 days | College admin and additional email | Built, same template (DC-206) |
| 7 | Renewal ended | Day the term ends, grace starts | Built, same template (DC-206) |
| 8 | Payment failed | Individual | Reuse (payment milestone) |
| 9 | Certificate | After a session | Reuse (M3) |

## Missing (to create in the same style when their milestone starts)
| Email | Why | When |
|---|---|---|
| Account locked alert to Super Admin | Five wrong codes (canvas 16). Built now as plain text; restyle | M2 (built) |
| Two-step verification was reset | A Super Admin resets someone's authenticator; the person is told | M2 |
| Password was changed | Security notice to the admin after the first-sign-in change | M2 |
| Your chapter has started | The "Remind me by email" button on the Chapter not active card (canvas 06) | M2 or M3 (needs a daily job) |
| Your Friday session link | "Invite-only Zoom with a personal join link" (SCOPE), if sent by email | M3 |

## Optional, owner to decide
Seat removed notice to the student; one reminder after 7 days of an incomplete profile (SCOPE N06, may be push or in-app only); a generic wrapper for Super Admin campaigns (Events, Campaigns).
