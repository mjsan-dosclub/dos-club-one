import * as t from "./templates";
import type { Email } from "./templates";

// The list behind /platform/email-templates (DC-234): one row per template function in templates.ts, with when it is sent, who gets it
// and made-up sample data for the preview. tests/unit/email-catalog.test.ts fails when a template has no row. Sample data never uses a real person.
export type CatalogVariant = { label: string; build: () => Email };
export type CatalogRow = { id: string; fn: string; name: string; when: string; who: string; variants: CatalogVariant[] };

const URL = "https://one.example.test";
const ep = { episodeTitle: "Your First Open Source Contribution", sessionDate: "4 Dec 2026" };

export const EMAIL_CATALOG: CatalogRow[] = [
  { id: "studentInvite", fn: "studentInvite", name: "Seat invite", when: "A college admin adds a student, or resends an invite.", who: "The student, at the address the college gave.",
    variants: [{ label: "Sample", build: () => t.studentInvite({ firstName: "Meena", chapterName: "Sample College of Engineering", inviteUrl: `${URL}/invite/sample` }) }] },
  { id: "paidWelcome", fn: "paidWelcome", name: "Welcome after payment", when: "A student's joining payment on the OSF site is confirmed.", who: "The student who paid.",
    variants: [{ label: "Sample", build: () => t.paidWelcome({ firstName: "Meena", inviteUrl: `${URL}/invite/sample`, receiptNo: "RCPT-0001", paidOn: "5 Dec 2026", amountRupees: 1000 }) }] },
  { id: "chapterStarted", fn: "chapterStarted", name: "Chapter has started", when: "A chapter starts, for a student who asked to be reminded.", who: "That student.",
    variants: [{ label: "Sample", build: () => t.chapterStarted({ firstName: "Meena", chapterName: "Sample College of Engineering", signInUrl: `${URL}/sign-in` }) }] },
  { id: "renewalReminder", fn: "renewalReminder", name: "Chapter renewal reminder", when: "Before a chapter ends: 30, 14, 7 and 1 days before, and on the last day.", who: "The college admin.",
    variants: ([30, 14, 7, 1, 0] as const).map((daysLeft) => ({ label: daysLeft === 0 ? "Last day" : `${daysLeft} days left`, build: () => t.renewalReminder({ adminName: "Dr. Sample", chapterName: "Sample College of Engineering", endDate: "14 Nov 2027", daysLeft, seatsUsed: 60, seatsTotal: 75 }) })) },
  { id: "renewalRecorded", fn: "renewalRecorded", name: "Renewal recorded", when: "Super Admin records a college renewal.", who: "The college admin and the chapter's extra address.",
    variants: [{ label: "Confirmed", build: () => t.renewalRecorded({ adminName: "Dr. Sample", chapterName: "Sample College of Engineering", termStart: "15 Nov 2027", termEnd: "14 Nov 2028", seats: 75, students: 60, waiting: false, subscriptionUrl: `${URL}/college/subscription` }) },
      { label: "Waiting for the college to choose students", build: () => t.renewalRecorded({ adminName: "Dr. Sample", chapterName: "Sample College of Engineering", termStart: "15 Nov 2027", termEnd: "14 Nov 2028", seats: 40, students: 60, waiting: true, subscriptionUrl: `${URL}/college/subscription` }) }] },
  { id: "approvalRequest", fn: "approvalRequest", name: "Sign-in approval request", when: "Not sent by any code yet.", who: "The college admin (planned).",
    variants: [{ label: "Sample", build: () => t.approvalRequest({ adminName: "Dr. Sample", chapterName: "Sample College of Engineering", signedInEmail: "meena@example.test", provider: "Google", enrolledName: "Meena Ramesh", enrolledEmail: "meena.r@example.test", approveUrl: `${URL}/approve/sample` }) }] },
  { id: "approvalResult", fn: "approvalResult", name: "Sign-in approval result", when: "Not sent by any code yet.", who: "The student (planned).",
    variants: [{ label: "Approved", build: () => t.approvalResult({ firstName: "Meena", chapterName: "Sample College of Engineering", approved: true, signInUrl: `${URL}/sign-in` }) },
      { label: "Not approved", build: () => t.approvalResult({ firstName: "Meena", chapterName: "Sample College of Engineering", approved: false, signInUrl: `${URL}/sign-in` }) }] },
  { id: "claimDecision", fn: "claimDecision", name: "Renewal claim decision", when: "Super Admin approves or rejects a student's renewal claim.", who: "The student.",
    variants: [{ label: "Approved", build: () => t.claimDecision({ firstName: "Meena", approved: true, renewUrl: `${URL}/renew` }) },
      { label: "Rejected, with a reason", build: () => t.claimDecision({ firstName: "Meena", approved: false, reason: "We could not match your name to the college list.", renewUrl: `${URL}/renew` }) }] },
  { id: "paymentFailed", fn: "paymentFailed", name: "Renewal payment failed", when: "A student's renewal payment fails.", who: "The student.",
    variants: [{ label: "Sample", build: () => t.paymentFailed({ firstName: "Meena", retryUrl: `${URL}/renew` }) }] },
  { id: "certificateIssued", fn: "certificateIssued", name: "Certificate ready", when: "A participation certificate is issued.", who: "The student.",
    variants: [{ label: "Sample", build: () => t.certificateIssued({ firstName: "Meena", ...ep, certificateUrl: `${URL}/certificates`, verifyUrl: `${URL}/verify/OSF-SAMPLE-0001` }) }] },
  { id: "speakerCertificate", fn: "speakerCertificate", name: "Speaker certificate", when: "A speaker certificate is issued.", who: "The speaker.",
    variants: [{ label: "Sample", build: () => t.speakerCertificate({ firstName: "Anita", ...ep, certificateUrl: `${URL}/speaker-certificate/sample`, verifyUrl: `${URL}/verify/OSF-SAMPLE-0002` }) }] },
  { id: "speakerThankYou", fn: "speakerThankYou", name: "Speaker pitch thank-you", when: "A speaker pitch is received (the speaker form on the OSF site).", who: "The speaker who sent the pitch.",
    variants: [{ label: "With domain and call time", build: () => t.speakerThankYou({ name: "Anita Rao", title: "Reading real code", domainLabel: "Open source", callTime: "Tuesday 10 AM to 12 PM IST" }) },
      { label: "Without domain and call time", build: () => t.speakerThankYou({ name: "Anita Rao", title: "Reading real code" }) }] },
  { id: "osfLoungeCode", fn: "osfLoungeCode", name: "Lounge code", when: "The OSF site asks One to send a code for an Open Source Fridays lounge.", who: "The student who asked.",
    variants: [{ label: "Sample", build: () => t.osfLoungeCode({ code: "482175", episode: 20, expiresInMinutes: 10 }) }] },
  { id: "osfSpeakerPitchReceived", fn: "osfSpeakerPitchReceived", name: "Speaker pitch received (from OSF)", when: "The OSF site passes on a speaker pitch.", who: "The speaker who sent the pitch.",
    variants: [{ label: "Sample", build: () => t.osfSpeakerPitchReceived({ name: "Anita Rao", pitchTitle: "Reading real code", domainLabel: "Open source", callTime: "Tuesday 10 AM to 12 PM IST" }) }] },
  { id: "osfSpeakerPitchAlert", fn: "osfSpeakerPitchAlert", name: "Speaker pitch alert", when: "The OSF site passes on a speaker pitch.", who: "The OSF admins.",
    variants: [{ label: "Sample", build: () => t.osfSpeakerPitchAlert({ pitchTitle: "Reading real code", speakerName: "Anita Rao", adminUrl: `${URL}/pitches` }) }] },
  { id: "finishRegistrationReminder", fn: "finishRegistrationReminder", name: "Finish your registration", when: "Super Admin presses Send reminder on the Students page.", who: "A member who signed in but has not finished the first-time form.",
    variants: [{ label: "Sample", build: () => t.finishRegistrationReminder({ firstName: "Meena", signInUrl: `${URL}/sign-in` }) }] },
  { id: "newRegistrationAlert", fn: "newRegistrationAlert", name: "New registration alert", when: "A member finishes the first-time registration.", who: "The DOS Club inbox.",
    variants: [{ label: "Sample", build: () => t.newRegistrationAlert({ name: "Meena Sample", email: "meena@example.test", college: "Sample College of Engineering", chapter: "Sample College of Engineering", when: "9 Dec 2026, 3:30 PM" }) }] },
  { id: "registrationReset", fn: "registrationReset", name: "Registration reset", when: "Super Admin or Admin resets a student's registration.", who: "That student.",
    variants: [{ label: "Sample", build: () => t.registrationReset({ firstName: "Meena", signInUrl: `${URL}/sign-in` }) }] },
  { id: "corporatePaymentConfirmation", fn: "corporatePaymentConfirmation", name: "Corporate payment confirmation", when: "A company pays for a corporate supporting membership.", who: "The company contact, and a copy to the club.",
    variants: [{ label: "To the company", build: () => t.corporatePaymentConfirmation({ company: "Sample Technologies Pvt Ltd", contact: "Ravi", gstin: "29ABCDE1234F1Z5", price: 25000, gatewayCharge: 750, amountRupees: 25750, paidOn: "5 Dec 2026", paymentRef: "pay_SAMPLE0001" }) },
      { label: "Copy to the club", build: () => t.corporatePaymentConfirmation({ company: "Sample Technologies Pvt Ltd", contact: "Ravi", price: 25000, gatewayCharge: 750, amountRupees: 25750, paidOn: "5 Dec 2026", paymentRef: "pay_SAMPLE0001", clubCopy: true }) }] },
  { id: "osfOutreachInvite", fn: "osfOutreachInvite", name: "Invitation batch", when: "The OSF site sends an invitation to a list of contacts.", who: "The contacts on that list (they can unsubscribe).",
    variants: [{ label: "Sample", build: () => t.osfOutreachInvite({ subject: "Open Source Fridays, Episode 21", body: "Join us this Friday for a live session.\n\nBring a question for the speaker.", unsubscribeUrl: `${URL}/unsubscribe?t=sample` }) }] },
  { id: "teamRequestReceived", fn: "teamRequestReceived", name: "Teammate request waiting", when: "A student asks another to team up for a hackathon, and once more after 48 hours if still unanswered.", who: "The student who was asked (not if their Intro requests switch is off).",
    variants: [{ label: "New request", build: () => t.teamRequestReceived({ firstName: "Meena", hackathon: "Sample Hackathon 2027", url: `${URL}/zing/connect` }) },
      { label: "Reminder", build: () => t.teamRequestReceived({ firstName: "Meena", hackathon: "Sample Hackathon 2027", url: `${URL}/zing/connect`, reminder: true }) }] },
  { id: "teamRequestAccepted", fn: "teamRequestAccepted", name: "Team request accepted", when: "The student asked says yes. (A decline sends no email.)", who: "The student who sent the request.",
    variants: [{ label: "Sample", build: () => t.teamRequestAccepted({ firstName: "Meena", hackathon: "Sample Hackathon 2027", url: `${URL}/zing/connect` }) }] },
  { id: "memberReportAlert", fn: "memberReportAlert", name: "Member report alert", when: "A student reports another student from a team request.", who: "Every active Super Admin.",
    variants: [{ label: "Sample", build: () => t.memberReportAlert({ number: "R-0001", reason: "Spam or off-topic message", url: `${URL}/hackathons/reports?id=sample` }) }] },
];

export const findTemplate = (id: string): CatalogRow | null => EMAIL_CATALOG.find((r) => r.id === id) ?? null;
