"use client";

import { useState, useTransition } from "react";
import { addItemAction } from "@/app/actions";

export function AddBar({ placeholder = "Nappies, avocados, toilet paper…" }: { placeholder?: string }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="add-row"
      onSubmit={(event) => {
        event.preventDefault();
        const name = value.trim();
        if (!name) return;
        setValue("");
        setError(null);
        start(async () => {
          try {
            await addItemAction(name);
          } catch {
            setError("That one didn’t stick.");
            setValue(name);
          }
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
      <button className="button primary" type="submit" disabled={pending || !value.trim()}>
        Add
      </button>
      {error ? <p className="small">{error}</p> : null}
    </form>
  );
}
