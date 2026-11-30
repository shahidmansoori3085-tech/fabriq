"use client";

/**
 * "New: quotation" — shown once to a fabricator who already uses FabriQ
 * (founder 2026-11-30: like the popup an app shows for a new feature).
 *
 * Made the Steve Jobs way:
 *  - one idea, one headline, one button (and a quiet "Later");
 *  - show, don't tell: a quotation builds itself on screen, with the shop's
 *    own name on top, the total counts up, and it goes off on WhatsApp;
 *  - the benefit, not the feature: "in one minute", not a list of options.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadQuotes } from "@/lib/quote";
import { loadShop } from "@/lib/shop";
import { isReturning, markNews } from "@/lib/track";

const SEEN_KEY = "fabriq.news.quote.v1";

/** the little quotation on screen: real-looking, adds up (sq ft × rate, ft × rate) */
const ROWS = [
  { name: "Sliding window", size: "6 × 4 ft", qty: "2", amt: 9600 },
  { name: "Glass door", size: "3 × 7 ft", qty: "1", amt: 8400 },
  { name: "Pipe railing", size: "12 ft", qty: "1", amt: 14400 },
];
const TOTAL = ROWS.reduce((a, r) => a + r.amt, 0);
const rupees = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Mount on the home screen; `allowed` is false while a job, the demo or settings is open. */
export function WhatsNewQuote({ allowed }: { allowed: boolean }) {
  const [open, setOpen] = useState(false);
  const [shopName, setShopName] = useState("");

  useEffect(() => {
    if (!allowed) return;
    const t = setTimeout(() => {
      try {
        if (localStorage.getItem(SEEN_KEY)) return;
        // already making quotations: nothing to announce
        if (loadQuotes().length) { localStorage.setItem(SEEN_KEY, "made"); return; }
        // first visit: they are still finding their way — the home card shows it
        if (!isReturning()) return;
        localStorage.setItem(SEEN_KEY, "shown");
      } catch { return; }
      setShopName(loadShop().name.trim());
      setOpen(true);
      markNews("quote", "shown");
    }, 1200);
    return () => clearTimeout(t);
  }, [allowed]);

  if (!open) return null;
  return <Popup shopName={shopName} onClose={() => setOpen(false)} />;
}

function Popup({ shopName, onClose }: { shopName: string; onClose: () => void }) {
  const total = useCountUp(TOTAL, 1750, 900);
  const later = () => { markNews("quote", "later"); onClose(); };
  const laterRef = useRef(later);
  useEffect(() => { laterRef.current = later; });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") laterRef.current(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="wn-fade fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ background: "rgba(17, 24, 39, 0.5)", backdropFilter: "blur(3px)" }}
      onClick={later} role="dialog" aria-modal="true" aria-labelledby="wn-title">
      <style>{CSS}</style>
      <div className="wn-rise max-h-[100dvh] w-full max-w-sm overflow-y-auto overflow-x-hidden rounded-t-[28px] sm:rounded-[28px]"
        style={{ background: "var(--surface)", boxShadow: "0 -10px 40px rgba(17, 24, 39, 0.25)" }}
        onClick={(e) => e.stopPropagation()}>

        {/* the stage: a quotation making itself */}
        <div className="relative flex h-[292px] items-center justify-center overflow-hidden"
          style={{ background: "radial-gradient(120% 90% at 50% 0%, #fff1e8 0%, #ffe2cf 55%, #ffd3b8 100%)" }}>
          <div className="wn-paper relative w-[250px] rounded-xl bg-white px-4 pb-3.5 pt-3"
            style={{ boxShadow: "0 18px 40px rgba(124, 45, 18, 0.22), 0 2px 6px rgba(124, 45, 18, 0.08)" }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[12px] font-extrabold" style={{ color: "var(--ink)" }}>{shopName || "Your shop"}</div>
                <div className="text-[8.5px] font-bold uppercase tracking-[0.14em]" style={{ color: "var(--accent)" }}>Quotation</div>
              </div>
              <div className="text-right text-[8.5px] tabnum" style={{ color: "var(--ink-3)" }}>Q-0001<br />Today</div>
            </div>
            <div className="mb-1.5 mt-2 h-px" style={{ background: "var(--line)" }} />
            {ROWS.map((r, i) => (
              <div key={r.name} className="wn-row flex items-center gap-2 py-[5px] text-[10.5px]"
                style={{ animationDelay: `${450 + i * 330}ms`, borderBottom: "1px dashed var(--line)" }}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold" style={{ color: "var(--ink)" }}>{r.name}</span>
                  <span className="block text-[9px]" style={{ color: "var(--ink-3)" }}>{r.size} · {r.qty} pc</span>
                </span>
                <span className="font-semibold tabnum" style={{ color: "var(--ink-2)" }}>{rupees(r.amt)}</span>
              </div>
            ))}
            <div className="wn-row mt-2 flex items-center justify-between rounded-lg px-2.5 py-1.5"
              style={{ animationDelay: "1500ms", background: "var(--surface-2)" }}>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Total</span>
              <span className="text-[15px] font-extrabold tabnum" style={{ color: "var(--ink)" }}>{rupees(total)}</span>
            </div>
          </div>
          {/* …and off it goes */}
          <div className="wn-sent absolute bottom-[16px] right-[calc(50%-152px)] flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-[12px] font-bold text-white"
            style={{ background: "var(--wa)", boxShadow: "0 8px 20px rgba(31, 168, 85, 0.35)" }}>
            <span className="grid h-5 w-5 place-items-center rounded-full" style={{ background: "rgba(255,255,255,0.22)" }}>
              <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            Sent on WhatsApp
          </div>
        </div>

        {/* one idea */}
        <div className="px-6 pb-5 pt-5 text-center" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
          <span className="inline-block rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.14em]"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>New in FabriQ</span>
          <h2 id="wn-title" className="mt-3 text-[26px] font-extrabold leading-[1.12] tracking-tight" style={{ color: "var(--ink)" }}>
            Quotation<br />in one minute.
          </h2>
          <p className="mx-auto mt-2.5 max-w-[290px] text-[15px] leading-snug" style={{ color: "var(--ink-3)" }}>
            Put in sizes and rates. Your customer gets a clean PDF on WhatsApp.
          </p>
          <Link href="/quote" onClick={() => markNews("quote", "try")}
            className="btn-primary mt-5 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[16px] font-bold">
            Make a quotation
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
          <button type="button" onClick={later} className="mt-2 w-full py-2.5 text-[14px] font-semibold" style={{ color: "var(--ink-3)" }}>
            Later
          </button>
        </div>
      </div>
    </div>
  );
}

/** a number counting up from 0 after `delay` ms, over `ms` (at once when motion is turned down) */
function useCountUp(to: number, delay: number, ms: number): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now() + (still ? 0 : delay);
    const tick = (now: number) => {
      const p = still ? 1 : Math.min(1, Math.max(0, (now - start) / ms));
      setN(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, ms]);
  return n;
}

const CSS = `
@keyframes wn-fade { from { opacity: 0 } to { opacity: 1 } }
@keyframes wn-rise { from { transform: translateY(40px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes wn-paper { from { transform: translateY(70px) rotate(0deg) scale(.96); opacity: 0 } to { transform: rotate(-2.5deg); opacity: 1 } }
@keyframes wn-row { from { transform: translateY(6px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes wn-sent { 0% { transform: scale(.6) translateY(10px); opacity: 0 } 70% { transform: scale(1.06); opacity: 1 } 100% { transform: none; opacity: 1 } }
.wn-fade { animation: wn-fade .25s ease-out both }
.wn-rise { animation: wn-rise .45s cubic-bezier(.2,.8,.2,1) both }
.wn-paper { animation: wn-paper .7s cubic-bezier(.2,.8,.2,1) .15s both }
.wn-row { animation: wn-row .35s ease-out both }
.wn-sent { animation: wn-sent .45s cubic-bezier(.2,.8,.2,1) 2.75s both }
@media (prefers-reduced-motion: reduce) {
  .wn-fade, .wn-rise, .wn-paper, .wn-row, .wn-sent { animation-duration: 1ms !important; animation-delay: 0ms !important }
}
`;
