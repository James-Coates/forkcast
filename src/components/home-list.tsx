"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LIST_EVENT, type ListBusEvent, type PendingPreview } from "@/components/list-bus";

export function HomeListPreview({ items }: { items: PendingPreview[] }) {
  const [rows, setRows] = useState(items);
  useEffect(() => setRows(items), [items]);
  useEffect(() => {
    function onList(event: Event) {
      const detail = (event as CustomEvent<ListBusEvent>).detail;
      if (detail.type === "pending") {
        setRows((current) => [detail.item, ...current.filter((row) => row.id !== detail.item.id)].slice(0, 6));
      } else if (detail.type === "failed") {
        setRows((current) => current.filter((row) => row.id !== detail.tempId));
      } else if (detail.list) {
        setRows(
          detail.list.items
            .filter((item) => !item.checked)
            .slice(0, 6)
            .map((item) => ({
              id: item.id,
              name: item.name,
              quantityLabel: item.quantityLabel,
              detail: item.detail,
            })),
        );
      }
    }
    window.addEventListener(LIST_EVENT, onList);
    return () => window.removeEventListener(LIST_EVENT, onList);
  }, []);

  return (
    <section className="stack">
      <div className="split">
        <h2>Already on the list</h2>
        <Link href="/list" prefetch>
          Open it
        </Link>
      </div>
      {rows.length === 0 ? (
        <p className="muted">Clear. A meal plan fills this, or add the thing you always forget.</p>
      ) : (
        rows.map((item) => (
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
  );
}
