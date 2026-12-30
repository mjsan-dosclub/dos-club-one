import "server-only";
import { db } from "@/lib/db";
import { profileComplete } from "@/lib/validation/member";
import { sha256Hex } from "@/server/auth/crypto";
import { normaliseEmail, resolveIdentity, type Lookups, type Member, type Outcome, type Provider, type ProviderProfile } from "./resolve";
import { audit } from "@/server/audit";
import { chapterBlockOf, createMemberSession, createTakeoverTicket, hasOtherActiveSession, type ChapterBlock } from "./session";

const PROVIDER = { google: "GOOGLE", microsoft: "MICROSOFT", github: "GITHUB", apple: "APPLE" } as const satisfies Record<Provider, string>;

export type SignInResult = {
  outcome: Outcome;
  sessionToken?: string;
  /** Set instead of a session when the account is already open on another device: the person must choose "Continue here" (I11). */
  takeoverTicket?: string;
  /** Whether first-time registration is done (only for a signed-in outcome). */
  registered?: boolean;
  /** For a blocked outcome: when access was removed. */
  deactivatedAt?: Date | null;
  /** Signed in correctly, but the student's chapter has not started, has ended or is suspended (canvas 06): no session is opened. */
  chapterBlock?: ChapterBlock;
};

// DC-366: why a student could not get in, for the Super Admin's audit log. Reason and record id only: no email, address or device.
const NAME = { google: "Google", github: "GitHub", microsoft: "Microsoft", apple: "Apple" } as const;
const REFUSALS: Record<string, (p: string) => string> = {
  invite_email_mismatch: (p) => `Different account: the ${p} email is not the invited email, or is not verified`,
  not_enrolled: (p) => `Not on the student list (${p})`,
  email_unverified: (p) => `Email not verified by ${p}`,
  provider_already_linked: (p) => `A different ${p} account is already linked to this student`,
  identity_belongs_to_other_member: (p) => `This ${p} account belongs to another student`,
  deactivated: (p) => `Account deactivated (${p})`,
  chapter_not_started: (p) => `Chapter has not started (${p})`,
  chapter_expired: (p) => `Chapter has ended (${p})`,
  chapter_suspended: (p) => `Chapter is suspended (${p})`,
};
async function logRefusal(memberId: string | null, code: string, provider: keyof typeof NAME) {
  await audit(db, { actorId: null, action: "member.sign_in.refused", entity: "member", entityId: memberId, reason: REFUSALS[code]?.(NAME[provider]) ?? `${code} (${NAME[provider]})` });
}

/**
 * Database side of student sign-in. Loads what the pure resolver needs, asks it, then applies the outcome
 * (link identity, consume invite, activate member, open the single session) in one transaction.
 * `inviteToken` is the raw one-time token from the invite link; only its hash is stored (I03).
 */
export async function signInWithProfile(profile: ProviderProfile, inviteToken?: string | null, ctx: { ip?: string | null; userAgent?: string | null; now?: Date; currentSessionToken?: string | null; kind?: "WEB" | "PHONE" } = {}): Promise<SignInResult> {
  const now = ctx.now ?? new Date();
  const provider = PROVIDER[profile.provider];

  const link = await db.identityLink.findUnique({ where: { provider_providerUserId: { provider, providerUserId: profile.providerUserId } } });
  const found = inviteToken ? await db.invite.findUnique({ where: { tokenHash: sha256Hex(inviteToken) } }) : null;
  const invite = found && !found.usedAt && found.expiresAt > now ? found : null; // used or expired = as if no invite
  const byEmail = profile.email ? await db.member.findUnique({ where: { emailKey: normaliseEmail(profile.email) } }) : null;

  const ids = [...new Set([link?.memberId, invite?.memberId, byEmail?.id].filter((x): x is string => !!x))];
  const rows = ids.length ? await db.member.findMany({ where: { id: { in: ids } }, include: { identities: { select: { provider: true } } } }) : [];
  const toMember = (r: (typeof rows)[number]): Member => ({ memberId: r.id, email: r.email, active: r.status !== "DEACTIVATED" });
  const lookups: Lookups = {
    linkedMemberId: () => link?.memberId ?? null,
    enrolledByEmail: (e) => (byEmail && byEmail.emailKey === e ? toMember(rows.find((r) => r.id === byEmail.id)!) : null),
    member: (id) => {
      const r = rows.find((x) => x.id === id);
      return r ? toMember(r) : null;
    },
    memberHasProvider: (id, p) => !!rows.find((x) => x.id === id)?.identities.some((i) => i.provider === PROVIDER[p]),
  };

  const outcome = resolveIdentity({ profile, inviteMemberId: invite?.memberId ?? null }, lookups);
  const who = invite?.memberId ?? link?.memberId ?? byEmail?.id ?? null;
  if (outcome.kind !== "signed_in") await logRefusal(who, outcome.kind === "blocked" ? "deactivated" : outcome.reason, profile.provider);
  if (outcome.kind === "blocked") return { outcome, deactivatedAt: rows.find((r) => r.id === (link?.memberId ?? invite?.memberId ?? byEmail?.id))?.deactivatedAt ?? null };
  if (outcome.kind !== "signed_in") return { outcome };

  await db.$transaction(async (tx) => {
    if (outcome.linkNew) await tx.identityLink.create({ data: { memberId: outcome.memberId, provider, providerUserId: profile.providerUserId } });
    if (invite && invite.memberId === outcome.memberId) await tx.invite.update({ where: { id: invite.id }, data: { usedAt: now } });
    await tx.member.updateMany({ where: { id: outcome.memberId, status: "INVITED" }, data: { status: "ACTIVE", activatedAt: now } });
  });
  const mem = await db.member.findUnique({ where: { id: outcome.memberId }, select: { registeredAt: true, mobile: true, college: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true, expiresOn: true, chapter: true } });
  const registered = !!mem && profileComplete(mem);
  const chapterBlock = chapterBlockOf(mem?.chapter ?? null, now, mem?.expiresOn ?? null);
  if (chapterBlock) {
    await logRefusal(outcome.memberId, `chapter_${chapterBlock.reason}`, profile.provider);
    return { outcome, registered, chapterBlock };
  }
  if (await hasOtherActiveSession(outcome.memberId, ctx.currentSessionToken, now, ctx.kind ?? "WEB")) return { outcome, takeoverTicket: createTakeoverTicket(outcome.memberId, now), registered };
  const sessionToken = await createMemberSession(outcome.memberId, ctx);
  return { outcome, sessionToken, registered };
}
