import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import type { Repository } from "@/lib/data/repository";
import { isSupabaseConfigured, createSupabaseServer } from "@/lib/supabase/clients";
import type { Actor } from "@/lib/types";

export const SESSION_COOKIE = "forkcast_session";

function secret() {
  return process.env.LOCAL_SESSION_SECRET || "forkcast-local-dev-only";
}

export function signSession(userId: string) {
  const body = Buffer.from(JSON.stringify({ userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 400 })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function readSessionToken(token: string | undefined): { userId: string } | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const actual = Buffer.from(sig);
  const wanted = Buffer.from(expected);
  if (actual.length !== wanted.length || !timingSafeEqual(actual, wanted)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as { userId?: string; exp?: number };
    if (!payload.userId || !payload.exp || payload.exp < Date.now()) return null;
    return { userId: payload.userId };
  } catch {
    return null;
  }
}

export const getAuthIdentity = cache(async (): Promise<{ userId: string } | null> => {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServer();
    try {
      const { data, error } = await supabase.auth.getClaims();
      const userId = !error && data?.claims?.sub ? data.claims.sub : null;
      return userId ? { userId } : null;
    } catch {
      return null;
    }
  }
  const jar = await cookies();
  return readSessionToken(jar.get(SESSION_COOKIE)?.value);
});

export const getSessionActor = cache(async (repo: Repository): Promise<Actor | null> => {
  const identity = await getAuthIdentity();
  if (!identity) return null;
  const profile = await repo.getProfile(identity.userId);
  if (!profile) return null;
  return {
    kind: "member",
    householdId: profile.householdId,
    label: profile.displayName,
    userId: profile.id,
    tokenId: null,
  };
});

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: (process.env.NEXT_PUBLIC_SITE_URL ?? "").startsWith("https"),
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  };
}
