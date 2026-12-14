"use client";

import { useState, useTransition } from "react";
import { localEnterAction, welcomeAction } from "@/app/actions";
import { createBrowserClient } from "@supabase/ssr";

export function LoginForm({ mode, siteUrl }: { mode: "supabase" | "local"; siteUrl: string }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (mode === "supabase") {
    return (
      <form
        className="card stack"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          start(async () => {
            const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
            const { error: authError } = await supabase.auth.signInWithOtp({
              email: email.trim(),
              options: { emailRedirectTo: `${siteUrl}/auth/callback` },
            });
            if (authError) setError(authError.message);
            else setSent(true);
          });
        }}
      >
        <h2>Email yourself in</h2>
        <p className="small muted">One link, no password. The other parent joins the same kitchen with the code from Settings.</p>
        <input className="field" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        <button className="button primary full" type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send my link"}
        </button>
        {sent ? <p className="small">It’s in your inbox. The link drops you back in the kitchen.</p> : null}
        {error ? <p className="small">{error}</p> : null}
      </form>
    );
  }

  return (
    <form
      className="card stack"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        start(async () => {
          const result = await localEnterAction({ name, code });
          if (result?.error) setError(result.error);
        });
      }}
    >
      <h2>Who’s at the hob?</h2>
      <input className="field" required placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} />
      <input className="field" placeholder="Invite code, if you’re joining" value={code} onChange={(event) => setCode(event.target.value)} autoCapitalize="characters" />
      <button className="button primary full" disabled={pending} type="submit">
        {code.trim() ? "Join the kitchen" : "Start our kitchen"}
      </button>
      <p className="small muted">First one in starts the kitchen. The other parent borrows the code from Settings.</p>
      {error ? <p className="small">{error}</p> : null}
    </form>
  );
}

export function WelcomeForm() {
  const [name, setName] = useState("");
  const [kitchen, setKitchen] = useState("Our kitchen");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="card stack"
      onSubmit={(event) => {
        event.preventDefault();
        start(async () => {
          const result = await welcomeAction({ name, householdName: kitchen, code });
          if (result?.error) setError(result.error);
        });
      }}
    >
      <label className="stack">
        <span className="section-label">Your name</span>
        <input className="field" required value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      {code.trim() ? null : (
        <label className="stack">
          <span className="section-label">Kitchen name</span>
          <input className="field" value={kitchen} onChange={(event) => setKitchen(event.target.value)} />
        </label>
      )}
      <label className="stack">
        <span className="section-label">Invite code</span>
        <input className="field" placeholder="Only if you’re joining" value={code} onChange={(event) => setCode(event.target.value)} autoCapitalize="characters" />
      </label>
      <button className="button primary full" type="submit" disabled={pending}>
        {code.trim() ? "Join" : "Start the kitchen"}
      </button>
      {error ? <p className="small">{error}</p> : null}
    </form>
  );
}
