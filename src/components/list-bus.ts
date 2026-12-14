import type { ListView } from "@/lib/services/shopping";

export const LIST_EVENT = "forkcast-list";

export type PendingPreview = {
  id: string;
  name: string;
  quantityLabel: string;
  detail: string;
};

export type ListBusEvent =
  | { type: "pending"; item: PendingPreview }
  | { type: "failed"; tempId: string }
  | { type: "settled"; tempId: string; list: ListView | null };

export function emitList(detail: ListBusEvent) {
  window.dispatchEvent(new CustomEvent(LIST_EVENT, { detail }));
}

let hushUntil = 0;

export function hushRefresh(ms = 6000) {
  hushUntil = Date.now() + ms;
}

export function refreshHushed() {
  return Date.now() < hushUntil;
}
