/**
 * How a shop makes a window series (founder 2026-12-23). Every series is made in two or three
 * ways: 50% or 66% opening, an interlock clip or a slim interlock… The add flow asks every one of
 * them on every window (founder 2026-12-26: "har baar aaye sawal"; before that an answer could be
 * fixed and its question skipped). What the shop answered last is only the answer already marked
 * when its question comes. Settings has none of these questions since 2026-12-27.
 */
import type { StudioSystem } from "./model";
import { evaluate } from "./evaluate";

const KEY = "fabriq.ways.v1";
/** `fix`: was set in Settings, when Settings had these questions; now only the last answer counts. */
export interface WayMemo { fix: boolean; pick: string }
type AllWays = Record<string, Record<string, WayMemo>>;
const readAll = (): AllWays => {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown; return v && typeof v === "object" ? (v as AllWays) : {}; } catch { return {}; }
};
const writeAll = (v: AllWays) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage blocked: asked again */ } };
/** The ways of the two Normal 18 shutter pipes are one question, kept under this name. */
export const NORMAL = "bombay";
export function wayOf(base: string, id: string): WayMemo | undefined { return readAll()[base]?.[id]; }
/** The answer marked when the question comes: the last one given. */
export const usualWay = (base: string, id: string): string | undefined => wayOf(base, id)?.pick;
/** An answer given while adding a window: marked next time. It also replaces one once set in Settings,
 *  which nothing could change any more. */
export function rememberWay(base: string, id: string, pick: string): void { setWay(base, id, { fix: false, pick }); }
export function setWay(base: string, id: string, memo: WayMemo): void { const all = readAll(); writeAll({ ...all, [base]: { ...all[base], [id]: memo } }); }
export function clearWays(base: string): void { const all = readAll(); delete all[base]; writeAll(all); }

/** A fixed meeting side on this window. With one glass shutter there is no "small + big" pair: its small slim. */
export function meetFor(list: MeetChoice[], key: string | undefined): MeetChoice | undefined {
  if (!key) return undefined;
  return list.find((c) => c.key === key) ?? (key === "mixed" ? list.find((c) => c.key.startsWith("both-")) : undefined);
}

/** A system's own choices with the shop's usual answers put in: its switches and each shutter's pick. */
export function fixedChoices(s: StudioSystem, base: string, tracks: string, mix: string, sw: Record<string, string>, per: string): { sw: Record<string, string>; per: string } {
  let out = { ...sw }, each = per;
  for (const x of otherSwitches(s)) {
    const v = usualWay(base, `opt:${x.id}`);
    if (v && x.options.some((o) => o.value === v)) out[x.id] = v;
  }
  const c = meetFor(meetChoices(s, tracks, mix, out), usualWay(base, "meet"));
  if (c) { out = { ...out, ...c.sw }; each = JSON.stringify(c.per); }
  return { sw: out, per: each };
}

/* —— a Studio system's own questions: the meeting side, then any other choice ——
 * Slim interlock (both the same, or one small and one big) or the shutter
 * itself with an interlock clip — a slim never takes a clip. Only choices
 * the system can actually cut are offered. */
export interface MeetChoice { key: string; title: string; sw: Record<string, string>; per: Record<string, string>[]; pics: string[] }
export const PICK_MEET = "pick_shutterMeet";
export function meetChoices(s: StudioSystem, tracks: string, mix: string, sw: Record<string, string>): MeetChoice[] {
  const meet = s.switches.find((x) => x.id === "meet");
  const pick = s.switches.find((x) => x.id === PICK_MEET);
  if (!meet && (!pick || pick.options.length < 2)) return [];
  // "Gulf 25 Slim Interlock — big (reinforcement)" → "big"
  const short = (id: string) => {
    const n = s.profiles.find((p) => p.id === id)?.name ?? id;
    return (n.split(" — ")[1] ?? n.replace(/^\d+ mm /, "")).replace(/\s*\(.*?\)/g, "");
  };
  const out: MeetChoice[] = [];
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const slim: Record<string, string> = meet ? { meet: "slim" } : {};
  // only glass shutters carry a slim interlock: with one glass shutter it is just "small", "big"…
  const glass = [...mix].filter((k) => k !== "J").length;
  if (meet) out.push({ key: "clip", title: glass >= 2 ? "Interlock clip" : "Shutter section", sw: { meet: "clip" }, per: [], pics: [] });
  if (pick) {
    // a big slim goes with a small one, never two big (founder 2026-11-16)
    for (const op of pick.options) if (!(glass >= 2 && /^big/i.test(short(op.value)))) out.push({ key: `both-${op.value}`, title: glass >= 2 ? `${cap(short(op.value))} slim on both shutters` : `${cap(short(op.value))} slim`, sw: { ...slim, [PICK_MEET]: op.value }, per: [], pics: [] });
    if (pick.options.length >= 2 && glass >= 2) {
      const [a, b] = pick.options;
      out.push({ key: "mixed", title: `${cap(short(a.value))} slim + ${short(b.value)} slim`, sw: { ...slim, [PICK_MEET]: a.value }, per: [{ [PICK_MEET]: a.value }, { [PICK_MEET]: b.value }], pics: [] });
    }
  } else if (meet) out.push({ key: "slim", title: "Slim interlock", sw: slim, per: [], pics: [] });
  // keep what can be cut; the picture is the real meeting section(s)
  return out.filter((c) => {
    const r = evaluate(s, { id: "Q", W: 1524000, H: 1219200, qty: 1, tracks: parseInt(tracks, 10) || 2, mix, switches: { ...sw, ...c.sw }, perShutter: c.per.length ? c.per : undefined }, { allowUnknown: true });
    if (r.missing.length) return false;
    // a mesh shutter has no interlock (its own mesh section all round): its pieces are not the meeting picture
    // (Domal 27 keeps its own names: "Shutter Right" on the meeting side, "Interlock 1" for the patti)
    c.pics = [...new Set(r.pieces.filter((p) => /Interlock Side|Meeting Side|Interlock Clip|Shutter Right|Interlock \d/.test(p.role) && !p.role.includes("(Mesh)")).map((p) => p.sectionId))].slice(0, 2);
    return true;
  });
}
/** The other choices a system asks (its track, its shutter…), not the meeting side. */
export const glassOf = (mix: string) => [...mix].filter((k) => k !== "J").length;
/** the system has its own share-the-width cut on this track count (else every shutter is half the window) */
export const canShare = (s: StudioSystem, tracks?: string | number) => !!s.sizes.find((x) => x.id === "shutterW")?.cases
  .some((k) => k.when?.mode === "equal" && (tracks === undefined || k.when.tracks === undefined || [k.when.tracks].flat().includes(String(tracks))));
export function otherSwitches(s: StudioSystem) {
  // not asked here: the meeting side, shutter width (its own step) and the frame joint (on the cutting sheet)
  return s.switches.filter((x) => x.id !== "meet" && x.id !== "mode" && x.id !== "joint" && x.id !== "sash" && !x.id.startsWith("pick_") && x.options.length > 1);
}
export const parseSw = (j: string): Record<string, string> => { try { return JSON.parse(j); } catch { return {}; } };
