import { hashToken } from "@/lib/auth/tokens";
import type { Repository } from "@/lib/data/repository";
import { ServiceError } from "@/lib/services/errors";
import type { Actor } from "@/lib/types";

export async function resolveActor(
  authorizationHeader: string | null,
  repo: Pick<Repository, "authenticateToken" | "touchToken">,
  getSession: () => Promise<Actor | null>,
): Promise<Actor> {
  const header = authorizationHeader?.trim() ?? "";
  if (header.toLowerCase().startsWith("bearer ")) {
    const token = header.slice(7).trim();
    if (!token) throw new ServiceError(401, "Invalid or revoked token");
    const auth = await repo.authenticateToken(hashToken(token));
    if (!auth || auth.token.revokedAt) throw new ServiceError(401, "Invalid or revoked token");
    await repo.touchToken(auth.token.id);
    return {
      kind: "bot",
      householdId: auth.token.householdId,
      label: auth.token.name,
      userId: null,
      tokenId: auth.token.id,
    };
  }
  if (header.toLowerCase().startsWith("bearer")) throw new ServiceError(401, "Invalid or revoked token");

  const session = await getSession();
  if (!session) throw new ServiceError(401, "Sign in required");
  return session;
}
