"use client";

import { useState, useTransition } from "react";
import { deleteRecipeAction, feedbackAction } from "@/app/actions";
import type { Sentiment } from "@/lib/types";

export function FeedbackBar({ recipeId, current }: { recipeId: string; current: Sentiment | null }) {
  const [sentiment, setSentiment] = useState(current);
  const [pending, start] = useTransition();
  function send(next: Sentiment) {
    setSentiment(next);
    start(async () => {
      await feedbackAction(recipeId, next);
    });
  }
  return (
    <div className="stack">
      <p className="section-label">How did it go?</p>
      <button className={sentiment === "loved" ? "button sage full" : "button quiet full"} type="button" disabled={pending} onClick={() => send("loved")}>
        Kids loved it
      </button>
      <button className={sentiment === "refused" ? "button primary full" : "button quiet full"} type="button" disabled={pending} onClick={() => send("refused")}>
        Kids wouldn’t touch it
      </button>
      <button className={sentiment === "mixed" ? "chip on" : "chip"} type="button" disabled={pending} onClick={() => send("mixed")}>
        It was fine
      </button>
    </div>
  );
}

export function DeleteRecipe({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  if (!open) {
    return (
      <button className="button quiet full" type="button" onClick={() => setOpen(true)}>
        Delete recipe
      </button>
    );
  }
  return (
    <div className="card stack">
      <p>Throw out {title}? It leaves this week as well.</p>
      <button className="button primary full" type="button" disabled={pending} onClick={() => start(() => deleteRecipeAction(id))}>
        Delete
      </button>
      <button className="button quiet full" type="button" onClick={() => setOpen(false)}>
        Keep it
      </button>
    </div>
  );
}
