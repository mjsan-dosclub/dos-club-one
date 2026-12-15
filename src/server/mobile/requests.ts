import "server-only";
import { z } from "zod";
import { HttpError } from "@/server/http";
import { cancelRequest, decideRequest, removeConnection, reportRequest } from "@/server/team";

const ACTIONS = ["accept", "decline", "block", "cancel", "remove"] as const;
const uuid = (id: string) => {
  if (!z.string().uuid().safeParse(id).success) throw new HttpError(404, "This request is no longer open.");
};

/** Answer, cancel or end one request from the phone (DC-333): the web's own functions, so the same rules and messages. */
export async function mobileRequestAction(memberId: string, id: string, body: unknown) {
  uuid(id);
  const action = (body && typeof body === "object" ? (body as { action?: unknown }).action : undefined) as (typeof ACTIONS)[number] | undefined;
  if (!action || !ACTIONS.includes(action)) throw new HttpError(422, "Choose what to do with this request.");
  if (action === "cancel") return cancelRequest(memberId, id);
  if (action === "remove") return removeConnection(memberId, id);
  return decideRequest(memberId, id, action);
}

/** Report and block (the web's board 73): the same reasons, the same private report to the club team. */
export async function mobileReportRequest(memberId: string, id: string, body: unknown) {
  uuid(id);
  const reason = body && typeof body === "object" ? (body as { reason?: unknown }).reason : undefined;
  return reportRequest(memberId, { requestId: id, reason });
}
