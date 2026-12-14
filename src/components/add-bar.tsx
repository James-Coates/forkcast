"use client";

import { useState } from "react";
import { addItemAction } from "@/app/actions";
import { emitList, hushRefresh } from "@/components/list-bus";
import { tap, toast } from "@/components/toast";

export function AddBar({ placeholder = "Nappies, avocados, toilet paper…" }: { placeholder?: string }) {
  const [value, setValue] = useState("");

  return (
    <form
      className="add-row"
      onSubmit={(event) => {
        event.preventDefault();
        const name = value.trim();
        if (!name) return;
        const tempId = `tmp-${crypto.randomUUID()}`;
        setValue("");
        tap();
        hushRefresh();
        emitList({ type: "pending", item: { id: tempId, name, quantityLabel: "", detail: "Just added" } });
        void addItemAction(name)
          .then((list) => emitList({ type: "settled", tempId, list }))
          .catch(() => {
            emitList({ type: "failed", tempId });
            setValue(name);
            toast("That one wandered off the list.");
          });
      }}
    >
      <label className="sr" htmlFor="quick-add" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>
        Add to the list
      </label>
      <input
        id="quick-add"
        className="field"
        value={value}
        placeholder={placeholder}
        onChange={(event) => setValue(event.target.value)}
        autoComplete="off"
        enterKeyHint="done"
      />
      <button className="button primary" type="submit" disabled={!value.trim()}>
        Add
      </button>
    </form>
  );
}
