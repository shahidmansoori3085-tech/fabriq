/**
 * The shop's Studio systems, known to the job flow and the estimator.
 * A job item keeps a frozen copy of its system (meta.studio), so editing a
 * system later never silently changes a job already made.
 */
import type { ProfileDef, StudioSystem } from "./model";
import type { JobItem } from "../engine/types";
import { evaluate, type StudioJob } from "./evaluate";
import { TEMPLATES, WINDOW_SYSTEMS, withJoint, withDomalSlim, withDomal35Slim, withShare, withoutDoubleGlass } from "./templates";

let systems: StudioSystem[] = [];
let shopProfiles: ProfileDef[] = [];

/** The shop's own sections (with their traced drawings), for pictures outside the Studio. */
export function registerShopProfiles(list: ProfileDef[]): void { shopProfiles = list; }
export function shopProfile(id: string): ProfileDef | undefined { return shopProfiles.find((p) => p.id === id); }

/** a shop's own Domal 27 / 35 made before its slim interlock choice gets that choice too, every
 *  copy the 66% opening of its series; and no shop system offers double glass any more */
const withSlim = (s: StudioSystem) => (s.basedOn?.id === "domal-27" ? withDomalSlim(s) : s.basedOn?.id === "domal-35" ? withDomal35Slim(s) : s);
const upgrade = (s: StudioSystem) => withNewLayouts(withoutDoubleGlass(withShare(withSlim(s))));

/** does a case's condition name one of these track counts? */
const forTracks = (when: Record<string, string | string[]> | undefined, tracks: Set<string>) => {
  const t = when?.tracks;
  return t !== undefined && (Array.isArray(t) ? t.some((x) => tracks.has(x)) : tracks.has(t));
};

/**
 * A shop's copy made before FabriQ added more track counts to its built-in (founder 2026-12-04:
 * "35 mm me 3 track ka option nhi dikh raha") gets them too: the new layouts, and from the
 * built-in only what is written for those new track counts (their sections, cases and parts).
 * Everything the shop changed for the tracks it already had stays exactly as it is.
 */
function withNewLayouts(s: StudioSystem): StudioSystem {
  const tpl = s.basedOn ? TEMPLATES.find((t) => t.id === s.basedOn!.id) : undefined;
  if (!tpl) return s;
  const have = new Set(s.layouts.map((l) => l.tracks));
  const add = tpl.layouts.filter((l) => !have.has(l.tracks));
  if (!add.length) return s;
  const fresh = new Set(add.map((l) => String(l.tracks)));
  const partIds = new Set(s.parts.map((p) => p.id));
  const sizeIds = new Set(s.sizes.map((x) => x.id));
  return {
    ...s,
    layouts: [...s.layouts, ...add].sort((a, b) => a.tracks - b.tracks),
    profiles: [...s.profiles, ...tpl.profiles.filter((p) => !s.profiles.some((q) => q.id === p.id))],
    switches: [...s.switches, ...tpl.switches.filter((w) => !s.switches.some((x) => x.id === w.id))],
    parts: [
      ...s.parts.map((p) => {
        const t = tpl.parts.find((x) => x.id === p.id);
        const extra = t ? t.profile.filter((c) => forTracks(c.when, fresh)) : [];
        return extra.length ? { ...p, profile: [...extra, ...p.profile] } : p;
      }),
      ...tpl.parts.filter((p) => !partIds.has(p.id) && forTracks(p.when, fresh)),
    ],
    sizes: [
      ...s.sizes.map((x) => {
        const t = tpl.sizes.find((y) => y.id === x.id);
        const extra = t ? t.cases.filter((c) => forTracks(c.when, fresh)) : [];
        return extra.length ? { ...x, cases: [...extra, ...x.cases] } : x;
      }),
      ...tpl.sizes.filter((x) => !sizeIds.has(x.id)),
    ],
  };
}
export function registerStudioSystems(list: StudioSystem[]): void { systems = list.map(upgrade); }
export function studioSystems(): StudioSystem[] { return systems; }
/** The shop's system, else a built-in one by its id (Window offers built-ins directly). */
export function studioSystem(id: string): StudioSystem | undefined { return systems.find((s) => s.id === id) ?? TEMPLATES.find((t) => t.id === id); }

/**
 * The system Window uses for a built-in: the shop's own changed copy if it made one (newest),
 * else the built-in. A copy whose newest change is not finished (a draft) is used as it was
 * when last finished — or, if it never was, the built-in is used: a half-done change never
 * reaches a job.
 */
export function systemForWindow(templateId: string): StudioSystem | undefined {
  const own = systems.filter((s) => s.basedOn?.id === templateId);
  const mine = own[own.length - 1];
  const tpl = TEMPLATES.find((t) => t.id === templateId);
  if (!mine) return tpl;
  if (studioReady(mine)) return mine;
  return mine.lastReady ? upgrade(mine.lastReady) : tpl;
}

/** The shop's newest copy of a built-in when its latest change is still a draft (not finished). */
export function draftOf(templateId: string): StudioSystem | undefined {
  const own = systems.filter((s) => s.basedOn?.id === templateId);
  const mine = own[own.length - 1];
  return mine && !studioReady(mine) ? mine : undefined;
}

export { WINDOW_SYSTEMS };

/** Every sliding series the app offers takes the fixed glass on top (founder 2026-12-31): the
 *  founder-checked SP band stands on the window's own frame top, so its cuts are the same whatever
 *  slides below it. */
const FIX_TOP = new Set(WINDOW_SYSTEMS.filter((w) => w.kind !== "casement").map((w) => w.id));
export function takesFixTop(sys: StudioSystem | undefined): boolean {
  if (!sys || sys.family === "casement") return false;
  // the shop's own series (no built-in behind it) takes it the same way
  return FIX_TOP.has(sys.basedOn?.id ?? sys.id) || !TEMPLATES.some((t) => t.id === sys.id);
}

/** The system an item was built with: its frozen copy, else the live one. */
export function systemOfItem(item: JobItem): StudioSystem | undefined {
  // a frozen copy keeps its cuts; it only learns the 45° frame choice (which changes nothing at 90°)
  try { if (item.meta.studio) return withJoint(JSON.parse(item.meta.studio) as StudioSystem); } catch { /* fall back */ }
  const live = item.meta.studioId ? studioSystem(item.meta.studioId) : undefined;
  return live && withJoint(live);
}

const readyCache = new WeakMap<StudioSystem, boolean>();
/** Every section chosen and every cut known for the system's first layout. */
export function studioReady(s: StudioSystem): boolean {
  const c = readyCache.get(s);
  if (c !== undefined) return c;
  const v = studioReadyNow(s);
  readyCache.set(s, v);
  return v;
}
function studioReadyNow(s: StudioSystem): boolean {
  const l = s.layouts[0];
  return evaluate(s, { id: "R", W: 1524000, H: 1219200, qty: 1, tracks: l?.tracks ?? 2, mix: l?.mixes[0] ?? "GG" }, { allowUnknown: true }).missing.length === 0;
}

export function studioJobOf(item: JobItem): StudioJob {
  let extraSwitches: Record<string, string> = {};
  if (item.meta.studioSwitches) {
    try { extraSwitches = JSON.parse(item.meta.studioSwitches); } catch { /* ignore */ }
  }
  for (const [k, v] of Object.entries(item.meta)) {
    if (k.startsWith("switch_") && typeof v === "string") {
      extraSwitches[k.replace(/^switch_/, "")] = v;
    }
  }
  return {
    id: item.id, W: item.width, H: item.height, qty: item.qty,
    tracks: parseInt(item.meta.tracks ?? "", 10) || item.shutters.length || 2,
    mix: item.shutters.map((s) => (s.kind === "jali" ? "J" : s.kind === "sheet" ? "S" : "G")).join(""),
    switches: {
      ...(item.meta.shutterSplit && { mode: item.meta.shutterSplit === "equal" ? "equal" : "half" }),
      ...(item.meta.joint && { joint: item.meta.joint === "45" ? "45" : "90" }),
      ...(item.meta.sash && { sash: item.meta.sash === "45" ? "45" : "90" }),
      ...extraSwitches,
    },
    // each shutter's own pick (slim interlock small on one, big on the next)
    perShutter: (() => { try { return item.meta.studioPerShutter ? JSON.parse(item.meta.studioPerShutter) as Record<string, string>[] : undefined; } catch { return undefined; } })(),
  };
}
