"use client";
/**
 * Login first (founder 2026-12-22): a screen of its own before the app — mobile
 * number, SMS code, then name, firm (optional) and city, once per phone. Every
 * login is on record for the founder's list (/admin).
 *
 * How it looks: the workshop's own drawing on dark, a clean white sheet to fill.
 * The details step keeps the same dark top (founder 2026-12-23: match the first
 * step) and the app is seen at work on it, in the same dark colours.
 *
 * The first screen offers two ways (founder 2026-12-30): the mobile number, or the whole app for
 * one visit without login. Once that visit is over, login is compulsory: straight to the number.
 *
 * It never locks a shop out for a fault that is ours: when SMS login itself is
 * down, "Continue for now" opens the app for that visit. A phone already logged
 * in opens at once, without internet too.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cloudOn } from "@/lib/cloud/client";
import { currentUser, enter, myShop, profileDone, saveProfile, touchLogin } from "@/lib/cloud/run";
import { freeLeft, isIn, mayEnter, setIn, setPass, startFree } from "@/lib/cloud/local";
import { loadShop } from "@/lib/shop";
import { keepCame, markNews } from "@/lib/track";
import { PhoneLogin, codeOnItsWay } from "@/components/phone-login";
import { openJob, useInApp } from "@/components/open-in-browser";
import { chromeLink, isAndroid, takeFreeVisit } from "@/lib/inapp";
import { AppClips, preloadClips } from "@/components/app-clips";
import { CityInput } from "@/components/city-input";

const GATED = new Set(["/", "/quote", "/studio"]);

/** this visit: log in inside the app that opened the link */
const HERE = "fabriq.login.here";

type View = "checking" | "first" | "phone" | "details" | "retry" | "opening" | "open";

export function LoginGate() {
  const path = usePathname();
  const gated = cloudOn() && GATED.has(path);
  const [v, setV] = useState<View>("checking");
  const [msg, setMsg] = useState("");
  const [d, setD] = useState({ person: "", firm: "", city: "" });
  const root = useRef<HTMLDivElement>(null);
  const inApp = useInApp();
  /** chose to log in inside Instagram all the same */
  const [here, setHere] = useState(() => { try { return typeof window !== "undefined" && sessionStorage.getItem(HERE) === "1"; } catch { return false; } });

  /** Someone is logged in: straight into the app, or their details first. */
  const go = async (fresh: boolean) => {
    const u = await currentUser();
    if (!u) return setV(freeLeft() && !codeOnItsWay() ? "first" : "phone");
    try {
      if (fresh) await touchLogin();
      const s = await myShop();
      if (s && profileDone(s)) {
        setV("opening");
        await enter(s);
        window.location.reload();
        return;
      }
      setD({ person: s?.person ?? "", firm: s?.name || loadShop().name.trim(), city: s?.city ?? "" });
      setV("details");
    } catch (e) {
      setMsg((e as Error).message);
      setV("retry");
    }
  };

  useEffect(() => {
    if (!gated) return;
    keepCame();
    if (!isIn()) takeFreeVisit();
    if (mayEnter()) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setV("open");
      // logged out somewhere else (another tab, login removed): ask again
      if (isIn()) void currentUser().then((u) => { if (!u) { setIn(false); setV("phone"); } }).catch(() => { /* offline */ });
      return;
    }
    // a new phone sees the first screen at once; the login check (a big download) goes on behind it
    if (freeLeft() && !codeOnItsWay()) {
      setV("first");
      void currentUser().then((u) => { if (u) void go(false); }).catch(() => { /* offline */ });
      return;
    }
    void go(false);
    // the page is checked when it opens, not on every render
  }, [gated]);

  const up = gated && v !== "open";
  // the app behind is out of reach while the login is up
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle("fq-gate", up);
    if (!up) return;
    const behind = [...document.body.children].filter((x) => x instanceof HTMLElement && x !== root.current && !x.contains(root.current) && x.tagName !== "SCRIPT") as HTMLElement[];
    behind.forEach((x) => { x.inert = true; });
    return () => { behind.forEach((x) => { x.inert = false; }); };
  }, [up, v]);
  // how far each person gets: the login screen, the number step, or in without login
  const told = useRef(false);
  useEffect(() => {
    if (v !== "first" && v !== "phone") return;
    if (!told.current) { told.current = true; markNews("login", "shown"); }
    if (v === "phone") markNews("login", "number");
  }, [v]);

  if (!cloudOn() || !gated || v === "open") return null;
  if (v === "checking") return <div ref={root} id="fq-splash" className="fixed inset-0 z-[90] place-items-center" style={{ background: INK }}><Logo big /></div>;

  const light = v === "details" || v === "opening";
  const save = async () => {
    setV("opening"); setMsg("");
    try {
      await saveProfile({ person: d.person.trim(), firm: d.firm.trim(), city: d.city.trim() });
      const s = await myShop();
      if (!s) throw new Error("Could not save. Check the internet and try again.");
      await enter(s);
      window.location.reload();
    } catch (e) { setMsg((e as Error).message); setV("details"); }
  };

  return (
    <div ref={root} role="dialog" aria-modal="true" aria-label="Login" className={`lg-root fixed inset-0 z-[90] overflow-y-auto ${light ? "lg-light" : ""}`} style={{ background: INK }}>
      <div className="mx-auto flex min-h-full w-full flex-col lg:max-w-none lg:flex-row">
        <div className="lg-stage relative flex min-h-[210px] flex-1 flex-col overflow-hidden px-6 pb-12 pt-6 lg:p-12">
          <Logo />
          <div className="relative grid flex-1 place-items-center py-5">
            {v === "first" || v === "phone" || v === "retry" ? <div className="lg-hero flex w-full flex-col items-center gap-6 lg:gap-12"><Drawing /><Tagline /></div> : <About />}
          </div>
        </div>

        <div className={`lg-sheet relative -mt-7 flex ${v === "first" ? "" : "min-h-[372px]"} flex-col rounded-t-[28px] bg-white px-6 pt-8 lg:mt-0 lg:w-[480px] lg:justify-center lg:rounded-none lg:px-12`}
          style={{ paddingBottom: "calc(24px + env(safe-area-inset-bottom))" }}>
          <div className="mx-auto w-full max-w-[440px]">
          {v === "first" && (
            <div className="lg-in">
              <h1 className="sr-only">Welcome to FabriQ</h1>
              <button type="button" className="lg-btn" onClick={() => setV("phone")}>
                <svg aria-hidden className="shrink-0 max-[359px]:hidden" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6" /><path d="M10.6 18.2h2.8" /></svg>
                Continue with mobile number
              </button>
              <button type="button" className="lg-btn-2 mt-3" onClick={() => { markNews("login", "free"); startFree(); setV("open"); }}>Use once without login</button>
              <p className="mt-4 flex items-center justify-center gap-3 text-[13px] font-medium" style={{ color: "var(--ink-3)" }}>
                <Link href="/features" className="py-1.5">What FabriQ does</Link>
                <span aria-hidden className="h-3 w-px" style={{ background: "#cfd4dc" }} />
                <Link href="/privacy" className="py-1.5">Privacy</Link>
              </p>
            </div>
          )}
          {v === "phone" && freeLeft() && !codeOnItsWay() && (
            <button type="button" onClick={() => setV("first")} className="-ml-2 -mt-4 mb-1 flex h-11 items-center gap-1 px-2 text-[15px] font-bold" style={{ color: "var(--ink-2)" }}>
              <span aria-hidden>←</span> Back
            </button>
          )}
          {v === "phone" && inApp && !here && isAndroid() && !codeOnItsWay() && (
            /* inside Instagram: Chrome first, or the login has to be done again there (it keeps its own storage) */
            <div className="lg-in">
              <h1 className="text-[27px] font-extrabold leading-tight tracking-tight">Continue in Chrome</h1>
              <p className="mt-1.5 text-[15px] leading-relaxed" style={{ color: "var(--ink-3)" }}>You log in only once there. Sending PDFs and installing the app also work in Chrome.</p>
              <a href={chromeLink(openJob())} className="lg-btn mt-6">Open in Chrome</a>
              <button type="button" onClick={() => { try { sessionStorage.setItem(HERE, "1"); } catch { /* this page only */ } setHere(true); }}
                className="mt-2 h-12 w-full text-[15px] font-bold" style={{ color: "var(--ink-2)" }}>Log in here</button>
            </div>
          )}
          {v === "phone" && !(inApp && !here && isAndroid() && !codeOnItsWay()) && (
            <PhoneLogin onSent={preloadClips} onIn={() => void go(true)} onPass={() => { setPass(); setV("open"); }} foot={<Foot />} />
          )}

          {(v === "details" || v === "opening") && (
            <form className="lg-in" onSubmit={(e) => { e.preventDefault(); if (ready(d)) void save(); }}>
              <h1 className="text-[27px] font-extrabold leading-tight tracking-tight">Enter your details</h1>
              <div className="mt-6 flex flex-col gap-3">
                <Line label="Your name" value={d.person} auto="name" onChange={(person) => setD({ ...d, person })} />
                <Line label="Firm name" optional value={d.firm} auto="organization" onChange={(firm) => setD({ ...d, firm })} />
                <CityInput label="City" value={d.city} onChange={(city) => setD({ ...d, city })} />
              </div>
              {msg && <p role="alert" className="mt-3 text-sm font-semibold" style={{ color: "var(--bad)" }}>{msg}</p>}
              <button type="submit" disabled={!ready(d) || v === "opening"} className="lg-btn mt-6">
                {v === "opening" ? <><Spin /> Opening FabriQ</> : "Open FabriQ"}
              </button>
              <p className="mt-4 flex items-center justify-center gap-1.5 text-[13px]" style={{ color: "var(--ink-3)" }}>
                <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9.5" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                Your details are never sold or shared
              </p>
            </form>
          )}

          {v === "retry" && (
            <div className="lg-in">
              <h1 className="text-[27px] font-extrabold leading-tight tracking-tight">No internet connection</h1>
              <p role="alert" className="mt-1.5 text-[15px]" style={{ color: "var(--ink-3)" }}>{msg}</p>
              <button type="button" className="lg-btn mt-6" onClick={() => { setV("opening"); void go(true); }}>Try again</button>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}

const INK = "#12161d";
const ready = (d: { person: string; city: string }) => d.person.trim().length >= 2 && d.city.trim().length >= 2;

function Foot() {
  return (
    <p className="mt-5 text-center text-[12.5px] leading-relaxed" style={{ color: "var(--ink-3)" }}>
      By continuing you agree to our <Link href="/privacy" className="font-semibold underline underline-offset-2" style={{ color: "var(--ink-2)" }}>privacy terms</Link>.
      <br /><Link href="/features" className="font-semibold underline underline-offset-2" style={{ color: "var(--ink-2)" }}>What FabriQ does</Link>
    </p>
  );
}

function Logo({ big }: { big?: boolean }) {
  return <div className={`relative font-extrabold tracking-tight text-white ${big ? "text-4xl" : "text-[22px]"}`}>Fabri<span style={{ color: "#ff7a33" }}>Q</span></div>;
}

export function Spin() {
  return <span aria-hidden className="lg-spin inline-block h-[18px] w-[18px] rounded-full border-2 border-white/35 border-t-white" />;
}

/** A field whose label moves up out of the way once it is used. */
function Line({ label, optional, value, auto, last, onChange }: { label: string; optional?: boolean; value: string; auto: string; last?: boolean; onChange: (v: string) => void }) {
  return (
    <label className="lg-field relative block">
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder=" " autoComplete={auto} autoCapitalize="words" maxLength={80}
        enterKeyHint={last ? "go" : "next"} required={!optional} />
      <span>{label}{optional && <i> · optional</i>}</span>
    </label>
  );
}

/** A two-shutter window, drawn the way it is drawn in the shop: outline, shutters, sizes. */
function Drawing() {
  const l = (d: string, i: number, o: React.SVGProps<SVGPathElement> = {}) => (
    <path key={d} d={d} pathLength={1} className="lg-draw" style={{ animationDelay: `${i * 110}ms` }} {...o} />
  );
  return (
    <svg viewBox="0 0 320 214" className="w-full max-w-[330px] lg:max-h-[52vh] lg:max-w-[520px]" fill="none" stroke="#e8edf5" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" role="img" aria-label="Window drawing with sizes">
      {l("M50 14H290V166H50Z", 0, { strokeWidth: 2.4 })}
      {l("M57 21H283V159H57Z", 1, { opacity: 0.45 })}
      <g className="lg-slide">
        <rect x="163" y="25" width="116" height="130" fill="#7fb2ff" fillOpacity=".10" stroke="none" className="lg-glass" />
        {l("M163 25H279V155H163Z", 3)}
        {l("M171 33H271V147H171Z", 4, { opacity: 0.6 })}
        {l("M196 74L224 46M204 92L250 46", 7, { opacity: 0.35 })}
      </g>
      <rect x="61" y="25" width="116" height="130" fill="#7fb2ff" fillOpacity=".14" stroke="none" className="lg-glass" />
      {l("M61 25H177V155H61Z", 2)}
      {l("M69 33H169V147H69Z", 3, { opacity: 0.6 })}
      {l("M92 74L120 46M100 92L146 46", 6, { opacity: 0.35 })}
      <g stroke="#ff7a33" strokeWidth="1.4">
        {l("M50 176V196M290 176V196M50 187H142M198 187H290M50 187l7-3.5M50 187l7 3.5M290 187l-7-3.5M290 187l-7 3.5", 8)}
        {l("M20 14H40M20 166H40M29 14V74M29 106V166M29 14l-3.5 7M29 14l3.5 7M29 166l-3.5-7M29 166l3.5-7", 9)}
      </g>
      <g className="lg-num" fill="#fff" stroke="none" fontSize="14" fontWeight="700" textAnchor="middle">
        <text x="170" y="192">6 ft</text>
        <text x="29" y="94" transform="rotate(-90 29 90)">4 ft</text>
      </g>
    </svg>
  );
}

/** Letters come out of a soft blur, drifting in from a wider spacing, one after
 *  another (founder 2026-12-22: professional, the way big apps do it — no tumbling). */
function Fly({ lines, from }: { lines: string[]; from: number }) {
  let n = 0;
  return lines.map((l) => (
    <span key={l} aria-hidden className="block whitespace-nowrap">
      {[...l].map((ch, i) => (
        <span key={i} className="lg-fly" style={{ "--x": `${((i - (l.length - 1) / 2) * 5).toFixed(1)}px`, animationDelay: `${from + n++ * 26}ms` } as React.CSSProperties}>{ch === " " ? "\u00a0" : ch}</span>
      ))}
    </span>
  ));
}

function Tagline() {
  return (
    <div className="text-center text-white">
      <p className="lg-line text-[29px] font-semibold leading-[1.18] tracking-[-0.022em] lg:text-[52px]" aria-label="Fabricator ka smart saathi.">
        <Fly lines={["Fabricator ka", "smart saathi."]} from={1100} />
      </p>
      <p className="lg-late mt-2.5 text-[14px] lg:mt-5 lg:text-[18px]" style={{ color: "#98a2b3" }}>Sirf size daaliye. Poora hisaab taiyar.</p>
    </div>
  );
}

/** Who the person is giving their details to: made for their trade, and what it does, happening right here. */
function About() {
  return (
    <div className="lg-about w-full max-w-[380px] lg:max-w-[600px] text-white">
      <p className="lg-made text-[33px] font-bold leading-[1.1] tracking-[-0.032em] lg:text-[60px]" aria-label="Made for Indian aluminium workshops">
        <Fly lines={["Made for Indian", "aluminium workshops"]} from={100} />
      </p>
      <div className="mt-5 lg:mt-10"><AppClips /></div>
    </div>
  );
}
