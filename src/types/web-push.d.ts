// web-push 4.0.0 ships no types. Only what src/server/push.ts uses (checked against node_modules/web-push/src/index.js).
declare module "web-push" {
  export type PushSubscriptionInput = { endpoint: string; keys: { p256dh: string; auth: string } };
  export class WebPushError extends Error { statusCode: number; }
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(subscription: PushSubscriptionInput, payload?: string, options?: { TTL?: number; timeout?: number; urgency?: "very-low" | "low" | "normal" | "high" }): Promise<{ statusCode: number }>;
}
