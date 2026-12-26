import type { Metadata } from "next";
import Link from "next/link";
import { Ropeway } from "@/components/ropeway";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main" className="relative isolate -mt-[74px] h-svh max-h-[1100px] min-h-[620px] overflow-hidden text-center text-white">
      <Ropeway scene="day" />
      <div className="shell pointer-events-none relative [&_a]:pointer-events-auto pt-[clamp(130px,21vh,230px)]">
        <h1 className="title-section text-white">This cabin never left the <em>station</em></h1>
        <p className="lead mt-5">The page may have moved, or the link has a typo.</p>
        <p className="mt-8"><Link href="/" className="btn-primary btn-light">Go to the home page</Link></p>
      </div>
    </main>
  );
}
