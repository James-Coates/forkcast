import { createHash, randomBytes, timingSafeEqual } from "crypto";

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generateApiToken(): { token: string; hash: string; prefix: string } {
  const token = `fc_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token), prefix: token.slice(0, 10) };
}

export function tokenMatches(token: string, hash: string): boolean {
  const actual = Buffer.from(hashToken(token));
  const expected = Buffer.from(hash);
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

const INVITE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeInviteCode(): string {
  const bytes = randomBytes(6);
  return Array.from(bytes, (byte) => INVITE[byte % INVITE.length]).join("");
}
