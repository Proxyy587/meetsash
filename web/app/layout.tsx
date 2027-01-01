import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GeistSans } from "geist/font/sans";
import { Newsreader } from "next/font/google";
import { Chrome } from "@/components/chrome";
import { Count } from "@/components/count";
import { Descent } from "@/components/descent";
import { Feedback } from "@/components/feedback";
import { Footer } from "@/components/footer";
import { KeyEcho } from "@/components/key-echo";
import { Nav } from "@/components/nav";
import { ORIGIN, ON_VERCEL, SITE, asset } from "@/lib/site";
import "./globals.css";

const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"], variable: "--font-newsreader", display: "swap" });

const title = "Sash: a free scrolling window manager for Mac";
const description = "Sash is a free Mac app that lines up your open windows side by side in one row. Slide to the one you need, instead of digging through a pile.";

export const metadata: Metadata = {
  metadataBase: new URL(ORIGIN),
  title: { default: title, template: "%s | Sash" },
  description,
  icons: { icon: asset("/brand/favicon.svg"), apple: asset("/brand/icon-512.png") },
  openGraph: { type: "website", siteName: "Sash", title, description, url: SITE, images: [{ url: asset("/brand/social.png"), width: 1280, height: 640, alt: "Sash, a free window manager for Mac" }] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#6d9eea", colorScheme: "light" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${GeistSans.variable} ${newsreader.variable}`} data-scroll-behavior="smooth">
      <body>
        <noscript><style>{"[data-reveal]{opacity:1!important;transform:none!important}[data-fold]{grid-template-rows:1fr!important;opacity:1!important}.rise:not([src*=pylon]){opacity:1;translate:none}"}</style></noscript>
        <a href="#main" className="fixed top-3 left-3 z-40 -translate-y-20 rounded-full bg-white px-5 py-2.5 font-medium text-ink shadow-bar focus:translate-y-0">Skip to content</a>
        <Chrome><Nav /></Chrome>{children}<Chrome><Descent /><Footer /><Feedback /><KeyEcho /></Chrome><Count />
        {/* For now, until our own stats are set up. See docs/stats.md. */}
        {ON_VERCEL && <Analytics />}
      </body>
    </html>
  );
}
