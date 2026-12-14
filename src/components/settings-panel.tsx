"use client";

import { useState, useTransition } from "react";
import { createTokenAction, renameKitchenAction, revokeTokenAction, saveStaplesAction, signOutAction } from "@/app/actions";
import { InstallSettings } from "@/components/install-app";
import { SECTIONS, type Household, type Profile, type Section, type Staple, type StapleMode } from "@/lib/types";

type TokenRow = { id: string; name: string; prefix: string; revokedAt: string | null; lastUsedAt: string | null };

export function SettingsPanel({
  household,
  members,
  staples,
  tokens,
  localMode,
}: {
  household: Household;
  members: Profile[];
  staples: Staple[];
  tokens: TokenRow[];
  localMode: boolean;
}) {
  const [name, setName] = useState(household.name);
  const [rows, setRows] = useState(staples);
  const [tokenName, setTokenName] = useState("Butler");
  const [secret, setSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  return (
    <div className="stack">
      <InstallSettings />
      <section className="card stack">
        <span className="section-label">Kitchen</span>
        <input className="field" value={name} onChange={(event) => setName(event.target.value)} aria-label="Kitchen name" />
        <button className="button quiet" type="button" disabled={pending} onClick={() => start(async () => { await renameKitchenAction(name); })}>
          Rename
        </button>
        <p className="small muted">The other parent’s ticket in. Don’t put it on the fridge if the kids can read.</p>
        <p className="display" style={{ fontSize: "2rem", letterSpacing: "0.18em" }}>
          {household.inviteCode}
        </p>
        <button
          className="button quiet"
          type="button"
          onClick={() => void navigator.clipboard.writeText(household.inviteCode)}
        >
          Copy code
        </button>
        <p className="small">{members.map((member) => member.displayName).join(" · ")}</p>
      </section>

      <section className="card stack">
        <span className="section-label">Every shop</span>
        <p className="small muted">Always means it lands on the list by itself. Ask means a quick yes or no. Off leaves it out.</p>
        {rows.map((staple, index) => (
          <div className="staple-row" key={staple.id}>
            <div>
              <strong>{staple.name}</strong>
              <div className="small muted">{staple.quantity ?? ""} {staple.unit ?? ""}</div>
            </div>
            <div className="seg" role="group" aria-label={`${staple.name} mode`}>
              {(["always", "ask", "off"] as StapleMode[]).map((mode) => (
                <button key={mode} type="button" className={staple.mode === mode ? "on" : ""} onClick={() => setMode(index, mode)}>
                  {mode}
                </button>
              ))}
            </div>
          </div>
        ))}
        <AddStaple
          onAdd={(staple) => setRows([...rows, { ...staple, id: `new-${rows.length}`, householdId: household.id }])}
        />
        <button className="button primary" type="button" disabled={pending} onClick={() => start(async () => { await saveStaplesAction(rows); })}>
          Save staples
        </button>
      </section>

      <section className="card stack">
        <span className="section-label">Butler</span>
        <p className="small muted">
          Same powers as you, better handwriting. The secret shows once, and only a parent can mint or revoke it. Actions show up as “Added by {tokenName || "Butler"}”.
        </p>
        {tokens.filter((token) => !token.revokedAt).map((token) => (
          <div className="split" key={token.id}>
            <div>
              <strong>{token.name}</strong>
              <div className="small muted">{token.prefix}…</div>
            </div>
            <button className="button quiet" type="button" onClick={() => start(() => revokeTokenAction(token.id))}>
              Revoke
            </button>
          </div>
        ))}
        <div className="add-row">
          <input className="field" value={tokenName} onChange={(event) => setTokenName(event.target.value)} aria-label="Token name" />
          <button
            className="button sage"
            type="button"
            disabled={pending || !tokenName.trim()}
            onClick={() =>
              start(async () => {
                const minted = await createTokenAction(tokenName.trim());
                setSecret(minted.token);
                setCopied(false);
              })
            }
          >
            Create
          </button>
        </div>
        {secret ? (
          <div className="stack">
            <p className="small">Copy this now. It won’t be shown again.</p>
            <code className="secret">{secret}</code>
            <button
              className="button quiet"
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(secret);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy token"}
            </button>
          </div>
        ) : null}
      </section>

      {localMode ? (
        <p className="small muted">
          Local mode: one shared notebook on this machine, peeked at by both tabs. Add the Supabase keys when the two phones need to stay in step.
        </p>
      ) : null}
      <button className="button quiet full" type="button" onClick={() => start(() => signOutAction())}>
        Sign out
      </button>
    </div>
  );

  function setMode(index: number, mode: StapleMode) {
    setRows(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, mode } : row)));
  }
}

function AddStaple({ onAdd }: { onAdd: (staple: { name: string; section: Section; quantity: number | null; unit: string | null; mode: StapleMode }) => void }) {
  const [name, setName] = useState("");
  const [section, setSection] = useState<Section>("Household");
  return (
    <div className="add-row">
      <input className="field" placeholder="Add a staple" value={name} onChange={(event) => setName(event.target.value)} />
      <select className="field" value={section} onChange={(event) => setSection(event.target.value as Section)} aria-label="Section">
        {SECTIONS.map((item) => (
          <option key={item}>{item}</option>
        ))}
      </select>
      <button
        className="button quiet"
        type="button"
        onClick={() => {
          if (!name.trim()) return;
          onAdd({ name: name.trim(), section, quantity: 1, unit: null, mode: "ask" });
          setName("");
        }}
      >
        Add
      </button>
    </div>
  );
}
