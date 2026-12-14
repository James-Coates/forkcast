"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { importRecipesAction, importStarterAction } from "@/app/actions";

export function RecipeSeed({ empty }: { empty: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function report(result: { created: number; updated: number; error?: string }) {
    if (result.error) {
      setMessage(result.error);
      return;
    }
    const parts = [];
    if (result.created) parts.push(`${result.created} new`);
    if (result.updated) parts.push(`${result.updated} refreshed`);
    setMessage(parts.length ? `In the book: ${parts.join(", ")}.` : "Nothing new in that file.");
    router.refresh();
  }

  return (
    <section className="card stack">
      <div>
        <p className="eyebrow">Starter kitchen</p>
        <h2>{empty ? "The book can start full." : "Bring in a recipe file."}</h2>
        <p className="muted">
          Seventeen family recipes are already in the app: dinners, a couple of lunches, and the batch tuna pitta filling. Loading them
          again refreshes a recipe when the title matches.
        </p>
      </div>
      <div className="split">
        <button className="button sage" type="button" disabled={pending} onClick={() => start(async () => report(await importStarterAction()))}>
          {pending ? "Loading…" : "Load starter recipes"}
        </button>
        <label className="button quiet">
          Drop a JSON file
          <input
            type="file"
            accept="application/json,.json"
            hidden
            disabled={pending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              start(async () => {
                try {
                  report(await importRecipesAction(JSON.parse(await file.text()) as unknown));
                } catch {
                  setMessage("That file isn’t JSON.");
                }
              });
            }}
          />
        </label>
      </div>
      {message ? <p className="small">{message}</p> : null}
    </section>
  );
}
