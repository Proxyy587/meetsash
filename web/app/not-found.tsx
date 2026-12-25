import type { Metadata } from "next";
import Link from "next/link";
import { asset } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="relative -mt-14 grid min-h-[min(100dvh,900px)] items-start overflow-hidden bg-[#8db9f2]">
      <img src={asset("/scene/scene.webp")} width={2400} height={1500} alt="" className="absolute inset-0 size-full object-cover object-bottom" />
      <div className="shell relative pt-40">
        <h1 className="display max-w-[12ch]">This window is not on the strip.</h1>
        <p className="lead mt-5 max-w-[40ch] text-ink">The page may have moved, or the link has a typo.</p>
        <p className="mt-7"><Link href="/" className="inline-flex h-13 items-center rounded-control bg-ink px-6 font-medium text-white transition-colors hover:bg-[#262b36]">Go to the home page</Link></p>
      </div>
    </main>
  );
}
