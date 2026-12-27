"use client";

/**
 * "New: quotation" — shown once to a fabricator who already uses FabriQ
 * (founder 2026-11-30: like the popup an app shows for a new feature,
 * designed the way Steve Jobs would, for this audience and market).
 *
 * Who it is for: a small aluminium shop owner, on a phone, between jobs.
 * Thinks in Hinglish, sends everything on WhatsApp, and loses work to the
 * shop that quotes first. So:
 *  - sell the result, not the feature: the job is won by the first quotation
 *    — "Pehle quotation bhejo. Kaam aapka." in the words he thinks in;
 *  - show, don't tell: a quotation with HIS shop name builds itself, big
 *    enough to read, the total counts up, it goes on WhatsApp, and the
 *    customer says yes (an illustration — no name, no real person);
 *  - say each thing once, in three beats: "Size. Rate. Send.";
 *  - one button, worded like the home card, so he finds it again there.
 */

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadQuotes } from "@/lib/quote";
import { loadShop } from "@/lib/shop";
import { useBackClose } from "@/components/studio-ui";
import { isReturning, markNews } from "@/lib/track";

const SEEN_KEY = "fabriq.news.quote.v1";

/** the quotation on screen: two lines a shop quotes every day, and they add up */
const ROWS = [
  { name: "Sliding window", size: "6 × 4 ft · 2 pc", amt: 9600 },
  { name: "Glass door", size: "3 × 7 ft · 1 pc", amt: 8400 },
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
      // the login screen is up: nobody would see it
      if (document.documentElement.classList.contains("fq-gate")) return;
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

/* the story, in ms from opening */
const T_ROW = 500, T_ROW_GAP = 380, T_TOTAL = 1300, T_SENT = 2500, T_REPLY = 3400;

function Popup({ shopName, onClose }: { shopName: string; onClose: () => void }) {
  const total = useCountUp(TOTAL, T_TOTAL + 150, 850);
  const later = () => { markNews("quote", "later"); onClose(); };
  useBackClose(later);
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

        {/* the stage: his quotation, made, sent, and said yes to */}
        <div className="relative h-[372px] overflow-hidden"
          style={{ background: "radial-gradient(120% 90% at 50% 0%, #fff4ec 0%, #ffe3d0 55%, #ffd2b5 100%)" }}>
          <div className="wn-paper absolute left-[calc(50%-136px)] top-[24px] w-[272px] rounded-2xl bg-white px-5 pb-4 pt-4"
            style={{ boxShadow: "0 20px 44px rgba(124, 45, 18, 0.22), 0 2px 6px rgba(124, 45, 18, 0.08)" }}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[15px] font-extrabold leading-tight" style={{ color: "var(--ink)" }}>{shopName || "Your shop"}</div>
                <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--accent)" }}>Quotation</div>
              </div>
              <div className="pt-0.5 text-right text-[10px] leading-tight tabnum" style={{ color: "var(--ink-3)" }}>Q-0001<br />Today</div>
            </div>
            <div className="mb-1 mt-3 h-px" style={{ background: "var(--line)" }} />
            {ROWS.map((r, i) => (
              <div key={r.name} className="wn-in flex items-center gap-2 py-2"
                style={{ animationDelay: `${T_ROW + i * T_ROW_GAP}ms`, borderBottom: "1px dashed var(--line)" }}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold" style={{ color: "var(--ink)" }}>{r.name}</span>
                  <span className="block text-[11.5px]" style={{ color: "var(--ink-3)" }}>{r.size}</span>
                </span>
                <span className="text-[14px] font-semibold tabnum" style={{ color: "var(--ink-2)" }}>{rupees(r.amt)}</span>
              </div>
            ))}
            <div className="wn-in mt-3 flex items-baseline justify-between" style={{ animationDelay: `${T_TOTAL}ms` }}>
              <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Total</span>
              <span className="text-[26px] font-extrabold leading-none tracking-tight tabnum" style={{ color: "var(--ink)" }}>{rupees(total)}</span>
            </div>
          </div>

          {/* sent… */}
          <div className="wn-pop absolute right-[calc(50%-150px)] top-[252px] flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-[12.5px] font-bold text-white"
            style={{ animationDelay: `${T_SENT}ms`, background: "var(--wa)", boxShadow: "0 8px 20px rgba(31, 168, 85, 0.35)" }}>
            <span className="grid h-5 w-5 place-items-center rounded-full" style={{ background: "rgba(255,255,255,0.22)" }}>
              <svg aria-hidden width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
            Sent on WhatsApp
          </div>

          {/* …and the customer says yes: the moment he quotes for */}
          <div className="wn-pop absolute bottom-[12px] left-[calc(50%-150px)] max-w-[230px] rounded-2xl rounded-bl-md px-3.5 py-2.5 text-[14px] font-semibold leading-snug"
            style={{ animationDelay: `${T_REPLY}ms`, background: "#ffffff", color: "var(--ink)", boxShadow: "0 10px 24px rgba(17, 24, 39, 0.18)", transformOrigin: "bottom left" }}>
            Rate theek hai. Kaam shuru karo 👍
            <span className="mt-0.5 block text-right text-[10px] font-medium" style={{ color: "var(--ink-3)" }}>Customer · just now</span>
          </div>
        </div>

        {/* one idea */}
        <div className="px-6 pt-6 text-center" style={{ paddingBottom: "calc(18px + env(safe-area-inset-bottom))" }}>
          <span className="inline-block rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em]"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>New</span>
          <h2 id="wn-title" className="mt-3 text-[28px] font-extrabold leading-[1.1] tracking-tight" style={{ color: "var(--ink)" }}>
            Pehle quotation bhejo.<br /><span style={{ color: "var(--accent)" }}>Kaam aapka.</span>
          </h2>
          <p className="mt-3 text-[16px] font-semibold tracking-wide" style={{ color: "var(--ink-3)" }}>
            Size. Rate. Send.
          </p>
          <Link href="/quote" onClick={() => markNews("quote", "try")}
            className="btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[17px] font-bold">
            Make a quotation
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </Link>
          <button type="button" onClick={later} className="mt-1.5 w-full py-2.5 text-[14px] font-semibold" style={{ color: "var(--ink-3)" }}>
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
@keyframes wn-paper { from { transform: translateY(80px) scale(.95); opacity: 0 } to { transform: rotate(-2deg); opacity: 1 } }
@keyframes wn-in { from { transform: translateY(8px); opacity: 0 } to { transform: none; opacity: 1 } }
@keyframes wn-pop { 0% { transform: scale(.6) translateY(12px); opacity: 0 } 70% { transform: scale(1.05); opacity: 1 } 100% { transform: none; opacity: 1 } }
.wn-fade { animation: wn-fade .25s ease-out both }
.wn-rise { animation: wn-rise .45s cubic-bezier(.2,.8,.2,1) both }
.wn-paper { animation: wn-paper .7s cubic-bezier(.2,.8,.2,1) .15s both }
.wn-in { animation: wn-in .4s ease-out both }
.wn-pop { animation: wn-pop .45s cubic-bezier(.2,.8,.2,1) both }
@media (prefers-reduced-motion: reduce) {
  .wn-fade, .wn-rise, .wn-paper, .wn-in, .wn-pop { animation-duration: 1ms !important; animation-delay: 0ms !important }
}
`;
