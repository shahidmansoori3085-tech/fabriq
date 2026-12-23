"use client";
/**
 * The city box on the login (founder 2026-12-23): as the shop types, the places of
 * that name come up with their district and state ("Sikar · Rajasthan", "Sikarpura ·
 * Jodhpur, Rajasthan"), the way a map shows them, and "Use my location" fills it from
 * the phone's location. The list is India Post's (scripts/places.py), served in small
 * files fetched only when needed; anything typed that is not on it is kept as typed.
 */
import { useEffect, useRef, useState } from "react";

interface Meta { states: string[]; districts: [string, number][] }
type Row = [name: string, district: number, rank: number];
type GeoRow = [name: string, district: number, rank: number, lat: number, lon: number];
interface Place { name: string; district: string; state: string; rank: number }

const key = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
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
  const [m, rows] = await Promise.all([meta(), get<Row[]>(`/places/${qk[0]}.json`)]);
  const out: (Place & { score: number })[] = [];
  for (const [name, d, rank] of rows) {
    const nk = key(name);
    let score = -1;
    if (nk === qk) score = 3;
    else if (nk.startsWith(qk)) score = 1;
    else if (qk.length > nk.length && qk.startsWith(nk)) {
      // "sikar raj": the town, then its district or state
      const [district, s] = m.districts[d];
      const rest = qk.slice(nk.length);
      if (key(district).startsWith(rest) || key(m.states[s]).startsWith(rest)) score = 2;
    }
    if (score < 0) continue;
    out.push({ ...place(m, name, d, rank), score });
  }
  out.sort((a, b) => b.score - a.score || b.rank - a.rank || a.name.length - b.name.length || a.name.localeCompare(b.name));
  const seen = new Set<string>();
  return out.filter((p) => { const k = placeText(p); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}

/** The town the phone is in: the nearest place with a post office, a village only when no town is close. */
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
  // the town itself, not one of its streets: the biggest place close by, then the nearest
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

export function CityInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const [list, setList] = useState<Place[]>([]);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState("");
  const asked = useRef("");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const q = value;
    asked.current = q;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a short query clears the list at once
    if (key(q).length < 2) { setList([]); return; }
    const t = window.setTimeout(() => {
      void search(q).then((r) => { if (asked.current === q) { setList(r); setHi(0); } }).catch(() => setList([]));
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

  const pick = (p: Place) => { onChange(placeText(p)); setOpen(false); setList([]); setNote(""); };
  const shown = open && list.length > 0 && !list.some((p) => placeText(p) === value);

  const locate = () => {
    if (!("geolocation" in navigator)) { setNote("Is phone mein location nahi hai. Shehar ka naam likhiye."); return; }
    setLocating(true); setNote("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void nearest(pos.coords.latitude, pos.coords.longitude)
          .then((p) => { if (p) pick(p); else setNote("Aas-paas koi shehar nahi mila. Naam likhiye."); })
          .catch(() => setNote("Internet nahi mila. Shehar ka naam likhiye."))
          .finally(() => setLocating(false));
      },
      (err) => {
        setLocating(false);
        setNote(err.code === err.PERMISSION_DENIED ? "Location ki permission nahi mili. Shehar ka naam likhiye." : "Location nahi mili. Shehar ka naam likhiye.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 10 * 60 * 1000 },
    );
  };

  return (
    <div ref={box} className="relative">
      <label className="lg-field relative block">
        <input value={value} placeholder=" " autoComplete="off" autoCapitalize="words" maxLength={80} enterKeyHint="go" required
          role="combobox" aria-expanded={shown} aria-controls="city-list" aria-autocomplete="list"
          onFocus={() => { setOpen(true); void meta().catch(() => {}); }}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setNote(""); }}
          onKeyDown={(e) => {
            if (!shown) return;
            if (e.key === "ArrowDown") { e.preventDefault(); setHi((hi + 1) % list.length); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHi((hi - 1 + list.length) % list.length); }
            else if (e.key === "Enter") { e.preventDefault(); pick(list[hi]); }
            else if (e.key === "Escape") setOpen(false);
          }} />
        <span>{label}</span>
      </label>

      {shown && (
        <ul id="city-list" role="listbox" className="city-list">
          {list.map((p, i) => (
            <li key={placeText(p)} role="option" aria-selected={i === hi}>
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => pick(p)} className={i === hi ? "on" : ""}>
                <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
                <span className="min-w-0">
                  <b>{p.name}</b>
                  <small>{sub(p)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <button type="button" onClick={locate} disabled={locating} className="city-here">
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="3.5" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /><circle cx="12" cy="12" r="8" /></svg>
        {locating ? "Location dhoondh rahe hain…" : "Meri location se bhariye"}
      </button>
      {note && <p role="status" className="mt-1 text-[13px] font-semibold" style={{ color: "var(--ink-3)" }}>{note}</p>}
    </div>
  );
}
