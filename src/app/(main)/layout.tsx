import { redirect } from "next/navigation";
import { ToastHost } from "@/components/toast";
import { PageChrome, ServiceWorker } from "@/components/shell";
import { getAuthIdentity, getSessionActor } from "@/lib/auth/session";
import { getRepository } from "@/lib/data/get-repository";

export const dynamic = "force-dynamic";
export const preferredRegion = "fra1";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const repo = getRepository();
  const actor = await getSessionActor(repo);
  if (!actor) {
    const identity = await getAuthIdentity();
    redirect(identity ? "/welcome" : "/login");
  }
  return (
    <div className="app-shell">
      <ServiceWorker />
      <ToastHost />
      <PageChrome />
      {children}
    </div>
  );
}
