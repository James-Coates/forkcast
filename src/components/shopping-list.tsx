"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Check, Trash2 } from "lucide-react";
import { decideStapleAction, finishShopAction, removeItemAction, toggleItemAction } from "@/app/actions";
import { Confetti } from "@/components/confetti";
import { LIST_EVENT, hushRefresh, type ListBusEvent } from "@/components/list-bus";
import { tap, toast } from "@/components/toast";
import { SECTIONS, type ListItem, type Section } from "@/lib/types";
import type { ListView } from "@/lib/services/shopping";

function withProgress(list: ListView): ListView {
  return {
    ...list,
    progress: {
      total: list.items.length,
      checked: list.items.filter((item) => item.checked).length,
    },
  };
}

function pendingRow(item: { id: string; name: string; quantityLabel: string; detail: string }): ListView["items"][number] {
  const blank: ListItem = {
    id: item.id,
    householdId: "",
    weekId: "",
    key: item.id,
    name: item.name,
    quantity: null,
    unit: null,
    baseQuantity: null,
    baseUnit: null,
    section: "Other",
    sources: [],
    detail: item.detail,
    addedByLabel: "",
    checked: false,
    checkedAt: null,
    checkedByLabel: null,
    createdAt: new Date().toISOString(),
  };
  return { ...blank, quantityLabel: item.quantityLabel };
}

export function ShoppingList({ initial, shoppable = true }: { initial: ListView; shoppable?: boolean }) {
  const [list, setList] = useState(initial);
  const [shop, setShop] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [burst, setBurst] = useState(0);
  const [pending, start] = useTransition();
  const sawComplete = useRef(false);
  const busy = useRef(false);
  useEffect(() => {
    if (!busy.current) setList(initial);
  }, [initial]);
  useEffect(() => {
    function onList(event: Event) {
      const detail = (event as CustomEvent<ListBusEvent>).detail;
      if (detail.type === "pending") {
        busy.current = true;
        setList((current) => withProgress({ ...current, items: [pendingRow(detail.item), ...current.items] }));
      } else if (detail.type === "failed") {
        busy.current = false;
        setList((current) => withProgress({ ...current, items: current.items.filter((row) => row.id !== detail.tempId) }));
      } else if (detail.list) {
        busy.current = false;
        setList(detail.list);
      }
    }
    window.addEventListener(LIST_EVENT, onList);
    return () => window.removeEventListener(LIST_EVENT, onList);
  }, []);
  useEffect(() => {
    const complete = list.progress.total > 0 && list.progress.checked === list.progress.total;
    if (complete && !sawComplete.current) setBurst((value) => value + 1);
    sawComplete.current = complete;
  }, [list.progress.checked, list.progress.total]);

  const groups = SECTIONS.map((section) => ({
    section,
    items: list.items.filter((item) => item.section === section && (!shop || !item.checked)),
  })).filter((group) => group.items.length > 0);
  const done = list.items.filter((item) => item.checked);

  function run(work: () => Promise<ListView | void>) {
    start(async () => {
      const next = await work();
      if (next) setList(next);
    });
  }

  return (
    <div className={shop ? "shop stack" : "stack"}>
      <Confetti signal={burst} />
      {shoppable ? (
        <div className="split">
          <p className="small muted">
            {list.progress.total === 0
              ? "Nothing to buy. Suspicious."
              : list.progress.checked === list.progress.total
                ? "That’s the lot."
                : `${list.progress.total - list.progress.checked} still playing hard to get`}
          </p>
          <button className={`chip ${shop ? "on" : ""}`} type="button" onClick={() => setShop((value) => !value)} aria-pressed={shop}>
            {shop ? "In the aisle" : "Shop mode"}
          </button>
        </div>
      ) : null}

      {list.pendingStaples.map((staple) => (
        <div className="banner" key={staple.name}>
          <strong>{staple.name} this week, or are we being brave?</strong>
          <p className="small">Milk, bread, eggs and fruit are already on there. This one waits to be asked.</p>
          <div className="add-row">
            <button className="button primary" type="button" disabled={pending} onClick={() => run(() => decideStapleAction(staple.name, true))}>
              Yes, obviously
            </button>
            <button className="button quiet" type="button" disabled={pending} onClick={() => run(() => decideStapleAction(staple.name, false))}>
              Not this time
            </button>
          </div>
        </div>
      ))}

      {groups.map((group) => (
        <section key={group.section}>
          <h3 className="section-label">{group.section}</h3>
          {group.items.map((item) => (
            <Row
              key={item.id}
              item={item}
              pending={pending}
              onToggle={() => flip(item.id, !item.checked)}
              onRemove={() => drop(item.id)}
            />
          ))}
        </section>
      ))}

      {shop && done.length > 0 ? (
        <section>
          <h3 className="section-label">Already bagged</h3>
          {done.map((item) => (
            <Row key={item.id} item={item} pending={pending} onToggle={() => flip(item.id, false)} onRemove={() => drop(item.id)} />
          ))}
        </section>
      ) : null}

      {list.week && shoppable ? (
        <div className="stack">
          {confirmFinish ? (
            <div className="card stack">
              <p>Call it a shop? Anything still unticked rolls into next time, like a polite ghost.</p>
              <button
                className="button sage full"
                type="button"
                disabled={pending}
                onClick={() =>
                  run(async () => {
                    const next = await finishShopAction();
                    setConfirmFinish(false);
                    setBurst((value) => value + 1);
                    return next;
                  })
                }
              >
                That’s the shop
              </button>
              <button className="button quiet full" type="button" onClick={() => setConfirmFinish(false)}>
                Not yet
              </button>
            </div>
          ) : (
            <button className="button quiet full" type="button" onClick={() => setConfirmFinish(true)}>
              Finish this shop
            </button>
          )}
        </div>
      ) : null}
    </div>
  );

  function flip(itemId: string, checked: boolean) {
    if (itemId.startsWith("tmp-")) return;
    tap();
    hushRefresh();
    const snapshot = list;
    busy.current = true;
    setList((current) =>
      withProgress({
        ...current,
        items: current.items.map((row) => (row.id === itemId ? { ...row, checked } : row)),
      }),
    );
    void toggleItemAction(itemId, checked)
      .then((next) => {
        busy.current = false;
        if (next) setList(next);
      })
      .catch(() => {
        busy.current = false;
        setList(snapshot);
        toast(checked ? "That tick bounced back." : "It’s still ticked. Try again.");
      });
  }

  function drop(itemId: string) {
    if (itemId.startsWith("tmp-")) return;
    tap();
    hushRefresh();
    const snapshot = list;
    busy.current = true;
    setList((current) => withProgress({ ...current, items: current.items.filter((row) => row.id !== itemId) }));
    void removeItemAction(itemId)
      .then((next) => {
        busy.current = false;
        if (next) setList(next);
      })
      .catch(() => {
        busy.current = false;
        setList(snapshot);
        toast("It’s still on the list. Try again.");
      });
  }
}

function Row({
  item,
  onToggle,
  onRemove,
  pending,
}: {
  item: ListView["items"][number];
  onToggle: () => void;
  onRemove: () => void;
  pending: boolean;
}) {
  return (
    <div className={`list-row ${item.checked ? "done" : ""}`}>
      <button className={`check ${item.checked ? "on" : ""}`} type="button" onClick={onToggle} aria-pressed={item.checked} aria-label={item.checked ? `Untick ${item.name}` : `Tick ${item.name}`}>
        {item.checked ? <Check size={16} /> : null}
      </button>
      <div>
        <div className="name">
          {item.name}
          {item.quantityLabel ? <span className="muted"> · {item.quantityLabel}</span> : null}
        </div>
        <div className="small muted">{item.checked && item.checkedByLabel ? `Ticked by ${item.checkedByLabel}` : item.detail}</div>
      </div>
      <button className="ghost" type="button" disabled={pending} onClick={onRemove} aria-label={`Remove ${item.name}`}>
        <Trash2 size={18} />
      </button>
    </div>
  );
}

export type { Section };
