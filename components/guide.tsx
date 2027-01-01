/** The frame of a public page: what it is, the answer, the app as the next step, and the other pages. */
import Link from "next/link";
import type { Metadata } from "next";
import { GUIDES, guide, type Guide } from "@/lib/guides";
import { SITE_PHOTO_LD, SITE_URL } from "@/lib/site";
import { ORG_ID } from "@/lib/about";
import { CountSource } from "@/components/count-source";

/** the day these pages went live */
const PUBLISHED = "2027-01-01";

export const guideMeta = (slug: string): Metadata => pageMeta(guide(slug));
export function pageMeta(g: Guide): Metadata {
  const slug = g.slug;
  return { title: g.title, description: g.description, alternates: { canonical: `/${slug}` }, openGraph: { title: g.title, description: g.description, siteName: "FabriQ", type: "article", url: `/${slug}` } };
}

export function OpenApp({ children = "Open FabriQ", href = "/" }: { children?: React.ReactNode; href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-white" style={{ background: "var(--ink)" }}>
      {children}
      <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </Link>
  );
}

export function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t py-10" style={{ borderColor: "var(--line)" }}>
      <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">{title}</h2>
      <div className="mt-4 flex flex-col gap-4 text-[16px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{children}</div>
    </section>
  );
}

/** A name with a smaller line under it: two columns in the width of one, so a phone shows the whole table. */
export const Two = ({ a, b }: { a: string; b: string }) => <>{a}<span className="block text-xs font-normal" style={{ color: "var(--ink-3)" }}>{b}</span></>;

/** A plain table; the last columns are numbers, set right. */
export function Table({ head, rows, left = 1, note, caption }: { head: string[]; rows: React.ReactNode[][]; /** how many first columns are words */ left?: number; note?: string; caption?: string }) {
  return (
    <div>
      <div className="overflow-x-auto rounded-2xl" style={{ border: "1px solid var(--line)" }}>
        <table className="w-full text-[13px] sm:text-sm" style={{ color: "var(--ink)" }}>
          {caption && <caption className="px-4 py-3 text-left text-[15px] font-bold" style={{ background: "var(--surface-2)" }}>{caption}</caption>}
          <thead><tr>{head.map((h, i) => <th key={h} scope="col" className={`px-2 py-2.5 text-[11px] leading-tight first:pl-3.5 last:pr-3.5 sm:px-4 sm:text-xs font-bold ${i < left ? "text-left" : "text-right"}`} style={{ color: "var(--ink-3)" }}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((r, k) => (
            <tr key={k} style={{ borderTop: "1px solid var(--line)" }}>{r.map((c, i) => <td key={i} className={`px-2 py-2.5 first:pl-3.5 last:pr-3.5 sm:px-4 ${i < left ? (i ? "" : "font-semibold") : `${typeof c === "string" && c.length > 15 ? "" : "whitespace-nowrap "}text-right tabnum`}`}>{c}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {note && <p className="mt-2 text-xs leading-relaxed" style={{ color: "var(--ink-3)" }}>{note}</p>}
    </div>
  );
}

/** Questions as people ask them, answered in a line or two. */
export function Asked({ title = "Questions", list }: { title?: string; list: [string, React.ReactNode][] }) {
  // the same questions and answers as data, for those that are plain words
  const plain = list.filter((x): x is [string, string] => typeof x[1] === "string");
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: plain.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <section className="border-t py-10" style={{ borderColor: "var(--line)" }}>
      {plain.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <h2 className="text-[22px] font-extrabold leading-tight tracking-tight">{title}</h2>
      <dl className="mt-4 flex flex-col gap-5">
        {list.map(([q, a]) => (
          <div key={q}><dt className="text-[16px] font-bold">{q}</dt><dd className="mt-1 text-[15px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{a}</dd></div>
        ))}
      </dl>
    </section>
  );
}

export interface Near { title: string; links: { href: string; label: string }[] }
export function GuidePage({ slug, page, parent, near, h1, intro, action, actionHref, lang, end, children }: {
  slug?: string;
  /** a page of a family (a size, a series): its own words, and the list it belongs to */
  page?: Guide; parent?: { name: string; href: string };
  /** the pages beside this one in its family */
  near?: Near; h1: string; intro: React.ReactNode; action: string; actionHref?: string; lang?: string;
  /** the closing box: what the app does with this, and its line */
  end: { h: string; p: string }; children: React.ReactNode;
}) {
  const g = page ?? guide(slug!), url = `${SITE_URL}/${g.slug}`, up = parent ?? { name: "Guides", href: "/guides" };
  const ld = [
    { "@context": "https://schema.org", "@type": "Article", headline: h1, description: g.description, url, inLanguage: lang ?? "en-IN", image: SITE_PHOTO_LD, datePublished: PUBLISHED, author: { "@type": "Organization", "@id": ORG_ID, name: "FabriQ", url: `${SITE_URL}/` }, publisher: { "@type": "Organization", "@id": ORG_ID, name: "FabriQ", logo: SITE_PHOTO_LD } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "FabriQ", item: `${SITE_URL}/` }, { "@type": "ListItem", position: 2, name: up.name, item: `${SITE_URL}${up.href}` }, { "@type": "ListItem", position: 3, name: g.label, item: url }] },
  ];
  return (
    <div className="w-full flex-1" style={{ background: "var(--surface)" }} lang={lang}>
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
        <GuideNav />
        <header className="pb-10 pt-10">
          <p className="text-sm" style={{ color: "var(--ink-3)" }}><Link href={up.href} className="font-semibold">{up.name}</Link></p>
          <h1 className="mt-2 text-[31px] font-extrabold leading-[1.12] tracking-tight sm:text-[42px]">{h1}</h1>
          <div className="mt-4 flex flex-col gap-3 text-[17px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{intro}</div>
          <div className="mt-6"><OpenApp href={actionHref}>{action}</OpenApp></div>
        </header>
        {children}
        <section className="rounded-3xl px-6 py-10 text-center" style={{ background: "var(--surface-2)", border: "1px solid var(--line)" }}>
          <h2 className="text-[24px] font-extrabold leading-tight tracking-tight">{end.h}</h2>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{end.p}</p>
          <div className="mt-6"><OpenApp href={actionHref}>{action}</OpenApp></div>
        </section>
        {near && <NearLinks {...near} />}
        <GuideList skip={g.slug} />
        <GuideFoot />
      </main>
    </div>
  );
}

export function NearLinks({ title, links }: Near) {
  return (
    <section className="pt-12">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      <div className="flex flex-wrap gap-2">{links.map((l) => <Link key={l.href} href={l.href} className="chip flex min-h-11 items-center px-3.5 text-sm font-semibold">{l.label}</Link>)}</div>
    </section>
  );
}

/** The front page of a family: every page of it, in a grid. */
export function FamilyHub({ page, h1, intro, groups, children }: { page: Guide; h1: string; intro: string; groups: Near[]; children?: React.ReactNode }) {
  const url = `${SITE_URL}/${page.slug}`;
  return (
    <div className="w-full flex-1" style={{ background: "var(--surface)" }}>
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: h1, description: page.description, url }) }} />
        <GuideNav />
        <p className="mt-10 text-sm" style={{ color: "var(--ink-3)" }}><Link href="/guides" className="font-semibold">Guides</Link></p>
        <h1 className="mt-2 text-[31px] font-extrabold leading-tight tracking-tight sm:text-[42px]">{h1}</h1>
        <p className="mt-3 text-[17px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{intro}</p>
        {children}
        {groups.map((g) => <NearLinks key={g.title} {...g} />)}
        <GuideList skip={page.slug} />
        <GuideFoot />
      </main>
    </div>
  );
}

export function GuideNav() {
  return (
    <nav className="flex items-center justify-between">
      <CountSource />
      <Link href="/" className="text-lg font-extrabold tracking-tight">Fabri<span style={{ color: "var(--accent)" }}>Q</span></Link>
      <Link href="/" className="text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Open app →</Link>
    </nav>
  );
}
export function GuideList({ skip }: { skip?: string }) {
  return (
    <section className="pt-12">
      {skip && <h2 className="mb-3 text-lg font-bold">More guides</h2>}
      <div className="overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
        {GUIDES.filter((g) => g.slug !== skip).map((g, i) => (
          <Link key={g.slug} href={`/${g.slug}`} className="flex items-center gap-3 px-4 py-3.5" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
            <span className="min-w-0 flex-1"><span className="block text-[15px] font-bold">{g.label}</span><span className="block text-sm" style={{ color: "var(--ink-3)" }}>{g.sub}</span></span>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </Link>
        ))}
      </div>
    </section>
  );
}
export function GuideFoot() {
  return (
    <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: "var(--ink-3)" }}>
      <span>FabriQ · made in India for aluminium fabricators</span>
      <span className="flex gap-4"><Link href="/what-is-fabriq">What is FabriQ</Link><Link href="/features">Features</Link><Link href="/quote">Quotation</Link><Link href="/privacy">Privacy</Link></span>
    </footer>
  );
}
