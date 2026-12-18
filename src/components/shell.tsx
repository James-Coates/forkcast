"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

export function PageChrome() {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return (
    <div className="crumb">
      <Link href="/">Shop</Link>
      {pathname === "/kitchen" ? null : (
        <Link href="/kitchen">Kitchen</Link>
      )}
    </div>
  );
}

export function ServiceWorker() {
  const router = useRouter();
  useEffect(() => {
    for (const href of ["/", "/kitchen", "/plan", "/recipes", "/settings"]) router.prefetch(href);
  }, [router]);
  return null;
}
