import type { Metadata } from "next";
import { Stats } from "@/components/stats";

export const metadata: Metadata = { title: "Stats", robots: { index: false, follow: false } };

export default function Page() {
  return <main id="main"><Stats /></main>;
}
