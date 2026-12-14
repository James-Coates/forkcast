import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getAuthIdentity } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";
import { isSupabaseConfigured } from "@/lib/supabase/clients";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const identity = await getAuthIdentity();
  if (identity) {
    const profile = await getRepository().getProfile(identity.userId);
    redirect(profile ? "/" : "/welcome");
  }
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  return (
    <main className="login-screen">
      <div className="stack" style={{ marginBottom: 28 }}>
        <p className="eyebrow" style={{ color: "rgba(255,250,244,0.8)" }}>
          Forkcast
        </p>
        <h1 style={{ fontSize: "var(--text-display)" }}>What’s for dinner?</h1>
        <p>Two adults, one list, and a butler who doesn’t eat.</p>
      </div>
      <LoginForm mode={isSupabaseConfigured() ? "supabase" : "local"} siteUrl={siteUrl} />
    </main>
  );
}
