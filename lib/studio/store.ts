/**
 * The shop's own Studio library — its sections and systems. Saved on this
 * device only (no account yet): what one fabricator builds stays in his
 * phone and is never mixed with another shop's. Export / import moves it
 * to another phone; cloud sync comes with login.
 */
import { registerCustomSections, type Section } from "../engine/sections";
import type { ProfileDef, StudioSystem } from "./model";
import { BUILT_IN_PROFILES, LIBRARY_PROFILES, MODE_SWITCH, TEMPLATES, withJoint } from "./templates";
import { registerStudioSystems, registerShopProfiles, studioReady, studioSystems } from "./runtime";

const KEY = "fabriq_studio_v1";

export interface StudioLibrary {
  systems: StudioSystem[];
  /** sections this shop added or copied and edited */
  profiles: ProfileDef[];
}

const EMPTY: StudioLibrary = { systems: [], profiles: [] };

function valid(x: unknown): x is StudioLibrary {
  const l = x as StudioLibrary;
  return !!l && Array.isArray(l.systems) && Array.isArray(l.profiles);
}

export function loadLibrary(): StudioLibrary {
  try {
    const raw = localStorage.getItem(KEY);
    const lib = raw ? JSON.parse(raw) : EMPTY;
    const out = valid(lib) ? { ...lib, systems: lib.systems.map(migrate) } : EMPTY;
    registerProfiles(out.profiles);
    registerStudioSystems(out.systems);
    registerShopProfiles(out.profiles);
    return out;
  } catch {
    return EMPTY;
  }
}

/** Systems saved before pieces had a place in the drawing get one from their template. */
const DROPPED = ["el29_slim_light"];

function migrate(sys: StudioSystem): StudioSystem {
  const tpl = TEMPLATES.find((t) => t.id === sys.basedOn?.id);
  // names carry no company any more (founder, 2026-11-13): "Euro 25 mm — Ample" → "Euro 25 mm"
  if (tpl && sys.name.includes(" — ") && sys.name.split(" — ")[0] === tpl.name.split(" (")[0]) sys = { ...sys, name: tpl.name };
  // shop words (founder, 2026-11-15): "Handle Side" → Shutter Left / Right, "Meeting Side" → Interlock Side
  // and the clip in the bottom track is the Track Clip (founder): it belongs to the track, not the shutter
  if (sys.parts.some((p) => /Handle Side|Meeting Side|Roller Clip|Track Rail/.test(p.role)) || sys.sizes.some((x) => x.label === "Roller clip")) {
    sys = {
      ...sys,
      parts: sys.parts.map((p) => ({ ...p, role: p.id === "trackClip" ? "Track Clip" : p.role.replace("Handle Side", "Shutter {lr}").replace(/(Shutter )?Meeting Side/, "Interlock Side") })),
      sizes: sys.sizes.map((x) => (x.label === "Roller clip" ? { ...x, label: "Track clip" } : x)),
    };
  }
  // shutter width: half each unless the shop chose it in the system (founder 2026-11-16)
  const mode = sys.switches.find((x) => x.id === "mode");
  if (mode && (mode.label !== MODE_SWITCH.label || (!sys.splitSet && mode.default !== MODE_SWITCH.default))) {
    sys = { ...sys, switches: sys.switches.map((x) => (x.id === "mode" ? { ...MODE_SWITCH, default: sys.splitSet ? x.default : MODE_SWITCH.default } : x)) };
  }
  // sections no longer offered as a choice (founder 2026-11-16: no light slim 2915 on the 29 mm shutter)
  if (sys.switches.some((sw) => sw.id.startsWith("pick_") && sw.options.some((o) => DROPPED.includes(o.value)))) {
    sys = {
      ...sys,
      switches: sys.switches.map((sw) => {
        if (!sw.id.startsWith("pick_")) return sw;
        const options = sw.options.filter((o) => !DROPPED.includes(o.value));
        return { ...sw, options, default: DROPPED.includes(sw.default) ? options[0]?.value ?? sw.default : sw.default };
      }),
      parts: sys.parts.map((pt) => ({ ...pt, profile: pt.profile.filter((k) => !DROPPED.includes(k.id) || !k.when) })),
    };
  }
  // Normal 18 frames can be cut 45° (founder 2026-11-17): older copies take the choice and its length
  sys = withJoint(sys);
  // Gulf 30 got its slim interlocks (founder 2026-11-16): a copy saved before takes the system's
  // pieces, choices and sizes (keeping its own picks), unless the shop taught it its own cuts
  if (sys.basedOn?.id === "gulf-s30" && tpl && !sys.taughtAt && !sys.switches.some((x) => x.id === "meet")) {
    const mine = Object.fromEntries(sys.switches.map((x) => [x.id, x.default]));
    sys = {
      ...sys, parts: tpl.parts, sizes: tpl.sizes,
      switches: tpl.switches.map((x) => (mine[x.id] && x.options.some((o) => o.value === mine[x.id]) ? { ...x, default: mine[x.id] } : x)),
      profiles: [...sys.profiles, ...tpl.profiles.filter((p) => !sys.profiles.some((q) => q.id === p.id))],
    };
  }
  // Euro 27 (48.0) and Domal 35 (48) run on one track only (founder 2026-11-16): not asked any more
  if ((sys.basedOn?.id === "euro-27" || sys.basedOn?.id === "domal-35") && sys.switches.some((x) => x.id === "track" && x.options.length > 1)) {
    sys = { ...sys, switches: sys.switches.map((x) => (x.id === "track" ? { ...x, default: "48", options: x.options.filter((o) => o.value === "48") } : x)) };
  }
  if (sys.parts.every((p) => p.place)) return sys;
  return {
    ...sys,
    parts: sys.parts.map((p) => (p.place ? p : { ...p, place: tpl?.parts.find((x) => x.id === p.id)?.place ?? "other" })),
  };
}

/** A finished system as kept: never a copy inside a copy. */
const bare = (s: StudioSystem): StudioSystem => { const { lastReady: _drop, ...rest } = s; void _drop; return rest as StudioSystem; };

export function saveLibrary(lib: StudioLibrary): void {
  registerProfiles(lib.profiles);
  // a system saved while not finished keeps its last finished version, which jobs go on using
  const before = new Map(studioSystems().map((s) => [s.id, s]));
  lib = {
    ...lib,
    systems: lib.systems.map((s) => {
      if (studioReady(s)) return s.lastReady ? bare(s) : s;
      const prev = before.get(s.id);
      const keep = s.lastReady ?? (prev ? (studioReady(prev) ? bare(prev) : prev.lastReady) : undefined);
      return keep ? { ...s, lastReady: keep } : s;
    }),
  };
  registerStudioSystems(lib.systems);
  registerShopProfiles(lib.profiles);
  try { localStorage.setItem(KEY, JSON.stringify(lib)); } catch { /* storage full — kept for this session */ }
}

/** All sections the picker offers: the shop's own first, then built-ins. */
export function allProfiles(lib: StudioLibrary): ProfileDef[] {
  const mine = new Set(lib.profiles.map((p) => p.id));
  return [...lib.profiles, ...LIBRARY_PROFILES.filter((p) => !mine.has(p.id))];
}

export function findProfile(lib: StudioLibrary, id: string): ProfileDef | undefined {
  return lib.profiles.find((p) => p.id === id) ?? BUILT_IN_PROFILES.find((p) => p.id === id);
}

/** Make the shop's sections known to bar packing: the pipe length the shop
 *  buys for each section (the rest is bought as a piece cut to length). */
export function registerProfiles(list: ProfileDef[]): void {
  registerCustomSections([...list, ...BUILT_IN_PROFILES].map((p): Section => ({
    id: p.id, name: p.name, label: p.name, size: p.size ?? "",
    tier: "NEEDS_VERIFICATION", barLengthFt: p.stockFt?.[0] ?? 16,
  })));
}

export const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A shop copy of a template — the template itself never changes. */
export function copyTemplate(templateId: string, name?: string): StudioSystem {
  const t = TEMPLATES.find((x) => x.id === templateId);
  if (!t) throw new Error(`No template ${templateId}`);
  const c: StudioSystem = structuredClone(t);
  c.id = newId("sys");
  c.name = name ?? t.name;
  c.basedOn = { id: t.id, version: t.version };
  c.version = 1;
  c.jobs = [];
  if (c.status === "verified") c.status = "checked"; // the shop has not checked it on its own jobs yet
  return c;
}

export function exportLibrary(lib: StudioLibrary): string {
  return JSON.stringify({ fabriqStudio: 1, ...lib }, null, 1);
}

/** Merge an exported file into this library; same ids are replaced. */
export function importLibrary(lib: StudioLibrary, text: string): StudioLibrary {
  const data = JSON.parse(text);
  if (!valid(data)) throw new Error("This is not a FabriQ systems file");
  const byId = <T extends { id: string }>(a: T[], b: T[]) => [...a.filter((x) => !b.some((y) => y.id === x.id)), ...b];
  return { systems: byId(lib.systems, data.systems), profiles: byId(lib.profiles, data.profiles) };
}
