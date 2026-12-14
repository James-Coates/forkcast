"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BookOpen, House, ShoppingBasket, Sparkles, Settings } from "lucide-react";
import { useEffect } from "react";

const links = [
  { href: "/", label: "Home", icon: House },
  { href: "/list", label: "List", icon: ShoppingBasket },
  { href: "/plan", label: "Plan", icon: Sparkles, plan: true },
  { href: "/recipes", label: "Recipes", icon: BookOpen },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="Kitchen">
      {links.slice(0, 2).map((link) => (
        <NavLink key={link.href} {...link} active={pathname === link.href} />
      ))}
      <NavLink {...links[2]} active={pathname === "/plan"} />
      <NavLink {...links[3]} active={pathname.startsWith("/recipes")} />
      <Link href="/settings" prefetch className={pathname === "/settings" ? "active" : undefined} aria-label="Settings">
        <Settings size={20} />
        Settings
      </Link>
    </nav>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  plan,
}: {
  href: string;
  label: string;
  icon: typeof House;
  active: boolean;
  plan?: boolean;
}) {
  return (
    <Link href={href} prefetch className={`${active ? "active" : ""} ${plan ? "nav-plan" : ""}`} aria-current={active ? "page" : undefined}>
      <Icon size={plan ? 24 : 20} />
      {label}
    </Link>
  );
}

export function ServiceWorker() {
  const router = useRouter();
  useEffect(() => {
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    for (const href of ["/", "/list", "/plan", "/recipes", "/settings"]) router.prefetch(href);
  }, [router]);
  return null;
}
