import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { onLocalTestMachine } from "@/server/local-test";
import { MEMBER_SESSION_COOKIE, MEMBER_SESSION_MS, createMemberSession } from "@/server/identity/session";

// Same options as the real sign-in (src/server/identity/auth.ts memberCookieOptions); copied so this local route pulls in no sign-in provider code.
const COOKIE = { httpOnly: true, sameSite: "lax" as const, path: "/" }; // not Secure here: this route runs on plain http://localhost, where Safari and others drop a Secure cookie

// Local testing only (DC-356): /api/dev-login?email=... signs that member in on this machine and opens Home. Not found anywhere else.
export async function GET(req: Request) {
  if (!onLocalTestMachine()) return new NextResponse("Not found", { status: 404 });
  const email = new URL(req.url).searchParams.get("email")?.trim().toLowerCase() ?? "";
  const member = email ? await db.member.findUnique({ where: { emailKey: email }, select: { id: true, status: true } }) : null;
  if (!member || member.status === "DEACTIVATED") return new NextResponse("No such active member", { status: 404 });
  const token = await createMemberSession(member.id, { userAgent: req.headers.get("user-agent") ?? "local-test" });
  const res = NextResponse.redirect(new URL("/home", req.url));
  res.cookies.set(MEMBER_SESSION_COOKIE, token, { ...COOKIE, maxAge: Math.floor(MEMBER_SESSION_MS / 1000) });
  return res;
}
