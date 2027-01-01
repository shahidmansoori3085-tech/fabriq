/**
 * Runs a StudioSystem for one window: sizes → cut pieces, infill panels and
 * hardware, plus a trace of where every size came from.
 * Pure and deterministic — same input, same output, no AI.
 */
import type { Um } from "../engine/units";
import { toFeet } from "../engine/units";
import type { CutPiece, ShutterKind } from "../engine/types";
import type { Cond, SizeCase, StudioSystem, EvidenceStatus } from "./model";

export interface StudioJob {
  id: string;            // "W1"
  W: Um;
  H: Um;
  qty: number;
  tracks: number;
  /** one letter per shutter, left to right: G glass, J mesh, S sheet */
  mix: string;
  switches?: Record<string, string>;
  /** choices made on one shutter only, left to right (e.g. which slim interlock) */
  perShutter?: Record<string, string>[];
  /** label text for the cut list ("6'0×4'0"); optional */
  sizeLabel?: string;
}

export interface SizeTrace {
  id: string;
  label: string;
  value: Um | null;
  /** human formula actually used: "W ÷ 2", "H − 41.3 mm" */
  formula: string;
  status: EvidenceStatus;
  source: string;
}

export interface StudioResult {
  pieces: CutPiece[];
  panels: { kind: ShutterKind; w: Um; h: Um; count: number }[];
  /** quantities before any rounding (running items in feet, before wastage) */
  hardware: { id: string; name: string; formula: string; qty: number; unit: string }[];
  sizes: SizeTrace[];
  /** sizes that are still unknown for this layout — cutting must not go ahead */
  missing: string[];
}

export class StudioUnknownError extends Error {
  constructor(public missing: string[]) {
    super(`Not taught yet: ${missing.join(", ")}`);
    this.name = "StudioUnknownError";
  }
}

const KIND: Record<string, ShutterKind> = { G: "glass", J: "jali", S: "sheet" };

export function jobVars(sys: StudioSystem, job: StudioJob): Record<string, string> {
  const kinds = [...job.mix].map((c) => KIND[c] ?? "glass");
  const glass = kinds.filter((k) => k !== "jali").length;
  const sw: Record<string, string> = {};
  for (const s of sys.switches) sw[s.id] = job.switches?.[s.id] ?? s.default;
  return {
    ...sw,
    tracks: String(job.tracks),
    shutters: String(kinds.length),
    glass: String(glass),
    mix: job.mix,
  };
}

export function matches(cond: Cond | undefined, vars: Record<string, string>): boolean {
  if (!cond) return true;
  return Object.entries(cond).every(([k, v]) => (Array.isArray(v) ? v.includes(vars[k]) : vars[k] === v));
}

const fmtMm = (u: Um) => `${Math.abs(u / 1000).toFixed(u % 1000 === 0 ? 0 : 3).replace(/\.?0+$/, "")} mm`;

function describe(c: SizeCase, baseLabel: string): string {
  const num = c.num ?? 1, den = c.den ?? 1;
  let f = num === 1 ? baseLabel : `${num} × ${baseLabel}`;
  if (c.pre) f = `(${f} ${c.pre < 0 ? "−" : "+"} ${fmtMm(c.pre)})`;
  if (den !== 1) f = `${f} ÷ ${den}`;
  if (c.add === null) return `${f} ± ?`;
  if (c.add) f = `${f} ${c.add < 0 ? "−" : "+"} ${fmtMm(c.add)}`;
  return f;
}

/** Compute every named size for this job, in order. */
export function computeSizes(sys: StudioSystem, job: StudioJob): { values: Record<string, Um | null>; trace: SizeTrace[] } {
  const vars = jobVars(sys, job);
  const values: Record<string, Um | null> = { W: job.W, H: job.H };
  const labels: Record<string, string> = { W: "W", H: "H" };
  const trace: SizeTrace[] = [];
  for (const s of sys.sizes) {
    labels[s.id] = s.label;
    const c = s.cases.find((x) => matches(x.when, vars));
    if (!c) {
      values[s.id] = null;
      trace.push({ id: s.id, label: s.label, value: null, formula: "no rule for this layout", status: "unknown", source: "" });
      continue;
    }
    const base = values[c.base];
    const value = base == null || c.add === null
      ? null
      : Math.round((base * (c.num ?? 1) + (c.pre ?? 0)) / (c.den ?? 1)) + c.add;
    values[s.id] = value;
    trace.push({
      id: s.id, label: s.label, value,
      formula: describe(c, labels[c.base] ?? c.base),
      status: value === null ? "unknown" : c.evidence.status,
      source: c.evidence.source,
    });
  }
  return { values, trace };
}

/**
 * A mesh shutter's mesh size (2026-11-26). It follows THE MESH SHUTTER'S meeting side, not the
 * glass shutters': with a slim interlock on the glass, the mesh shutter is still its mesh section
 * all round, so its mesh is sized as the "clip" layout (shutter section both sides) — or as the
 * slim, when the shop puts the slim on the mesh too. The mesh goes as far into its section as the
 * glass does: traced OMEO 2046 (glass) and 2081 (mesh) have their 16 mm slots 32.9 and 33.2 mm
 * deep with the gasket grooves at the same place — 0.3 mm a side, under a sut.
 * `vars` are the window's choices, `real` its sizes. Null when the series has nothing to switch.
 */
export function meshInfill(sys: StudioSystem, vars: Record<string, string>, real: Record<string, Um | null>): { w: Um; h: Um } | null {
  const meetSwitch = sys.switches.find((x) => x.id === "meet");
  if (!meetSwitch) return null;
  const pickSwitch = sys.switches.find((x) => x.id === "pick_shutterMeet");
  const meetPart = sys.parts.find((x) => x.enabled !== false && x.scope === "shutter" && x.place === "sash-meet");
  const meshMeet = meetPart?.meshProfile;
  const meshSlim = !!meshMeet && sys.profiles.find((x) => x.id === meshMeet)?.kind === "slim-interlock";
  const layout: Record<string, string> | null = meshSlim
    ? { meet: "slim", ...(pickSwitch?.options.some((o) => o.value === meshMeet) ? { pick_shutterMeet: meshMeet! } : {}) }
    : meetSwitch.options.some((o) => o.value === "clip") ? { meet: "clip" } : null;
  if (!layout) return null;
  const v = { ...vars, ...layout };
  const one = (id: string) => {
    const s = sys.sizes.find((x) => x.id === id);
    const c = s?.cases.find((x) => matches(x.when, v));
    const base = c ? real[c.base] : null;
    return !c || base == null || c.add === null ? null : Math.round((base * (c.num ?? 1) + (c.pre ?? 0)) / (c.den ?? 1)) + c.add;
  };
  const w = one(sys.infill.w), h = one(sys.infill.h);
  return w == null || h == null ? null : { w, h };
}

/**
 * Three glass shutters that share the width stand side by side when closed: the middle one meets a
 * shutter on BOTH its sides, so both its uprights must hook (founder 2027-01-01, built from the
 * sections: the hook of a handle upright is not there, the third shutter would stay loose). With the
 * shutters half the window each, one is always parked behind another and every shutter meets once.
 * Only where the upright itself hooks (the Normal interlock, a slim interlock); a clip is counted by
 * the meeting already.
 */
export function hooksBothSides(vars: Record<string, string>, mix: string, i: number): boolean {
  if (vars.mode !== "equal") return false;
  const glass = [...mix].flatMap((k, n) => (k === "J" ? [] : [n]));
  return glass.length >= 3 && i !== glass[0] && i !== glass[glass.length - 1] && glass.includes(i);
}
const HOOKS = new Set(["interlock", "slim-interlock"]);
/** Normal's "S3 Handle (Mesh)" cut from the interlock pipe is an interlock: it is named by its section. */
const WORD: Record<string, string> = { handle: "Handle", interlock: "Interlock" };
function namedBySection(role: string, kind: string | undefined): string {
  const word = kind && WORD[kind], is = /^S\d+ (Handle|Interlock)( \(Mesh\))?$/.exec(role)?.[1];
  return word && is && is !== word ? role.replace(is, `${word} 2`) : role;
}

/** Build the full result. Throws StudioUnknownError if a needed size is unknown. */
export function evaluate(sys: StudioSystem, job: StudioJob, opts: { allowUnknown?: boolean } = {}): StudioResult {
  const vars = jobVars(sys, job);
  const { values, trace } = computeSizes(sys, job);
  const kinds = [...job.mix].map((c) => KIND[c] ?? "glass");
  const glassCount = kinds.filter((k) => k !== "jali").length;
  const meetings = Math.max(0, glassCount - 1);

  const parts = sys.parts.filter((p) => p.enabled !== false && matches(p.when, vars));
  const needed = new Set<string>([
    ...parts.map((p) => p.length),
    ...(kinds.length ? [sys.infill.w, sys.infill.h] : []),
  ]);
  const len = (id: string) => values[id] ?? 0;
  const profileFor = (p: (typeof parts)[number], shutter?: number) => {
    const v = shutter !== undefined && job.perShutter?.[shutter] ? { ...vars, ...job.perShutter[shutter] } : vars;
    return (p.profile.find((x) => matches(x.when, v)) ?? p.profile[p.profile.length - 1])?.id ?? "";
  };
  const missing = [...needed].filter((id) => values[id] === null || values[id] === undefined)
    .map((id) => trace.find((t) => t.id === id)?.label ?? id);
  // a part with no section chosen cannot be bought or packed
  for (const p of parts) {
    const used = p.scope === "meeting" ? (p.onMesh ? kinds.length > 1 : meetings > 0) : p.scope === "between" ? kinds.length > 1 : p.scope === "shutter" ? kinds.length > 0 : true;
    if (used && !profileFor(p)) missing.push(`Section for ${p.role.replace(/\{.\}/g, "").trim()}`);
  }
  if (missing.length && !opts.allowUnknown) throw new StudioUnknownError(missing);

  const pieces: CutPiece[] = [];
  for (let q = 0; q < job.qty; q++) {
    const wId = `${job.id}${job.qty > 1 ? `.${q + 1}` : ""}`;
    const push = (sectionId: string, length: Um, role: string, angle: 90 | 45) =>
      pieces.push({ sectionId, length, itemId: wId, role, angle, label: `${wId}${job.sizeLabel ? ` ${job.sizeLabel}` : ""} — ${role}` });

    for (const p of parts.filter((x) => x.scope === "window")) {
      // a Normal frame chosen 45° on the cutting sheet: its four sides cut at 45°
      for (let c = 0; c < p.count; c++) push(profileFor(p), len(p.length), p.role.replace("{k}", String(c + 1)), vars.joint === "45" && p.place?.startsWith("frame") ? 45 : p.angle);
    }
    kinds.forEach((kind, i) => {
      for (const p of parts.filter((x) => x.scope === "shutter")) {
        if (p.onlyGlass && kind !== "glass") continue;
        // a slim interlock is never on a mesh shutter (founder 2026-11-16): the mesh shutter is its
        // mesh section all round; where the series has none, its meeting side is its other upright
        const lockPart = parts.find((x) => x.scope === "shutter" && x.place === "sash-lock");
        const kindOf = (id: string) => sys.profiles.find((x) => x.id === id)?.kind;
        // the middle one of three side by side: its outer upright is a meeting one too
        const meetPart = p.place === "sash-lock" && hooksBothSides(vars, job.mix, i) ? parts.find((x) => x.scope === "shutter" && x.place === "sash-meet") : undefined;
        const second = meetPart && HOOKS.has(kindOf(profileFor(meetPart, i)) ?? "") ? meetPart : undefined;
        const main = profileFor(second ?? p, i);
        const slimHere = kindOf(main) === "slim-interlock";
        const sec = kind !== "jali" ? main
          : p.meshProfile ? p.meshProfile
          : slimHere && lockPart ? lockPart.meshProfile ?? profileFor(lockPart, i)
          : main;
        // the outer (lock) upright: left on the first shutter, right on the others
        const raw = second && !/\bHandle\b/.test(p.role) ? second.role.replace("{tag}", " 2{tag}") : p.role;
        const role = namedBySection(raw.replace("{s}", `S${i + 1}`).replace("{lr}", i === 0 ? "Left" : "Right").replace("{tag}", kind === "jali" ? " (Mesh)" : ""), kindOf(sec));
        // a Normal shutter chosen 45° on the cutting sheet: all four corners mitred, handle pipe top and bottom
        const s45 = vars.sash === "45" && !!p.place?.startsWith("sash");
        const name = s45 ? role.replace(/Bearing (Top|Bottom)/, "Shutter $1") : role;
        for (let c = 0; c < p.count; c++) push(sec, len(p.length), name, s45 ? 45 : p.angle);
      }
    });
    for (const p of parts.filter((x) => x.scope === "between")) {
      for (let c = 0; c < p.count * Math.max(0, kinds.length - 1); c++) push(profileFor(p), len(p.length), p.role.replace("{k}", String(c + 1)), p.angle);
    }
    let k = 0;
    for (const p of parts.filter((x) => x.scope === "meeting")) {
      // meetings of glass shutters only, or of every two shutters when the shop clips the mesh one too
      const m = p.onMesh ? Math.max(0, kinds.length - 1) : meetings;
      for (let c = 0; c < p.count * m; c++) push(profileFor(p), len(p.length), p.role.replace("{k}", String(++k)), p.angle);
    }
  }

  // Panels: a shutter can carry its own section on one side (a small slim
  // interlock on one, a big one on the next), so its glass is sized with its own picks.
  const panels: StudioResult["panels"] = [];
  const sizeFor = (i: number) => {
    const own = job.perShutter?.[i];
    const sw = { ...(job.switches ?? {}), ...(own ?? {}) };
    const real = own && Object.keys(own).length ? computeSizes(sys, { ...job, switches: sw }).values : values;
    if (kinds[i] === "jali") {
      const m = meshInfill(sys, { ...vars, ...sw }, real);
      if (m) return m;
    }
    const w = real[sys.infill.w] ?? 0, h = real[sys.infill.h] ?? 0;
    // a slim interlock on both sides: its glass goes into two slim pockets, not one slim and one shutter pocket
    const meetP = parts.find((x) => x.scope === "shutter" && x.place === "sash-meet");
    if (w && meetP && hooksBothSides({ ...vars, ...sw }, job.mix, i) && sys.profiles.find((x) => x.id === profileFor(meetP, i))?.kind === "slim-interlock") {
      const clip = computeSizes(sys, { ...job, switches: { ...sw, meet: "clip" } }).values;
      const take = (v: Record<string, Um | null>) => (v.shutterW != null && v[sys.infill.w] != null ? v.shutterW - v[sys.infill.w]! : null);
      const slim = take(real), both = take(clip);
      if (slim != null && both != null && both !== slim) return { w: real.shutterW! - 2 * slim + both, h };
    }
    return { w, h };
  };
  for (const kind of ["glass", "jali", "sheet"] as ShutterKind[]) {
    const groups = new Map<string, { w: Um; h: Um; n: number }>();
    kinds.forEach((k, i) => {
      if (k !== kind) return;
      const { w, h } = sizeFor(i);
      const g = groups.get(`${w}x${h}`) ?? { w, h, n: 0 };
      g.n++;
      groups.set(`${w}x${h}`, g);
    });
    for (const g of groups.values()) panels.push({ kind, w: g.w, h: g.h, count: g.n * job.qty });
  }

  const hardware: StudioResult["hardware"] = [];
  for (const e of sys.extras) {
    if (e.kind === "count") {
      const qty = e.qty * (e.per === "shutter" ? kinds.length : 1) * job.qty;
      if (qty) hardware.push({ id: e.id, name: e.name, formula: e.formula, qty, unit: e.unit });
    } else {
      // a running item whose size is not taught yet is left out, not guessed
      if (values[e.of[0]] == null || values[e.of[1]] == null) continue;
      const ft = 2 * (toFeet(len(e.of[0])) + toFeet(len(e.of[1]))) * (e.per === "window" ? 1 : kinds.length) * job.qty;
      if (ft) hardware.push({ id: e.id, name: e.name, formula: e.formula, qty: ft, unit: e.unit });
    }
  }
  return { pieces, panels, hardware, sizes: trace, missing };
}
