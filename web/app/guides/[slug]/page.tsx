import { SITE } from "@/lib/site";
import type { Metadata } from "next";
import Link from "next/link";
import { Blocks } from "@/components/blocks";
import { Contents } from "@/components/contents";
import { Faq } from "@/components/faq";
import { guidePath, guides } from "@/lib/content";
import { date } from "@/lib/date";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => guides.map(g => ({ slug: g.slug }));
const find = async ({ params }: Props) => { const { slug } = await params; return guides.find(g => g.slug === slug)!; };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const g = await find(props);
  return { title: g.title, description: g.summary, alternates: { canonical: `${SITE}/guides/${g.slug}` }, openGraph: { type: "article", title: g.title, description: g.summary, modifiedTime: g.updated } };
}

export default async function GuidePage(props: Props) {
  const g = await find(props), heads = g.blocks.flatMap(b => b.type === "h2" ? [{ id: b.id, text: b.text }] : []);
  if (g.faq?.length) heads.push({ id: "questions", text: "Questions" });
  const next = [...guides.filter(o => o.group === g.group && o !== g), ...guides.filter(o => o.group !== g.group)].slice(0, 3);
  return (
    <main id="main" className="shell pt-16 pb-28 md:pt-20">
      <header className="lg:ml-[312px]">
        <Link href="/guides" className="link text-[15px]">All guides</Link>
        <h1 className="title mt-4 max-w-[20ch]">{g.title}</h1>
        <p className="lead mt-5 max-w-[58ch]">{g.summary}</p>
        <p className="mt-3 text-[14.5px] text-quiet">Updated <time dateTime={g.updated}>{date(g.updated)}</time></p>
      </header>
      <div className="mt-12 grid gap-x-16 gap-y-10 lg:grid-cols-[248px_1fr]">
        {heads.length > 1 ? <Contents items={heads} /> : <span className="max-lg:hidden" />}
        <article className="max-w-[720px] min-w-0">
          <Blocks blocks={g.blocks} />
          {g.faq && g.faq.length > 0 && <><h2 id="questions" className="mt-14 mb-3 scroll-mt-28 text-[27px] leading-tight font-semibold tracking-[-0.03em]">Questions</h2><Faq items={g.faq} /></>}
          <h2 className="heading mt-20">Read next</h2>
          <ul className="mt-3 grid gap-2">{next.map(o => <li key={o.slug}><Link href={guidePath(o)} className="link">{o.title}</Link></li>)}</ul>
        </article>
      </div>
    </main>
  );
}
