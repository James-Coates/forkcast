import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { emptyState, MemoryRepository, type DatabaseState } from "@/lib/data/memory-repository";
import { SupabaseRepository } from "@/lib/data/supabase-repository";
import { importSeedRecipes } from "@/lib/seed/import";
import { loadStarterRecipes } from "@/lib/seed/parse";
import type { Repository } from "@/lib/data/repository";
import type { Actor } from "@/lib/types";

type HouseholdRef = { id: string; name: string; inviteCode: string };

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function loadDotEnv() {
  try {
    const text = await readFile(path.join(process.cwd(), ".env"), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq < 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (process.env[key] == null || process.env[key] === "") process.env[key] = value;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}

function pickHousehold(rows: HouseholdRef[]): HouseholdRef {
  const wanted = process.env.SEED_HOUSEHOLD_ID || process.env.SEED_INVITE_CODE;
  if (wanted) {
    const found = rows.find((row) => row.id === wanted || row.inviteCode === wanted);
    if (!found) fail(`No kitchen matches ${wanted}.`);
    return found;
  }
  if (rows.length === 1) return rows[0];
  if (rows.length === 0) {
    fail("No kitchen yet. Open the app, create the household, then run npm run seed again.");
  }
  fail("More than one kitchen. Set SEED_HOUSEHOLD_ID or SEED_INVITE_CODE.");
}

async function seedInto(repo: Repository, household: HouseholdRef) {
  const actor: Actor = { kind: "member", householdId: household.id, label: "Starter", userId: null, tokenId: null };
  const result = await importSeedRecipes({ repo, actor }, loadStarterRecipes());
  console.log(`${household.name}: ${result.created} new, ${result.updated} updated.`);
}

async function seedOverHttp() {
  const token = process.env.FORKCAST_TOKEN;
  if (!token) return false;
  const url = (process.env.FORKCAST_URL || "http://localhost:3000").replace(/\/$/, "");
  const response = await fetch(`${url}/api/v1/recipes/import`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ starter: true }),
  });
  const payload = (await response.json()) as { created?: number; updated?: number; error?: string };
  if (!response.ok) fail(payload.error || `Import failed (${response.status}).`);
  console.log(`Imported through ${url}: ${payload.created ?? 0} new, ${payload.updated ?? 0} updated.`);
  return true;
}

async function seedSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return false;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.from("households").select("id,name,invite_code");
  if (error) fail(error.message);
  const rows = (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    inviteCode: String(row.invite_code),
  }));
  await seedInto(new SupabaseRepository(client), pickHousehold(rows));
  return true;
}

async function seedLocalFile() {
  const file = path.join(process.cwd(), ".data", "store.json");
  let state: DatabaseState = emptyState();
  try {
    state = { ...emptyState(), ...JSON.parse(await readFile(file, "utf8")) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const household = pickHousehold(
    state.households.map((row) => ({ id: row.id, name: row.name, inviteCode: row.inviteCode })),
  );
  const repo = new MemoryRepository(state);
  await seedInto(repo, household);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(repo.exportState(), null, 2));
  console.log(`Wrote ${file}. Stop the dev server before this, or it may overwrite the file on the next save.`);
}

async function main() {
  await loadDotEnv();
  if (await seedOverHttp()) return;
  if (await seedSupabase()) return;
  await seedLocalFile();
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
