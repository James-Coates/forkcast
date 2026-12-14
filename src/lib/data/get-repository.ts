import "server-only";
import path from "path";
import { getFileRepository } from "@/lib/data/file-repository";
import type { Repository } from "@/lib/data/repository";
import { SupabaseRepository } from "@/lib/data/supabase-repository";
import { createServiceClient, isSupabaseConfigured } from "@/lib/supabase/clients";

const globalStore = globalThis as unknown as { __forkcastSupabase?: SupabaseRepository };

export function getRepository(): Repository {
  if (isSupabaseConfigured()) {
    if (!globalStore.__forkcastSupabase) globalStore.__forkcastSupabase = new SupabaseRepository(createServiceClient());
    return globalStore.__forkcastSupabase;
  }
  if (process.env.VERCEL) {
    throw new Error(
      "Forkcast on Vercel needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return getFileRepository(path.join(process.cwd(), ".data", "store.json"));
}
