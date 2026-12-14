import Link from "next/link";
import { Settings } from "lucide-react";
import { AddBar } from "@/components/add-bar";
import { LiveList } from "@/components/live-list";
import { removeMealAction } from "@/app/actions";
import { getSessionActor } from "@/lib/auth/session";
import { greeting } from "@/lib/domain/week";
import { getRepository } from "@/lib/data/get-repository";
import { getList } from "@/lib/services/shopping";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export default async function HomePage() {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) return null;
  const list = await getList({ repo, actor });
  const open = list.items.filter((item) => !item.checked).slice(0, 6);
  const first = actor.label.split(" ")[0];
  const dinners = list.meals.filter((meal) => meal.mealType !== "lunch");
  const lunches = list.meals.filter((meal) => meal.mealType === "lunch");
  const lunchBit = lunches.length === 0 ? "" : lunches.length === 1 ? " A lunch is packed." : ` ${lunches.length} lunches packed.`;
  const dinnerLine =
    dinners.length === 0 && lunches.length === 0
      ? "The week is wide open."
      : dinners.length === 0
        ? "Lunch is in. Dinners still open."
        : dinners.length === 1
          ? `One dinner. Bold, but lonely.${lunchBit}`
          : dinners.length === 2
            ? `Two dinners down. One more and it’s a week.${lunchBit}`
            : `That’s a proper week.${lunchBit}`;

  return (
    <main className="screen">
      <LiveList householdId={actor.householdId} mode={isSupabaseConfigured() ? "supabase" : "poll"} />
      <header className="topbar">
        <div>
          <p className="eyebrow">{greeting()}</p>
          <h1>{first}</h1>
        </div>
        <Link className="icon-button" href="/settings" aria-label="Kitchen settings">
          <Settings size={20} />
        </Link>
      </header>
      <section className="card hero">
        <div>
          <p className="eyebrow" style={{ color: "rgba(58,32,24,0.7)" }}>
            This week
          </p>
          <h2>{dinnerLine}</h2>
        </div>
        {list.meals.length > 0 ? (
          <div className="pills">
            {list.meals.map((meal) => (
              <form key={meal.id} action={removeMealAction}>
                <input type="hidden" name="recipeId" value={meal.recipeId} />
                <button className="pill" type="submit">
                  {meal.title}
                  {meal.mealType === "lunch" ? " · lunch" : ""}
                  {meal.isBatchCook ? " · batch" : ""} · {meal.addedByLabel}
                </button>
              </form>
            ))}
          </div>
        ) : (
          <p>Swipe right for dinner. A lunch or two can come along.</p>
        )}
        <Link className="button primary" href="/plan">
          {list.meals.length ? "One more?" : "Plan this week"}
        </Link>
      </section>
      <section className="stack">
        <h2>While you’re thinking</h2>
        <AddBar placeholder="Nappies, lemons, the good olives…" />
      </section>
      <section className="stack">
        <div className="split">
          <h2>Already on the list</h2>
          <Link href="/list">Open it</Link>
        </div>
        {open.length === 0 ? (
          <p className="muted">Clear. A meal plan fills this, or add the thing you always forget.</p>
        ) : (
          open.map((item) => (
            <div key={item.id} className="list-row">
              <span className="check" aria-hidden />
              <div>
                <div className="name">
                  {item.name}
                  {item.quantityLabel ? <span className="muted"> · {item.quantityLabel}</span> : null}
                </div>
                <div className="small muted">{item.detail}</div>
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
