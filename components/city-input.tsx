"use client";
/**
 * The city box on the login (founder 2026-12-23): as the shop types, the places of
 * that name come up under the box with their district and state ("Sikar · Rajasthan",
 * "Sikarpura · Jodhpur, Rajasthan"), the way a map shows them. The spelling the shop
 * says out loud finds the place too ("Reengus" → Ringas, "Neem Ka Thana" →
 * Nimkathana, "Laxmangarh" → Lachhmangarh), and old names find the new ones
 * ("Bangalore" → Bengaluru). On an empty box a small card offers to fill it from the
 * phone's location. The list is India Post's (scripts/places.py), served in small
 * files fetched only when needed; anything typed that is not on it is kept as typed.
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface Meta { states: string[]; districts: [string, number][] }
type Row = [name: string, district: number, rank: number];
type GeoRow = [name: string, district: number, rank: number, lat: number, lon: number];
interface Place { name: string; district: string; state: string; rank: number }
interface Shard { rows: Row[]; keys: string[]; skels: string[] }

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/**
 * The sound of a name, not its spelling: x / ksh / chh are one sound, ee is i, oo is
 * u, w is v, ph is f, z is j, the h after a letter and doubled letters go, and the
 * vowels after the first letter go (Reengus and Ringas both become "rngs").
 */
/** The spelling evened out, vowels kept: Reengus and Ringus, Laxmangarh and Lachhmangarh read the same. */
function soft(k: string): string {
  return k
    .replace(/ksh|x|chh/g, "c").replace(/ch/g, "c")
    .replace(/ph/g, "f").replace(/w/g, "v").replace(/z/g, "j").replace(/q/g, "k")
    .replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/([a-z])h/g, "$1")
    .replace(/([a-z])\1+/g, "$1");
}
function skel(k: string): string {
  const s = soft(k);
  return s[0] + s.slice(1).replace(/[aeiouy]/g, "");
}

/** Names changed, or said the old way: the old name finds the place it is now. */
const OLD: Record<string, string> = {
  bangalore: "Bengaluru", bombay: "Mumbai", calcutta: "Kolkata", madras: "Chennai",
  allahabad: "Prayagraj", poona: "Pune", baroda: "Vadodara", benares: "Varanasi", banaras: "Varanasi",
  kashi: "Varanasi", mysore: "Mysuru", mangalore: "Mangaluru", trivandrum: "Thiruvananthapuram",
  cochin: "Kochi", calicut: "Kozhikode", puducherry: "Pondicherry", simla: "Shimla", cawnpore: "Kanpur",
  faizabad: "Ayodhya", vizag: "Visakhapatnam", belgaum: "Belagavi", hubli: "Hubballi", gulbarga: "Kalaburagi",
  bellary: "Ballari", shimoga: "Shivamogga", tumkur: "Tumakuru", bijapur: "Vijayapura", amdavad: "Ahmadabad",
  ahmedabad: "Ahmadabad", narmadapuram: "Hoshangabad", gurgaon: "Gurugram", jubbulpore: "Jabalpur",
  baroach: "Bharuch", broach: "Bharuch", tanjore: "Thanjavur", trichy: "Tiruchirappalli",
  nasik: "Nashik", sholapur: "Solapur", jullundur: "Jalandhar",
  firozpur: "Firozepur", mohali: "S.A.S Nagar", noida: "Gautam Buddha Nagar", greaternoida: "Gautam Buddha Nagar",
};

const cache = new Map<string, Promise<unknown>>();
function get<T>(path: string): Promise<T> {
  if (!cache.has(path)) {
    const p = fetch(path).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    p.catch(() => cache.delete(path)); // a failed fetch is tried again next time
    cache.set(path, p);
  }
  return cache.get(path) as Promise<T>;
}
const meta = () => get<Meta>("/places/meta.json");
const shards = new Map<string, Promise<Shard>>();
/** One letter's places, with their spelling and sound worked out once. */
function shard(letter: string): Promise<Shard> {
  if (!shards.has(letter)) {
    const p = get<Row[]>(`/places/${letter}.json`).then((rows) => {
      const keys = rows.map((r) => key(r[0]));
      return { rows, keys, skels: keys.map(skel) };
    });
    p.catch(() => shards.delete(letter));
    shards.set(letter, p);
  }
  return shards.get(letter)!;
}

function place(m: Meta, name: string, d: number, rank: number): Place {
  const [district, s] = m.districts[d];
  return { name, district, state: m.states[s], rank };
}
/** What the box keeps: the town, its district when that is another name, the state. */
export const placeText = (p: Place) =>
  (key(p.name) === key(p.district) ? [p.name, p.state] : [p.name, p.district, p.state]).join(", ");
const sub = (p: Place) => (key(p.name) === key(p.district) ? p.state : `${p.district}, ${p.state}`);

async function search(q: string): Promise<Place[]> {
  const qk = key(q);
  if (qk.length < 2) return [];
  const qs = skel(qk);
  // an old name being typed: look for the new one too
  const now = qk.length >= 4 ? [...new Set(Object.entries(OLD).filter(([o]) => o.startsWith(qk)).map(([, n]) => n))] : [];
  const letters = new Set([qk[0], ...now.map((n) => key(n)[0])]);
  const [m, ...got] = await Promise.all([meta(), ...[...letters].map((l) => shard(l).catch(() => null))]);
  const nowKeys = new Set(now.map(key));
  const oldWhole = Object.prototype.hasOwnProperty.call(OLD, qk); // the whole old name typed
  const out: (Place & { score: number })[] = [];
  for (const sh of got) {
    if (!sh) continue;
    for (let i = 0; i < sh.rows.length; i++) {
      const [name, d, rank] = sh.rows[i];
      const nk = sh.keys[i], ns = sh.skels[i];
      let score = -1;
      if (nk === qk) score = 6;
      else if (nowKeys.has(nk)) score = oldWhole ? 6 : 4.5;
      else if (nk.startsWith(qk)) score = 4;
      else if (qk.length > nk.length && qk.startsWith(nk)) {
        // "sikar raj": the town, then its district or state
        const [district, s] = m.districts[d];
        const rest = qk.slice(nk.length);
        if (key(district).startsWith(rest) || key(m.states[s]).startsWith(rest)) score = 5;
      }
      // said the same way, spelt another way: after every spelling match
      if (score < 0 && qk.length >= 3) {
        if (ns === qs) score = 5;
        else if (ns.length >= 3 && qs.length - ns.length === 1 && qs.startsWith(ns)) score = 4; // "Jhunjhunun"
        else if (qs.length >= 3 && ns.startsWith(qs)) score = 2;
      }
      if (score < 0) continue;
      out.push({ ...place(m, name, d, rank), score });
    }
  }
  // how well it matches, how big the place is, and how close the spelling is once evened
  // out: a town said the shop's way comes before a village spelt exactly, and a name
  // that only sounds a little alike comes after the spelt ones
  const qsoft = soft(qk);
  const near = new Map<string, number>();
  const dist = (n: string) => {
    let d = near.get(n);
    if (d === undefined) { const ns = soft(key(n)); d = edits(ns.slice(0, Math.max(qsoft.length, ns.length >= qsoft.length ? qsoft.length : ns.length)), qsoft); near.set(n, d); }
    return d;
  };
  // the new name of an old one is not a spelling of it
  const weight = (p: Place & { score: number }) => p.score + p.rank * 1.2 - (nowKeys.has(key(p.name)) ? 0 : dist(p.name) * 1.2);
  out.sort((a, b) => weight(b) - weight(a) || a.name.length - b.name.length || a.name.localeCompare(b.name));
  const seen = new Set<string>();
  return out.filter((p) => { const k = placeText(p); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}

/** Letters to change to turn one spelling into the other. */
function edits(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

/** The town the phone is in: the biggest place close by (the town, not one of its streets), then the nearest. */
async function nearest(lat: number, lon: number): Promise<Place | null> {
  const m = await meta();
  const cells = new Set<string>();
  for (const dl of [-1, 0, 1]) for (const dn of [-1, 0, 1]) {
    cells.add(`${Math.floor((lat + dl) / 2) * 2}_${Math.floor((lon + dn) / 2) * 2}`);
  }
  const rows = (await Promise.all([...cells].map((c) => get<GeoRow[]>(`/places/geo/${c}.json`).catch(() => [] as GeoRow[])))).flat();
  const km = (r: GeoRow) => {
    const dy = (r[3] / 1000 - lat) * 111, dx = (r[4] / 1000 - lon) * 111 * Math.cos((lat * Math.PI) / 180);
    return Math.hypot(dx, dy);
  };
  const pickIn = (maxKm: number, minRank: number) => {
    let best: GeoRow | null = null;
    for (const r of rows) {
      const d = km(r);
      if (d > maxKm || r[2] < minRank) continue;
      if (!best || r[2] > best[2] || (r[2] === best[2] && d < km(best))) best = r;
    }
    return best;
  };
  const best = pickIn(12, 1) ?? pickIn(25, 2) ?? pickIn(40, 1);
  if (!best) return null;
  return place(m, best[0], best[1], best[2]);
}

const ASKED = "fabriq.cityAsk";
const asked = () => { try { return sessionStorage.getItem(ASKED) === "1"; } catch { return false; } };
const setAsked = () => { try { sessionStorage.setItem(ASKED, "1"); } catch { /* ignore */ } };

const Pin = ({ size = 16 }: { size?: number }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
);

export function CityInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [list, setList] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const [offer, setOffer] = useState(false);
  const lastQ = useRef("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = value;
    lastQ.current = q;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a short query clears the list at once
    if (key(q).length < 2) { setList([]); return; }
    const t = window.setTimeout(() => {
      void search(q).then((r) => { if (lastQ.current === q) { setList(r); setHi(0); } }).catch(() => setList([]));
    }, 90);
    return () => window.clearTimeout(t);
  }, [value]);

  // a tap anywhere else closes the list
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", off);
    return () => document.removeEventListener("pointerdown", off);
  }, [open]);

  const shown = open && list.length > 0 && !list.some((p) => placeText(p) === value);
  /** The box at the top of the screen, so the list under it is clear of the keyboard. */
  const bringUp = () => window.setTimeout(() => input.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 260);
  // the list opening under the box: lift the box up again so the list shows above the keyboard
  useEffect(() => { if (shown) bringUp(); }, [shown]);

  const pick = (p: Place) => { onChange(placeText(p)); setOpen(false); setList([]); setNote(""); setOffer(false); };
  /** "I'll type it": the sheet goes, the keyboard comes back to the box. */
  const typeIt = () => { setOffer(false); setAsked(); window.setTimeout(() => input.current?.focus(), 30); };


  const locate = () => {
    setAsked();
    if (!("geolocation" in navigator)) { setOffer(false); setNote("Is phone mein location nahi hai. Shehar ka naam likhiye."); return; }
    setLocating(true); setNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void nearest(pos.coords.latitude, pos.coords.longitude)
          .then((p) => { if (p) pick(p); else setNote("Aas-paas koi shehar nahi mila. Naam likhiye."); })
          .catch(() => setNote("Internet nahi mila. Shehar ka naam likhiye."))
          .finally(() => { setLocating(false); setOffer(false); });
      },
      (err) => {
        setLocating(false); setOffer(false);
        setNote(err.code === err.PERMISSION_DENIED
          ? "Location band hai. Phone ki settings mein on karein, ya shehar ka naam likhiye."
          : "Location nahi mili. Shehar ka naam likhiye.");
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 },
    );
  };

  /** On an empty box, once a visit: offer the location (not when the phone has said no to it). */
  const maybeOffer = async () => {
    if (value.trim() || asked() || !("geolocation" in navigator)) return;
    try {
      const st = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
      if (st?.state === "denied") return;
    } catch { /* no permissions API: offer anyway */ }
    input.current?.blur(); // the keyboard goes down for the sheet
    setOffer(true);
  };

  return (
    <div ref={box} className="relative">
      <label className="lg-field relative block">
        <input ref={input} value={value} placeholder=" " autoComplete="off" autoCapitalize="words" maxLength={80} enterKeyHint="go" required
          role="combobox" aria-expanded={shown} aria-controls="city-list" aria-autocomplete="list"
          onFocus={() => { setOpen(true); bringUp(); void meta().catch(() => {}); if (!offer) void maybeOffer(); }}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setNote(""); setOffer(false); }}
          onKeyDown={(e) => {
            if (!shown) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % list.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi - 1 + list.length) % list.length); }
            else if (e.key === "Enter") { e.preventDefault(); pick(list[hi]); }
            else if (e.key === "Escape") setOpen(false);
          }} />
        <span>{label}</span>
      </label>

      {offer && !value.trim() && typeof document !== "undefined" && createPortal(
        <LocationSheet busy={locating} onYes={locate} onNo={typeIt} />, document.body)}

      {shown && (
        <ul id="city-list" role="listbox" className="city-list">
          {list.map((p, i) => (
            <li key={placeText(p)} role="option" aria-selected={i === hi}>
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => pick(p)} className={i === hi ? "on" : ""}>
                <Pin />
                <span className="min-w-0">
                  <b>{p.name}</b>
                  <small>{sub(p)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!shown && (
        <button type="button" onClick={locate} disabled={locating} className="city-here">
          <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
          {locating ? "Location dhoondh rahe hain…" : "Meri location se bhariye"}
        </button>
      )}
      {note && <p role="status" className="mt-1 text-[13px] font-semibold" style={{ color: "var(--ink-3)" }}>{note}</p>}
    </div>
  );
}

/**
 * Asking for the location the way good apps do (founder 2026-12-23): a sheet of its own
 * over a dimmed screen, what it is for in plain words, that the location is not kept,
 * one clear button and a way out. The phone's own permission question comes after.
 */
function LocationSheet({ busy, onYes, onNo }: { busy: boolean; onYes: () => void; onNo: () => void }) {
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    yes.current?.focus({ preventScroll: true });
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onNo(); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [busy, onNo]);
  return (
    <div className="loc-wrap" role="presentation" onPointerDown={(e) => { if (e.target === e.currentTarget && !busy) onNo(); }}>
      <div className="loc-sheet" role="dialog" aria-modal="true" aria-labelledby="loc-title" aria-describedby="loc-text">
        <div className="loc-grab" aria-hidden />
        <div className="loc-art" aria-hidden>
          <span className="loc-ring" /><span className="loc-ring loc-ring-2" />
          <span className="loc-dot">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a7.5 7.5 0 0 0-7.5 7.5c0 5.6 6.4 11.5 6.7 11.8a1.2 1.2 0 0 0 1.6 0c.3-.3 6.7-6.2 6.7-11.8A7.5 7.5 0 0 0 12 2Zm0 10.3a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6Z" /></svg>
          </span>
        </div>
        <h2 id="loc-title" className="loc-title">Apna shehar location se bhariye</h2>
        <p id="loc-text" className="loc-text">Ek tap mein FabriQ aapka shehar, zila aur rajya khud bhar dega.</p>
        <ul className="loc-points">
          <li>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            Likhne ki zaroorat nahi, galti ka dar nahi
          </li>
          <li>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="9.5" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            Sirf shehar ke liye. Aapki location save nahi hoti
          </li>
        </ul>
        <button ref={yes} type="button" className="lg-btn loc-yes" onClick={onYes} disabled={busy}>
          {busy
            ? <><span aria-hidden className="lg-spin inline-block h-[18px] w-[18px] rounded-full border-2 border-white/35 border-t-white" /> Shehar dhoondh rahe hain</>
            : <><svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg> Location on karein</>}
        </button>
        <button type="button" className="loc-no" onClick={onNo} disabled={busy}>Nahi, main khud likhunga</button>
      </div>
    </div>
  );
}
