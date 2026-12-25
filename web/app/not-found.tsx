import type { Metadata } from "next";
import Link from "next/link";
import { Meadow } from "@/components/meadow";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="relative isolate -mt-[74px] h-svh max-h-[1100px] min-h-[620px] overflow-hidden bg-[#a9cbea] text-center">
      <Meadow />
      <div className="shell relative pt-[clamp(130px,21vh,230px)]">
        <h1 className="title-display">This window is not on the <em>strip.</em></h1>
        <p className="lead mt-5 text-[#232936]">The page may have moved, or the link has a typo.</p>
        <p className="mt-8"><Link href="/" className="btn-primary">Go to the home page</Link></p>
      </div>
    </main>
  );
}
