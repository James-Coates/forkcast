import { AddBar } from "@/components/add-bar";
import { LiveList } from "@/components/live-list";
import { ShoppingList } from "@/components/shopping-list";
import { getSessionActor } from "@/lib/auth/session";
import { formatWeek } from "@/lib/domain/week";
import { getRepository } from "@/lib/data/get-repository";
import { getList } from "@/lib/services/shopping";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export const metadata = { title: "List" };

export default async function ListPage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const list = await getList({ repo, actor });
  return (
    <main className="screen">
      <LiveList householdId={actor.householdId} mode={isSupabaseConfigured() ? "supabase" : "poll"} />
      <header>
        <p className="eyebrow">{list.week ? `Week of ${formatWeek(list.week.startsOn)}` : "Shopping"}</p>
        <h1>The list</h1>
        <p className="muted">Milk, bread, eggs and fruit let themselves in. Everything else is on you.</p>
      </header>
      <AddBar placeholder="Toilet paper, if we’re being honest…" />
      <ShoppingList initial={list} />
    </main>
  );
}
