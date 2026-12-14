import { redirect } from "next/navigation";
import { WelcomeForm } from "@/components/auth-forms";
import { getAuthIdentity } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const identity = await getAuthIdentity();
  if (!identity) redirect("/login");
  const profile = await getRepository().getProfile(identity.userId);
  if (profile) redirect("/");
  return (
    <main className="app-frame">
      <div className="screen" style={{ paddingBottom: 36 }}>
        <p className="eyebrow">First time</p>
        <h1>Claim the kitchen.</h1>
        <p className="muted">Or sneak in with the other parent’s code. The kids don’t get a login, on purpose.</p>
        <WelcomeForm />
      </div>
    </main>
  );
}
