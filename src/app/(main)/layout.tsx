import { redirect } from "next/navigation";
import { BottomNav, ServiceWorker } from "@/components/shell";
import { getAuthIdentity } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const repo = getRepository();
  const identity = await getAuthIdentity();
  if (!identity) redirect("/login");
  const profile = await repo.getProfile(identity.userId);
  if (!profile) redirect("/welcome");
  return (
    <div className="app-frame">
      <ServiceWorker />
      {children}
      <BottomNav />
    </div>
  );
}
