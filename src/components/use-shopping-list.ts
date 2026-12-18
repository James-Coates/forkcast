"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { decideStapleAction, finishShopAction, removeItemAction, toggleItemAction } from "@/app/actions";
import { LIST_EVENT, hushRefresh, type ListBusEvent } from "@/components/list-bus";
import { tap, toast } from "@/components/toast";
import type { ListItem } from "@/lib/types";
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

export function useShoppingList(initial: ListView) {
  const [list, setList] = useState(initial);
  const [pending, start] = useTransition();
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

  function run(work: () => Promise<ListView | void>) {
    start(async () => {
      try {
        const next = await work();
        if (next) setList(next);
      } catch {
        toast("That didn’t work. Try again.");
      }
    });
  }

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

  return { list, pending, flip, drop, run, decideStapleAction, finishShopAction };
}
