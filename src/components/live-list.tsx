"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";
import { refreshHushed } from "@/components/list-bus";

export function LiveList({ householdId, mode }: { householdId: string; mode: "supabase" | "poll" }) {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (document.hidden || refreshHushed()) return;
      router.refresh();
    };
    window.addEventListener("focus", refresh);
    if (mode === "poll") {
      const timer = window.setInterval(refresh, 8000);
      return () => {
        window.clearInterval(timer);
        window.removeEventListener("focus", refresh);
      };
    }
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const channel = supabase
      .channel(`kitchen-${householdId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "list_items", filter: `household_id=eq.${householdId}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "list_inputs", filter: `household_id=eq.${householdId}` }, refresh)
      .subscribe();
    return () => {
      window.removeEventListener("focus", refresh);
      void supabase.removeChannel(channel);
    };
  }, [householdId, mode, router]);
  return null;
}
