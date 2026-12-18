"use client";

import { useState } from "react";
import { AddBar } from "@/components/add-bar";
import { useShoppingList } from "@/components/use-shopping-list";
import { displayName } from "@/lib/domain/names";
import type { ListView } from "@/lib/services/shopping";

export function KitchenPanel({ initial }: { initial: ListView }) {
  const { list, pending, drop, run, finishShopAction } = useShoppingList(initial);
  const [confirm, setConfirm] = useState(false);

  return (
    <>
      <section className="stack">
        <h2>Add to the list</h2>
        <p className="muted">Nappies, toilet paper, anything the recipes don’t cover. Either of you can add it.</p>
        <AddBar placeholder="Nappies, toilet paper, the good olives…" />
      </section>

      {list.items.length > 0 ? (
        <details className="quiet-block">
          <summary>Change what’s on the list</summary>
          <ul className="edit-list">
            {list.items.map((item) => (
              <li key={item.id}>
                <span>
                  {displayName(item.name, item.quantity, item.unit)}
                  {item.quantityLabel ? <small> {item.quantityLabel}</small> : null}
                </span>
                <button type="button" disabled={pending || item.id.startsWith("tmp-")} onClick={() => drop(item.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="muted">The list is clear.</p>
      )}

      {list.week ? (
        confirm ? (
          <div className="stack">
            <p>Finish this shop? Anything still unticked comes back next time.</p>
            <button
              className="button primary"
              type="button"
              disabled={pending}
              onClick={() =>
                run(async () => {
                  const next = await finishShopAction();
                  setConfirm(false);
                  return next;
                })
              }
            >
              That’s the shop
            </button>
            <button className="button quiet" type="button" onClick={() => setConfirm(false)}>
              Not yet
            </button>
          </div>
        ) : (
          <button className="button quiet" type="button" onClick={() => setConfirm(true)}>
            Finish this shop
          </button>
        )
      ) : null}
    </>
  );
}
