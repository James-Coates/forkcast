import type { Metadata, Viewport } from "next";

export const preferredRegion = "fra1";
import { Fraunces, Nunito } from "next/font/google";
import { Pwa } from "@/components/pwa";
import { tokenCss } from "@/design/tokens";
import "./globals.css";

const sans = Nunito({ subsets: ["latin"], variable: "--font-sans", weight: ["500", "700", "800"] });
const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });

export const metadata: Metadata = {
  title: { default: "Forkcast", template: "%s · Forkcast" },
  description: "Meals and the shopping list for our kitchen.",
  applicationName: "Forkcast",
  manifest: "/manifest.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Forkcast", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "mobile-web-app-capable": "yes",
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#C43228",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <style dangerouslySetInnerHTML={{ __html: tokenCss }} />
        <Pwa />
        {children}
      </body>
    </html>
  );
}
