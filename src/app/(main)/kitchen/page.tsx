import Link from "next/link";
import { InstallPrompt } from "@/components/install-app";
import { KitchenPanel } from "@/components/kitchen-panel";
import { LiveList } from "@/components/live-list";
import { getSessionActor } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { getList } from "@/lib/services/shopping";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export const metadata = { title: "Kitchen" };

export default async function KitchenPage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const list = await getList({ repo, actor });
  return (
    <main className="screen">
      <LiveList householdId={actor.householdId} mode={isSupabaseConfigured() ? "supabase" : "poll"} />
      <header>
        <p className="eyebrow">Forkcast</p>
        <h1>Kitchen</h1>
        <p className="muted">Shop and cook stay up front. Extra shopping, recipe choices and the household live here, so the week still works when the butler is quiet.</p>
      </header>
      <KitchenPanel initial={list} />
      <section className="stack">
        <h2>This week’s recipes</h2>
        <p className="muted">Mark one for this week, not now, or save it for later. The butler can plan the week too. This is the same choice, on the phone.</p>
        <Link className="button quiet" href="/plan">
          Review recipes
        </Link>
      </section>
      <section className="stack">
        <h2>Cookbook</h2>
        <Link className="button quiet" href="/recipes">
          All recipes
        </Link>
      </section>
      <InstallPrompt />
      <section className="stack">
        <h2>Household</h2>
        <p className="muted">Sharing, staples, and the butler.</p>
        <Link className="button quiet" href="/settings">
          Settings
        </Link>
      </section>
    </main>
  );
}
