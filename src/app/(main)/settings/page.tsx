import { SettingsPanel } from "@/components/settings-panel";
import { getSessionActor } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { getHouseholdView } from "@/lib/services/household";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const view = await getHouseholdView({ repo, actor });
  return (
    <main className="screen">
      <header>
        <p className="eyebrow">Household</p>
        <h1>Settings</h1>
      </header>
      <SettingsPanel
        household={view.household}
        members={view.members}
        staples={view.staples}
        tokens={view.tokens}
        localMode={!isSupabaseConfigured()}
      />
    </main>
  );
}
