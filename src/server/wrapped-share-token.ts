import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A shared Wrapped link carries its own credential: `<base64url userId>.<HMAC>`, the same shape as
 * the calendar feed token (src/server/calendar-feed-token.ts) but under its own key label, so it can
 * never pass as a session, feed or any other signed value. There is no per-link off switch: links stop
 * working when Wrapped closes (WRAPPED_CLOSES_AT), and bumping SHARE_TOKEN_VERSION ends them all.
 */
const SHARE_TOKEN_VERSION = "v1";
const MAX_USER_ID_LENGTH = 128;

function shareKey() {
  const secret = process.env.APP_AUTH_SECRET;
  if (!secret) throw new Error("APP_AUTH_SECRET is required.");
  return createHmac("sha256", secret).update(`infocus-wrapped-share/${SHARE_TOKEN_VERSION}`).digest();
}

function sign(userId: string) {
  return createHmac("sha256", shareKey()).update(`${SHARE_TOKEN_VERSION}:${userId}`).digest("base64url");
}

export function createWrappedShareToken(userId: string) {
  return `${Buffer.from(userId, "utf8").toString("base64url")}.${sign(userId)}`;
}

/** The user id a share token was issued for, or null when it is malformed or the signature is wrong. */
export function verifyWrappedShareToken(token: string | null | undefined): string | null {
  if (!token || token.length > 512) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedId, signature] = parts as [string, string];
  if (!/^[A-Za-z0-9_-]+$/.test(encodedId) || !/^[A-Za-z0-9_-]+$/.test(signature)) return null;
  const userId = Buffer.from(encodedId, "base64url").toString("utf8");
  if (!userId || userId.length > MAX_USER_ID_LENGTH) return null;
  if (Buffer.from(userId, "utf8").toString("base64url") !== encodedId) return null;
  let expected: Buffer;
  try {
    expected = Buffer.from(sign(userId));
  } catch {
    return null;
  }
  const candidate = Buffer.from(signature);
  return candidate.length === expected.length && timingSafeEqual(candidate, expected) ? userId : null;
}

export function wrappedSharePath(token: string) {
  return `/w/${token}`;
}
