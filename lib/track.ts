/**
 * Counts the steps that matter — a material list made, an order sent — as
 * page views on made-up paths ("/done/material-list"), so they show up in
 * Vercel Web Analytics on the free plan (custom events need Pro). Nothing
 * about the job or the shop is sent: only the step's name.
 */
import { pageview } from "@vercel/analytics";
import { loadProjects } from "@/lib/projects";
import { CAME_PARAM, inAppBrowser } from "@/lib/inapp";

export type Step =
  | "material-list"
  | "cutting-sheet"
  | "order-open"
  | "sent/aluminium-order"
  | "sent/glass-order"
  | "sent/cutting-sheet"
  | "quotation"
  | "sent/quotation"
  | "hardware"
  | "sent/hardware-order"
  | "3d"
  | "costing-open"
  | "estimate"
  | `shared-app/${"banner" | "card" | "home"}`;

/**
 * Where this phone first came from (a QR, a friend's share, Instagram…),
 * kept for good. Every step is then counted a second time under
 * "/via/<source>/<step>", so a report can follow each source all the way:
 * how many came, how many made a material list, sent an order, installed,
 * came back. Nothing about the person or the job is sent.
 */
const VIA_KEY = "fabriq.via";
function via(): string | null {
  try { return localStorage.getItem(VIA_KEY); } catch { return null; }
}

function view(path: string): void {
  try {
    pageview({ route: path, path });
  } catch {
    /* analytics blocked or not loaded — the app works the same */
  }
}

export function markStep(step: Step): void {
  view(`/done/${step}`);
  const v = via();
  if (v) view(`/via/${v}/${step}`);
  // per phone, for the "who comes back" report: lists made and orders sent
  const u = uid();
  if (u && (step === "material-list" || step.startsWith("sent/"))) view(`/u/${u}/${step}`);
}

/** The AI tools people ask instead of searching (founder 2027-01-01). ChatGPT puts its name on the link;
 *  the others are known by the page the visitor left. Counted as "ai-chatgpt", "ai-gemini" and so on. */
const AI_TOOLS: [host: string, name: string][] = [["chatgpt.com", "chatgpt"], ["chat.openai.com", "chatgpt"], ["gemini.google.com", "gemini"], ["perplexity.ai", "perplexity"], ["copilot.microsoft.com", "copilot"], ["claude.ai", "claude"], ["grok.com", "grok"], ["meta.ai", "meta"]];
export function aiSource(utm: string | null, referrer: string): string | null {
  let host = (utm ?? "").toLowerCase();
  if (!host) try { host = new URL(referrer).hostname; } catch { return null; }
  const hit = AI_TOOLS.find(([h]) => host === h || host.endsWith(`.${h}`));
  return hit ? `ai-${hit[1]}` : null;
}

/**
 * Where a visitor came from, in one word, for the login (founder 2027-01-02: "21 came from Google, how
 * many logged in?"): the link's own tag, else the app or site they left, else the built-in browser they
 * are in, else "direct". Only the site's name: never the page, or what was searched.
 */
export function cameFrom(utm: string | null, referrer: string, inApp: string | null, own = ""): string {
  const ai = aiSource(utm, referrer);
  if (ai) return ai;
  const tag = (utm ?? "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  if (tag && tag !== "open-in-chrome") return tag;
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase().replace(/^www\./, ""); } catch { /* typed in, or the app hides it */ }
  if (host && host !== own.replace(/^www\./, "")) {
    if (/youtube/.test(host) || host === "youtu.be") return "youtube";
    if (/(^|\.)instagram\.|^com\.instagram/.test(host)) return "instagram";
    if (/(^|\.)(facebook|fb)\.com$|^com\.facebook/.test(host)) return "facebook";
    if (/whatsapp/.test(host)) return "whatsapp";
    if (/^google\.[a-z.]+$/.test(host) || host === "com.google.android.googlequicksearchbox") return "google";
    return host.slice(0, 40);
  }
  return inApp && inApp !== "this app" ? inApp.toLowerCase() : "direct";
}

/** All that is noted of a new login's arrival: the source, the link's own name (which post or QR), the
 *  first page opened and when. The phone and browser are added at the login (founder 2027-01-02). */
export interface Came { from: string; link?: string; page: string; at: number; phone?: string; browser?: string }

const CAME_KEY = "fabriq.came";
/** what a link or the storage held, or null when it is not one of ours */
export function readCame(raw: string | null): Came | null {
  try {
    const c = JSON.parse(raw ?? "null") as Came | null;
    return c && typeof c.from === "string" && c.from && typeof c.page === "string" && typeof c.at === "number" ? c : null;
  } catch { return null; }
}
/** The first place this phone came from, kept until its login ("direct" gives way to a real one). */
export function keepCame(): void {
  try {
    const url = new URL(window.location.href), raw = url.searchParams.get(CAME_PARAM), carried = readCame(raw);
    if (raw !== null) {
      url.searchParams.delete(CAME_PARAM);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    const had = readCame(localStorage.getItem(CAME_KEY));
    if (had && had.from !== "direct") return;
    const from = cameFrom(url.searchParams.get("utm_source") || via(), document.referrer, inAppBrowser(), window.location.hostname);
    if (had && !carried && from === "direct") return;
    const link = (url.searchParams.get("utm_campaign") ?? "").slice(0, 60);
    const now: Came = carried ?? { from, page: url.pathname.slice(0, 80), at: had?.at ?? Date.now(), ...(link && link !== "open-in-chrome" ? { link } : {}) };
    localStorage.setItem(CAME_KEY, JSON.stringify(now));
  } catch { /* storage blocked: the login simply has no source */ }
}
/** the kind of phone and the browser, in a word each */
export function deviceOf(ua: string, inApp: string | null): { phone: string; browser: string } {
  return {
    phone: /iPhone|iPad|iPod/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : "Computer",
    browser: inApp && inApp !== "this app" ? `${inApp} app` : /SamsungBrowser/.test(ua) ? "Samsung" : /EdgA?\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox"
      : /HeyTap|VivoBrowser|MiuiBrowser|UCBrowser/.test(ua) ? "Phone's own" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other",
  };
}
export function came(): Came | null {
  try {
    const c = readCame(localStorage.getItem(CAME_KEY));
    return c && { ...c, ...deviceOf(navigator.userAgent, inAppBrowser()) };
  } catch { return null; }
}
const NAMES: Record<string, string> = { google: "Google", instagram: "Instagram", facebook: "Facebook", youtube: "YouTube", whatsapp: "WhatsApp", direct: "Direct", "ai-chatgpt": "ChatGPT", "ai-gemini": "Gemini", "ai-perplexity": "Perplexity", "ai-copilot": "Copilot", "ai-claude": "Claude", "ai-grok": "Grok", "ai-meta": "Meta AI" };
export const sourceName = (from: string): string => NAMES[from] ?? from;

/**
 * Where the visitor came from — the `utm_source` on the link or QR (e.g. the
 * Diwali sweet-box QR carries `diwali_box`). The free plan cannot break
 * visits down by UTM, so the source is counted as a view of "/from/<source>"
 * (and "/from/<source>/<campaign>" when a campaign is set), once per visit.
 */
export function markSource(): void {
  keepCame();
  try {
    const q = new URLSearchParams(window.location.search);
    const ai = aiSource(q.get("utm_source"), document.referrer);
    const clean = (v: string | null) => (v ?? "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
    const src = ai ?? clean(q.get("utm_source"));
    if (!src) return;
    const camp = clean(q.get("utm_campaign"));
    // first source wins: the jump on to Chrome is not a source of its own
    if (src !== "open-in-chrome" && !localStorage.getItem(VIA_KEY)) localStorage.setItem(VIA_KEY, src);
    const path = `/from/${src}${camp ? `/${camp}` : ""}`;
    if (sessionStorage.getItem("fabriq.from") === path) return; // a reload is not a new visit
    // <Analytics> sets up window.va a moment after the page mounts: wait for
    // it (up to ~5 s), or the view is dropped without a sound.
    let tries = 0;
    const send = () => {
      const w = window as unknown as { va?: unknown };
      if (typeof w.va === "function") {
        pageview({ route: path, path });
        sessionStorage.setItem("fabriq.from", path);
      } else if (++tries < 25) setTimeout(send, 200);
    };
    send();
  } catch {
    /* storage or analytics blocked — the app works the same */
  }
}

/** Sends a view of `path` once <Analytics> is ready (it sets up window.va a
 *  moment after the page mounts); gives up quietly after ~5 s. */
function sendWhenReady(path: string, onSent?: () => void): void {
  let tries = 0;
  const send = () => {
    try {
      const w = window as unknown as { va?: unknown };
      if (typeof w.va === "function") { pageview({ route: path, path }); onSent?.(); }
      else if (++tries < 25) setTimeout(send, 200);
    } catch { /* analytics blocked — nothing to count */ }
  };
  send();
}

/**
 * The installed app: an install is counted as /done/installed when the phone
 * adds FabriQ to its home screen, and an opening from the home screen
 * (standalone display, or iOS's navigator.standalone) as /from/home-screen,
 * once per session — the shops that keep FabriQ on their phone and use it.
 */
export function markInstalls(): void {
  try {
    window.addEventListener("appinstalled", () => {
      sendWhenReady("/done/installed");
      const v = via();
      if (v) sendWhenReady(`/via/${v}/installed`);
    }, { once: true });
    const standalone = window.matchMedia?.("(display-mode: standalone)").matches
      || (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (!standalone || sessionStorage.getItem("fabriq.home") === "1") return;
    sendWhenReady("/from/home-screen", () => sessionStorage.setItem("fabriq.home", "1"));
    const v = via();
    if (v) sendWhenReady(`/via/${v}/home-screen`);
    // tie the opening to the phone's code, so the report can say which of
    // the people who made lists or sent orders came in through the icon
    sendWhenReady(`/u/${ensureUid()}/home-screen`);
  } catch {
    /* storage or analytics blocked — the app works the same */
  }
}

/** One opening as the report needs it: what kind, which system, how built, how big. */
export interface MadeItem { type: string; system: string; label: string; wFt: number; hFt: number; qty: number }

const slug = (v: string) => v.replace(/undefined|null/g, "").toLowerCase().replace(/×/g, "x").replace(/[^a-z0-9.x]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
const half = (ft: number) => (Math.round(ft * 2) / 2).toString();

/**
 * What the material list was made for — counted as views of made-up paths so
 * the report can say what fabricators build most:
 *   /made/<type>/<system>/<how it is built>   once per size (its qty is in /job/pcs)
 *   /size/<type>/<w>x<h>                      size to the nearest half foot
 *   /job/pcs/<n>, /job/unit/<ft|in|mm>        size of the job, unit typed in
 * No customer name, shop or price leaves the phone. The same job shown again
 * in the same visit is not counted twice.
 */
export function markMade(items: MadeItem[], unit: string): void {
  if (!items.length) return;
  try {
    const key = JSON.stringify(items);
    if (sessionStorage.getItem("fabriq.made") === key) return;
    sessionStorage.setItem("fabriq.made", key);
  } catch { /* storage blocked — count it anyway */ }
  let pcs = 0;
  for (const it of items) {
    pcs += it.qty;
    const made = `/made/${slug(it.type)}/${slug(it.system)}/${slug(it.label)}`;
    const size = `/size/${slug(it.type)}/${half(it.wFt)}x${half(it.hFt)}`;
    // once per size: 50 of one window sent 100 views, and the month's free count is shared by all shops
    view(made); view(size);
  }
  const bucket = pcs <= 1 ? "1" : pcs <= 3 ? "2-3" : pcs <= 5 ? "4-5" : pcs <= 10 ? "6-10" : pcs <= 20 ? "11-20" : "21+";
  view(`/job/pcs/${bucket}`);
  view(`/job/unit/${slug(unit)}`);
}

/* —— the same person, day after day ——
 * Vercel forgets a visitor after a day, so "14 people today" cannot say how
 * many came yesterday too. Each phone gets a short random code of its own
 * (no name, no number — the code is all the report ever sees), and once a
 * day the app says: this code is here, new or returning, since when, and on
 * how many days so far.
 */
const UID_KEY = "fabriq.uid";
function uid(): string | null {
  try { return localStorage.getItem(UID_KEY); } catch { return null; }
}
/** this phone's code, made on first need (storage errors are the caller's) */
function ensureUid(): string {
  let id = localStorage.getItem(UID_KEY);
  if (!id) {
    id = Math.random().toString(36).slice(2, 8);
    localStorage.setItem(UID_KEY, id);
  }
  return id;
}
/** today in India, YYYY-MM-DD */
const istDay = (t: number) => new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);

export function markVisitor(): void {
  try {
    const today = istDay(Date.now());
    if (localStorage.getItem("fabriq.seen") === today) return; // counted today already
    const id = ensureUid();
    // first day: kept from the first visit after this change; for a phone that
    // was here before, its oldest saved job says when it started
    let first = localStorage.getItem("fabriq.first");
    let isNew = false;
    if (!first) {
      const oldest = loadProjects().reduce((m, p) => Math.min(m, p.created || Infinity), Infinity);
      first = Number.isFinite(oldest) ? istDay(oldest) : today;
      isNew = !Number.isFinite(oldest);
      localStorage.setItem("fabriq.first", first);
    }
    const days: string[] = JSON.parse(localStorage.getItem("fabriq.days") || "[]");
    if (!days.includes(today)) days.push(today);
    localStorage.setItem("fabriq.days", JSON.stringify(days.slice(-120)));
    const since = Math.round((Date.parse(today) - Date.parse(first)) / 86400_000);
    const sinceB = since === 0 ? "0" : since <= 3 ? "1-3" : since <= 7 ? "4-7" : since <= 14 ? "8-14" : since <= 30 ? "15-30" : "31+";
    const n = days.length;
    const daysB = n === 1 ? "1" : n === 2 ? "2" : n <= 4 ? "3-4" : n <= 7 ? "5-7" : n <= 14 ? "8-14" : "15+";
    const done = () => localStorage.setItem("fabriq.seen", today);
    sendWhenReady(`/u/${id}`, done);
    sendWhenReady(isNew ? "/active/new" : "/active/returning");
    sendWhenReady(`/active/since/${sinceB}`);
    sendWhenReady(`/active/days/${daysB}`);
  } catch {
    /* storage blocked — nothing to count */
  }
}

/** How many times this phone has opened FabriQ (a reload is not a new opening). */
function opens(): number {
  let n = Number(localStorage.getItem("fabriq.opens")) || 0;
  if (!sessionStorage.getItem("fabriq.open")) {
    n += 1;
    localStorage.setItem("fabriq.opens", String(n));
    sessionStorage.setItem("fabriq.open", "1");
  }
  return n;
}

/** Not this phone's first opening of FabriQ (the very first time, they are still finding their way). */
export function isReturning(): boolean {
  try {
    if (opens() >= 2) return true;
    // here before openings were counted: an earlier first day, or a job saved before today
    const today = istDay(Date.now());
    const first = localStorage.getItem("fabriq.first");
    if (first && first !== today) return true;
    return loadProjects().some((p) => p.created && istDay(p.created) !== today);
  } catch {
    return false;
  }
}

/**
 * "Hisaab sahi laga?" under the material list. A yes, or what was wrong
 * (and an optional line in their words), with the system the list was for:
 *   /feedback/ok/<type>-<system>
 *   /feedback/wrong/<reason>/<type>-<system>
 *   /feedback/note/<their line, made path-safe>
 * The note is what they typed about the sizes — nothing else is sent.
 */
export function markFeedback(what: "ok" | "wrong", system: string, reason?: string, note?: string): void {
  const sys = slug(system) || "unknown";
  if (what === "ok") { view(`/feedback/ok/${sys}`); return; }
  view(`/feedback/wrong/${slug(reason ?? "other") || "other"}/${sys}`);
  const n = (note ?? "").trim().toLowerCase().replace(/[^a-z0-9\u0900-\u097f.x]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
  if (n) view(`/feedback/note/${sys}/${n}`);
}

/* —— shops changing their own systems (System Studio) ——
 * Counted once per visit for each system and kind of change, so a shop typing
 * a size letter by letter is still one change:
 *   /done/system/<kind>                 how many changed anything
 *   /done/system/<kind>/<built-in>      which built-in series it started from
 *   /u/<code>/system-<kind>             who: the same code as their lists and orders
 * Nothing about the sizes or the shop is sent.
 */
export type SystemEdit = "cut-changed" | "changed" | "new" | "section-added" | "deleted";

export function markSystem(kind: SystemEdit, sysId: string, basedOn?: string): void {
  try {
    const key = `fabriq.sys.${kind}.${sysId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch { /* storage blocked — count it anyway */ }
  view(`/done/system/${kind}`);
  if (basedOn) view(`/done/system/${kind}/${slug(basedOn)}`);
  const u = uid();
  if (u) view(`/u/${u}/system-${kind}`);
}

/**
 * The "new: quotation" popup for returning fabricators: shown, tried, later.
 * Counted as views of "/news/<feature>/<what>", nothing about the person.
 */
export function markNews(feature: string, what: "shown" | "try" | "later" | "sent" | "in" | "failed" | "number" | "free"): void {
  view(`/news/${feature}/${what}`);
}

/**
 * Which piece a shop moved and by how much (on a plain 5′ × 4′ window, against
 * the system as it was when this visit started), so the report can say e.g.
 * "Domal 27, 3 track: interlock 3 sut shorter" without asking anyone:
 *   /done/system/cut/<built-in>/<n>t/<piece>/<±sut>
 *   /u/<code>/cut/<built-in>/<n>t/<piece>/<±sut>
 * Sent once per visit for each piece and amount.
 */
export function markCutMoves(basedOn: string | undefined, moves: { tracks: number; part: string; sut: number }[]): void {
  const u = uid();
  for (const m of moves) {
    const tail = `${slug(basedOn ?? "own")}/${m.tracks}t/${slug(m.part)}/${m.sut > 0 ? "+" : ""}${m.sut}sut`;
    try {
      const key = `fabriq.cut.${tail}`;
      if (sessionStorage.getItem(key)) continue;
      sessionStorage.setItem(key, "1");
    } catch { /* storage blocked — count it anyway */ }
    view(`/done/system/cut/${tail}`);
    if (u) view(`/u/${u}/cut/${tail}`);
  }
}
