/**
 * FabriQ deterministic estimator — Normal Sliding 2T/3T + Domal 27/29mm + Door.
 * D2: AI never calculates. Every number here is traceable to a formula.
 * Deductions are DEFAULTS — per-fabricator calibration overrides them later.
 */
import { Um, mm, inches, feet, formatFtInSut, toFeet, sqft } from "./units";
import type {
  JobItem, CutPiece, GlassPanel, HardwareLine, MaterialList,
} from "./types";
import { packAllSections, PieceTooLongError, summarize } from "./cutting";
import { getSection } from "./sections";
import type { ZCut } from "../studio/z-cuts";
import { evaluate as studioEvaluate, hooksBothSides, StudioUnknownError } from "../studio/evaluate";
import { systemOfItem, studioJobOf, takesFixTop } from "../studio/runtime";

/** A System Studio window: pieces, panels and hardware from the shop's own system. */
function studioResult(item: JobItem) {
  const sys = systemOfItem(item);
  if (!sys) throw new ImpossibleLayoutError(item.id, "system not found on this phone", 0);
  try {
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    const fx = domalFix(item);
    if (!fx.hasFix || !takesFixTop(sys)) return { sys, r: studioEvaluate(sys, { ...studioJobOf(item), sizeLabel }) };
    // fixed glass on top: the window below is the sliding zone, the band above is the same SP
    // frame, clip and glass as the built-in Domal / Normal fixed top
    const r = studioEvaluate(sys, { ...studioJobOf(item), H: fx.slidingH, sizeLabel });
    for (let q = 0; q < item.qty; q++) {
      const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
      for (const [sectionId, length, role] of fixTopPieces(item.width, fx)) {
        r.pieces.push({ sectionId, length, itemId: wId, role, angle: 90, label: `${wId} ${sizeLabel} — ${role}` });
      }
    }
    r.panels.push({ kind: "glass", w: fx.fixedGlassW, h: fx.fixedGlassH, count: item.qty });
    return { sys, r };
  } catch (e) {
    // a layout the shop has not taught: refuse by name, never guess a cut
    if (e instanceof StudioUnknownError) throw new ImpossibleLayoutError(item.id, `not taught yet in ${sys.name}: ${e.missing.join(", ")}`, 0);
    throw e;
  }
}

/** Default deductions (µm) — calibratable per fabricator. Normal Sliding. */
export const DEFAULTS = {
  // shutter height = opening height − this — fabricator-verified 2026-07-27
  // against a real 72"×60" 3-track job (handle/interlock came out 58.375",
  // so deduction = 60 − 58.375 = 1.625").
  shutterHeightDeduction: mm(41.3),
  // Glass — founder decision 2026-11-08, from Indian fabrication videos
  // (Aluminium center point ×3, Aluminium classes, VR alluminium):
  //   width  = bearing + 5 sut      → shutterW − (80 − 15.875) = shutterW − 64.125mm
  //   height = H − 4"2 sut          → shutterH − (107.95 − 41.3) ≈ shutterH − 2⅝" (66.675mm)
  // Was 2×(40−9) = 62mm both ways, which left the glass 2mm too wide and
  // ~4.7mm too tall to drop in.
  glassDeductionW: mm(64.125),
  glassDeductionH: mm(66.675),
  /** bearing (horizontal) length = shutterW − this (handle+interlock webs) */
  bearingDeduction: mm(80),
  /** rubber/pile wastage allowance */
  wastagePct: 5,
};

/** Normal sliding top/bottom track cut between the sides: W − 6 sut. */
const NORMAL_TRACK_DEDUCTION = mm(6 * 3.175);

/**
 * Domal 27/29mm deductions — same starting numbers as Normal Sliding
 * (section identity is founder-confirmed, exact deduction values are NOT
 * yet calibrated against a real Domal job). Adjust here once verified.
 */
export const DOMAL_DEFAULTS = {
  // fabricator-verified 2026-07-27 against a real 66"×58" 3-track Domal job
  // (handle/interlock came out 55.375", deduction = 58 − 55.375 = 2.625").
  // Cross-checked 2026-08-04 against measurement videos (−3" to −3⅛" range).
  shutterHeightDeduction: mm(66.7),
  // Domal shutter (2046/2047) is 65mm face-width with a 14mm-deep glazing
  // groove — net deduction = 2×(65−14) = 102mm, same on width and height
  // (fabricator-verified 2026-07-27; VIDEO-CONFIRMED 2026-08-04: "glass =
  // shutter − 4 inch/4⅛ inch" ≈ 102–105mm).
  glassDeductionW: mm(102),
  glassDeductionH: mm(102),
  wastagePct: 5,
};

/**
 * Domal "sliding + upar fix" (fixed glass band on top of the sliding window).
 * Founder-confirmed (2026-08-04): the FIXED top is framed with SP PARTITION
 * PIPE ("upar fix hai to SP partition pipe lagegi"), with an SP coupler
 * dividing it from the sliding zone below, and the fixed glass held by a
 * glazing clip. The outer left/right split: the lower (sliding) height runs
 * on the Domal track frame, the upper (fixed) height runs on SP pipe.
 */
const DOMAL_SP = "partition_frame";     // SP pipe (17003) — fixed-top frame + coupler
const DOMAL_SP_FACE = mm(38.1);         // 1.5" SP sight-line face
const DOMAL_FIX_CLEAR = mm(12.7);       // 4 sut (½") glass clearance in the fixed pocket

interface DomalFix {
  hasFix: boolean;
  fixRaw: Um;        // raw height of the fixed top band
  slidingH: Um;      // height available to the sliding zone
  fixedGlassW: Um;
  fixedGlassH: Um;
}

/** The fixed-top band: a full SP frame on the window's frame top, glazing clip on all 4 sides. SP is
 *  joined at 90° (founder 2026-11-08, partitions): its top and bottom run the full width and its two
 *  sides stand between them, one SP face shorter at each end. */
function fixTopPieces(width: Um, fx: DomalFix): [string, Um, string][] {
  return [
    [DOMAL_SP, width, "Fix Top (SP)"], [DOMAL_SP, width, "Fix Bottom (SP)"],
    [DOMAL_SP, fx.fixRaw - 2 * DOMAL_SP_FACE, "Fix Left (SP)"], [DOMAL_SP, fx.fixRaw - 2 * DOMAL_SP_FACE, "Fix Right (SP)"],
    ["glazing_clip", fx.fixedGlassW, "Fix Clip Top"], ["glazing_clip", fx.fixedGlassW, "Fix Clip Bottom"],
    ["glazing_clip", fx.fixedGlassH, "Fix Clip Left"], ["glazing_clip", fx.fixedGlassH, "Fix Clip Right"],
  ];
}

/** Split an item into its sliding zone + optional fixed-top band. */
export function domalFix(item: JobItem): DomalFix {
  const hasFix = item.meta.domalFix === "yes";
  const fixRaw = hasFix ? mm((parseFloat(item.meta.domalFixFt ?? "2") || 2) * 304.8) : 0;
  const slidingH = item.height - fixRaw;
  return {
    hasFix, fixRaw, slidingH,
    // fixed glass = fixed pocket − 4 sut (partition-style clip retention)
    fixedGlassW: item.width - 2 * DOMAL_SP_FACE - DOMAL_FIX_CLEAR,
    // the band is a full SP frame: SP top and SP bottom (on the frame top)
    fixedGlassH: fixRaw - 2 * DOMAL_SP_FACE - DOMAL_FIX_CLEAR,
  };
}

/**
 * A hinged door, worked out from its own sections (founder 2027-01-01: "apne geometry me banao aur us
 * se sab verify karo"); evals/engine/door-geometry.ts builds it from the catalogue drawings.
 *
 *  1. FRAME → LEAF. The leaf sits in the step of the frame (chaukhat), so what is taken off the door
 *     size belongs to the FRAME, not to the shutter pipe. 63 × 40 frame: its step stands 28.2 mm off
 *     the wall, both sides 56.4, and 3.5 mm of gap a side = 2½″, the founder's own job (30 × 84 →
 *     27½ × 81½) and the thick-frame video (Work Factory: 37 → rails 30½ = 37 − 2½ − 4). 50 × 25 frame:
 *     step 13 mm off the wall → 1½″ in width and 1″ in height (2″×1″ door videos: 30 × 72 → 71 high;
 *     rails = width − 5½″). Until now 2½″ shrank with the shutter pipe (2″, 1½″), and a 50 mm shutter
 *     came out wider than the space in its frame.
 *  2. LEAF → RAILS. The top, bottom and center rails stand between the two uprights, and an upright
 *     shows its full width: rail = leaf − 2 × 75, 63 or 50. The same in four shop videos ("2 inch idhar
 *     ka, 2 inch udhar ka"). It was leaf − 2½″, 2″ or 1½″: a rail up to 3½″ too long.
 *  3. RAILS → PANEL. Every pipe has a 10 mm groove: the sheet, glass or mesh is the open space + 5 sut
 *     (8 mm held, 2 mm free, on each side), the same as a Normal window's glass.
 */
type PallaKey = "75" | "60" | "50";
const SUT_UM = mm(3.175);
/** how wide a shutter pipe (and its center rail) stands in the door: its catalogue size */
const DOOR_FACE: Record<PallaKey, Um> = { "75": mm(75), "60": mm(63), "50": mm(50) };
/** a door frame's section and what the leaf is smaller by, in width and height */
export const DOOR_FRAMES = {
  "63": { section: "door_frame_pattam", w: inches(2.5), h: inches(2.5) },
  "50": { section: "door_frame_50", w: inches(1.5), h: inches(1) },
} as const;
/** a leaf in a clear space (a frame that is there already, a partition's door): 2 sut in width, 3 sut in
 *  height (founder 2026-11-08) */
const LEAF_GAP = { w: 2 * SUT_UM, h: 3 * SUT_UM };
/** a panel goes into the grooves around it: the open space + 5 sut */
const DOOR_PANEL = 5 * SUT_UM;

export interface DoorLeaf { leafW: Um; leafH: Um; face: Um; railW: Um; rails: number; paneH: Um; panelW: Um; panelH: Um }
/** A leaf of one pipe on all four sides with `rails` center rails: everything inside it. */
export function doorLeaf(leafW: Um, leafH: Um, key: PallaKey, rails: number): DoorLeaf {
  const face = DOOR_FACE[key], railW = leafW - 2 * face;
  const paneH = Math.round((leafH - (rails + 2) * face) / (rails + 1));
  return { leafW, leafH, face, railW, rails, paneH, panelW: railW + DOOR_PANEL, panelH: paneH + DOOR_PANEL };
}
/** The frame a door is made with, or null when its frame is there already. */
export const doorFrameOf = (item: JobItem) => (item.meta.chokhat !== "needed" ? null : DOOR_FRAMES[item.meta.chokhatSize === "50" ? "50" : "63"]);
export function doorGeometry(item: JobItem): DoorLeaf {
  const f = doorFrameOf(item) ?? LEAF_GAP;
  return doorLeaf(item.width - f.w, item.height - f.h, pallaKey(item.meta.palla), item.shutters.length - 1);
}
/** A shutter is made two ways (shop video pqRKi9lTyv8), chosen on the cutting sheet: 90°, its top and bottom
 *  between the uprights, or 45°, all four full length and mitred (the founder's 30 × 84 shutter: 218″ of
 *  pipe round 27½ × 81½). The center rails stand between the uprights either way. */
export const leafAngle = (item: JobItem): 90 | 45 => (item.meta.doorSash === "45" ? 45 : 90);
/** the center rails of a partition's door: one, unless the shop says otherwise (none in a Z-section door) */
const partDoorRails = (item: JobItem) => {
  const n = parseInt(item.meta.partDoorCenters ?? "", 10);
  return Number.isNaN(n) ? (item.system === "z_section" ? 0 : 1) : Math.max(0, Math.min(4, n));
};

export const DOOR_DEFAULTS = {
  wastagePct: 5,
};

/**
 * Partition (SP/DP) deductions. SP frame and DP divider are cut to raw
 * width/height (the frame pattern). Panel (glass/sheet) clearance inside the
 * glazing pocket = 4 sut (1/2" = 12.7mm) on BOTH width and height —
 * video-confirmed (2026-08-04, multiple partition tutorials: "height me 4 sut
 * minus, width me bhi 4 sut minus"; drop to 3 sut only if the frame is
 * perfectly square/guniya, else 4 sut is safest).
 */
export const PARTITION_DEFAULTS = {
  panelClearance: mm(12.7), // 4 sut (1/2")
  wastagePct: 5,
};

/**
 * Z-section (hinge-openable, friction-stay) — a DIFFERENT construction
 * logic from every other system here: the openable shutter is cut LARGER
 * than the opening (it climbs/overlaps onto the outer frame's face), not
 * smaller, because the Z-profile physically laps over the frame when closed
 * (founder-verified 2026-08-01/08-03, cross-checked against 13 fabrication
 * videos — see docs/09-zsection-deep-analysis.md). Two size families exist,
 * matched by catalogue role:
 *   light = z_outer_40 + z_pipe_40 + z_center_55  (normal windows)
 *   heavy = z_outer_55 + z_pipe_55 + z_center_70  (large windows, doors)
 *
 * Every measurement is driven by a single founder-confirmed constant: the
 * profile's SIGHT-LINE width in the wall plane is 40mm on every variant, so
 * both the outer frame and the Z-pipe eat 40mm per side. Overlap is a flat
 * uniform +10mm (5mm/side) on the sash — the hinge-side maximum, kept the
 * same on all sides so the math stays consistent (founder-delegated choice).
 * Glass is cut 5mm smaller than its pocket on every side. The glazing clip
 * runs the full 4-side perimeter of every GLASS panel only.
 */
const Z_FACE = mm(40);            // sight-line width, both outer & Z-pipe, per side
const Z_OVERLAP = mm(10);         // sash grows by this on W and H (5mm/side climb)
const Z_GLASS_CLEAR = mm(5);      // glass is this much smaller per side than its pocket
const Z_TRANSOM_HALF = mm(20);    // half the transom face, charged to each combo zone

export const ZSECTION_DEFAULTS = {
  overlapW: Z_OVERLAP,
  overlapH: Z_OVERLAP,
  wastagePct: 5,
};

// Door variant — founder/video-verified (40×65mm heavy Z series door):
// height = inner opening height − 1/2", width = inner opening width + 1".
// No mullion is used for a plain door leaf (single leaf only).
const Z_DOOR_HEIGHT_DEDUCTION = inches(0.5);
const Z_DOOR_WIDTH_ADDITION = inches(1);

function zSizeFamily(item: JobItem): "light" | "heavy" {
  return item.meta.zSize === "heavy" ? "heavy" : "light";
}

function zSectionIds(family: "light" | "heavy") {
  return family === "heavy"
    ? { outer: "z_outer_55", pipe: "z_pipe_55", center: "z_center_70" }
    : { outer: "z_outer_40", pipe: "z_pipe_40", center: "z_center_55" };
}

export type ZLayout = "openable" | "fixed" | "combo" | "row" | "grid";

/** Which layout this Z item is — door forces a single openable leaf. */
function zLayout(item: JobItem): ZLayout {
  if (item.meta.zDoor === "yes") return "openable";
  const l = item.meta.zLayout;
  return l === "fixed" || l === "combo" || l === "row" || l === "grid" ? l : "openable";
}

/**
 * The fixed-glass grid of a Z-section partition, from the same gap rule as an
 * SP/DP partition: vertical centers every partBayFt across the inner width,
 * horizontal ones every partRowFt down the inner height, panels made equal.
 * Outer frame and center both eat 40 mm of sight line (a center 20 mm from
 * each panel beside it), so one face figure serves both.
 */
function zGridLayout(item: JobItem): PartLayout {
  const bayFt = Math.max(1, parseFloat(item.meta.partBayFt ?? "2.5") || 2.5);
  const rowFt = Math.max(1, parseFloat(item.meta.partRowFt ?? "3.5") || 3.5);
  const face = Z_FACE;
  // An optional door column on the right, as in the SP/DP partition: a Z
  // center jamb, then the door opening up to the right outer.
  const hasDoor = item.meta.partDoor === "yes";
  const doorW = hasDoor ? mm((parseFloat(item.meta.partDoorW ?? "3") || 3) * 304.8) : 0;
  const fieldW = item.width - 2 * face - (hasDoor ? doorW + face : 0), innerH = item.height - 2 * face;
  const bays = Math.max(1, Math.round(toFeet(fieldW) / bayFt));
  const rows = Math.max(1, Math.round(toFeet(innerH) / rowFt));
  return {
    hasDoor, doorW, fieldW, innerH, face, bays, sheetH: 0, glassRows: rows,
    doorTopH: doorColumn(item, Z_FACE, 2 * Z_TRANSOM_HALF).topH, doorRails: hasDoor ? partDoorRails(item) : 0,
    cellW: (fieldW - (bays - 1) * 2 * Z_TRANSOM_HALF) / bays,
    glassRowH: (innerH - (rows - 1) * 2 * Z_TRANSOM_HALF) / rows,
  };
}

/**
 * A partition's door column, up and down: the door opening from the floor to
 * what is above it, and the fixed glass over the door when the partition is
 * taller than the door (meta.partDoorH, in feet). A door within 6" of the
 * top runs the full height instead — a sliver of glass is not built.
 * `outer` is the top frame's face, `head` the face of the divider over the door.
 */
function doorColumn(item: JobItem, outer: Um, head: Um): { openH: Um; topH: Um } {
  const full = { openH: item.height - outer, topH: 0 };
  if (item.meta.partDoor !== "yes") return full;
  const doorH = mm((parseFloat(item.meta.partDoorH ?? "0") || 0) * 304.8);
  const topH = item.height - outer - doorH - head;
  return doorH > 0 && topH >= inches(6) ? { openH: doorH, topH } : full;
}

/** The panel grid of any partition — SP/DP or Z-section — for drawings and labels. */
export function partitionLayout(item: JobItem): PartLayout {
  return item.system === "z_section" ? zGridLayout(item) : partitionGeometry(item).layout;
}

/**
 * A Z-section window is, in general, an outer frame divided along ONE axis
 * — side-by-side (vertical dividers/mullions) or stacked (horizontal
 * dividers/transoms) — into an ORDERED ROW of panels, each either FIXED
 * (an explicit size in feet) or OPEN (one or more openable sashes sharing
 * whatever width/height is left over, split evenly). "Fixed on top",
 * "fixed on one side" and "fixed on both sides" are not three different
 * formulas — they are the same row-of-panels rule with 2 or 3 panels in a
 * particular order. Any other real-world layout (fixed in the middle,
 * three fixed strips, four stacked bands, …) is just a longer or
 * differently-ordered panel list through this same function.
 */
type ZPanel = { kind: "fixed"; ft: number } | { kind: "open"; sashes: number };

function parseZPanels(spec: string | undefined): ZPanel[] {
  if (!spec) return [];
  return spec.split(",").map((raw) => {
    const tok = raw.trim();
    if (tok.startsWith("F")) return { kind: "fixed" as const, ft: parseFloat(tok.slice(1)) || 2 };
    const sashes = tok.length > 1 ? Math.max(1, parseInt(tok.slice(1), 10) || 1) : 1;
    return { kind: "open" as const, sashes };
  });
}

/** Legacy zComboDir/zFixedFt/zSashCount meta (still what the guided question
 *  flow and Copilot ask) expressed as the same general panel row, so both
 *  the old simple UI and the manual wizard's full panel builder run through
 *  one geometry formula instead of two that could drift apart. */
function legacyComboPanels(item: JobItem): { axis: "cols" | "rows"; panels: ZPanel[] } {
  const ft = parseFloat(item.meta.zFixedFt ?? "2") || 2;
  const sashes = Math.max(1, item.shutters.length || 1);
  if (item.meta.zComboDir === "both") {
    return { axis: "cols", panels: [{ kind: "fixed", ft }, { kind: "open", sashes }, { kind: "fixed", ft }] };
  }
  if (item.meta.zComboDir === "center") {
    // openable | fixed | openable — the item carries every shutter, half
    // on each side of the centre-fixed pane.
    const each = Math.max(1, Math.round(sashes / 2));
    return { axis: "cols", panels: [{ kind: "open", sashes: each }, { kind: "fixed", ft }, { kind: "open", sashes: each }] };
  }
  if (item.meta.zComboDir === "side") {
    return { axis: "cols", panels: [{ kind: "fixed", ft }, { kind: "open", sashes }] };
  }
  return { axis: "rows", panels: [{ kind: "fixed", ft }, { kind: "open", sashes }] }; // "top" (default)
}

/**
 * Build fixed/sash/mullion/transom pieces for one ordered panel row. Every
 * boundary — outer frame edge or the shared line between two panels — eats
 * its own face width off the raw share; only the boundary itself decides
 * the deduction (Z_FACE at the two outer ends, Z_TRANSOM_HALF at every
 * internal join), never which kind of panel sits on either side of it.
 */
function applyZRowPanels(
  g: ZGeom, axis: "cols" | "rows", panels: ZPanel[], item: JobItem,
  fill: "glass" | "jali" | "sheet",
): void {
  const openW = item.width - 2 * Z_FACE;
  const openH = item.height - 2 * Z_FACE;
  if (panels.length === 0) { g.fixed.push(zMakeFixed(fill, openW, openH)); return; }

  const n = panels.length;
  const runLenRaw = axis === "cols" ? item.width : item.height;
  const crossLen = axis === "cols" ? openH : openW; // the dimension NOT divided
  const fixedTotalRaw = panels.reduce((s, p) => s + (p.kind === "fixed" ? mm(p.ft * 304.8) : mm(0)), 0);
  const openCount = panels.filter((p) => p.kind === "open").length;
  const openRawEach = openCount > 0 ? Math.max(mm(0), runLenRaw - fixedTotalRaw) / openCount : mm(0);

  panels.forEach((p, i) => {
    const nearFace = i === 0 ? Z_FACE : Z_TRANSOM_HALF;
    const farFace = i === n - 1 ? Z_FACE : Z_TRANSOM_HALF;
    const raw = p.kind === "fixed" ? mm(p.ft * 304.8) : openRawEach;
    const pocketLen = raw - nearFace - farFace;

    if (p.kind === "fixed") {
      g.fixed.push(axis === "cols" ? zMakeFixed(fill, pocketLen, crossLen) : zMakeFixed(fill, crossLen, pocketLen));
    } else {
      const sashCount = Math.max(1, p.sashes);
      // Sashes within one panel always sit side by side, so the divider
      // between them is a vertical mullion regardless of the row's axis —
      // and the sashes therefore share the panel's WIDTH. In a stacked row
      // ("fixed on top") that width is crossLen, not the band's height: using
      // the height made two 69"×17" strips instead of two ~35" square sashes.
      // Each mullion eats half its face from the sash on either side, exactly
      // like a join between panels.
      const widthToSplit = axis === "cols" ? pocketLen : crossLen;
      const sashHeight = axis === "cols" ? crossLen : pocketLen;
      const sashW = Math.round((widthToSplit - (sashCount - 1) * 2 * Z_TRANSOM_HALF) / sashCount);
      for (let s = 0; s < sashCount - 1; s++) g.mullions.push(sashHeight);
      for (let s = 0; s < sashCount; s++) g.sashes.push(zMakeSash("glass", sashW, sashHeight, false));
    }
    // boundary to the NEXT panel — a vertical mullion between side-by-side
    // panels, a horizontal transom between stacked ones.
    if (i < n - 1) (axis === "cols" ? g.mullions : g.transoms).push(crossLen);
  });
}

export interface ZSash {
  kind: "glass" | "jali" | "sheet";
  shW: Um; shH: Um;         // shutter (Z-pipe) outer cut sizes
  pocketW: Um; pocketH: Um; // glass pocket (shutter inside-to-inside)
  glassW: Um; glassH: Um;   // actual glass cut
  /** A door leaf split by center rails: its panes, top to bottom. Absent = one pane. */
  panes?: { pocketW: Um; pocketH: Um; glassW: Um; glassH: Um }[];
}
export interface ZFixed {
  kind: "glass" | "jali" | "sheet";
  pocketW: Um; pocketH: Um; // opening the panel fills (frame/transom inside)
  glassW: Um; glassH: Um;
}
export interface ZGeom {
  outer: string; pipe: string; center: string;
  outerW: Um; outerH: Um;
  /** The outer bottom, when it stops short of the width — a partition's door column has none. */
  outerBottom?: Um;
  mullions: Um[];   // vertical dividers (z_center), length = openable zone height
  transoms: Um[];   // horizontal dividers (z_center), length = inner width
  sashes: ZSash[];  // openable leaves
  fixed: ZFixed[];  // fixed glass panels
}

/** Build one openable sash's sizes for a given opening. */
function zMakeSash(
  kind: ZSash["kind"], openW: Um, openH: Um, isDoor: boolean,
): ZSash {
  const shW = isDoor ? openW + Z_DOOR_WIDTH_ADDITION : openW + Z_OVERLAP;
  const shH = isDoor ? openH - Z_DOOR_HEIGHT_DEDUCTION : openH + Z_OVERLAP;
  const pocketW = shW - 2 * Z_FACE;
  const pocketH = shH - 2 * Z_FACE;
  return {
    kind, shW, shH, pocketW, pocketH,
    glassW: pocketW - 2 * Z_GLASS_CLEAR,
    glassH: pocketH - 2 * Z_GLASS_CLEAR,
  };
}

/** A Z door leaf with center rails across it: the rails are cut, and its glass is split into equal panes. */
function zWithCenters(g: ZGeom, leaf: ZSash, centers: number): ZSash {
  if (centers < 1) return leaf;
  const paneH = Math.round((leaf.pocketH - centers * 2 * Z_TRANSOM_HALF) / (centers + 1));
  for (let c = 0; c < centers; c++) g.transoms.push(leaf.pocketW);
  leaf.panes = Array.from({ length: centers + 1 }, () => ({
    pocketW: leaf.pocketW, pocketH: paneH,
    glassW: leaf.pocketW - 2 * Z_GLASS_CLEAR, glassH: paneH - 2 * Z_GLASS_CLEAR,
  }));
  return leaf;
}

/** A fixed glass panel filling an opening directly (no shutter). */
function zMakeFixed(kind: ZFixed["kind"], openW: Um, openH: Um): ZFixed {
  return {
    kind, pocketW: openW, pocketH: openH,
    glassW: openW - 2 * Z_GLASS_CLEAR,
    glassH: openH - 2 * Z_GLASS_CLEAR,
  };
}

/**
 * Full geometry for one Z-section item — the single source of truth shared
 * by expandZSectionItem (cut pieces) and estimate() (glass/panels), so the
 * two can never drift. Handles all four situations:
 *   • door      → 1 openable leaf, no mullion (½" / +1" formula)
 *   • openable  → N side-by-side sashes + (N−1) vertical mullions
 *   • fixed     → 1 fixed glass panel, no shutter (glass in the outer frame)
 *   • combo     → top fixed panel + horizontal transom + bottom openable
 *                 (N sashes + mullions), the classic "upar fix, neeche khule"
 */
export function zGeometry(item: JobItem): ZGeom {
  const g = zStandard(item), cut = zCutOf(item);
  if (!cut) return g;
  return {
    ...g,
    sashes: g.sashes.map((s) => ({ ...s, glassW: s.glassW + cut.glassW, glassH: s.glassH + cut.glassH })),
    fixed: g.fixed.map((f) => ({ ...f, glassW: f.glassW + cut.fixedW, glassH: f.glassH + cut.fixedH })),
  };
}

/** The shop's own Z cuts, kept with the window when it was made (lib/studio/z-cuts). */
function zCutOf(item: JobItem): ZCut | undefined {
  if (!item.meta.zCut) return undefined;
  // fixed in the middle: half the shutters stand on each side
  const n = item.meta.zLayout === "combo" && item.meta.zComboDir === "center" ? Math.round(item.shutters.length / 2) : item.shutters.length;
  try { return (JSON.parse(item.meta.zCut) as ZCut[])[Math.min(4, Math.max(1, n)) - 1]; } catch { return undefined; }
}

/** FabriQ's own Z geometry. */
function zStandard(item: JobItem): ZGeom {
  const family = zSizeFamily(item);
  const { outer, pipe, center } = zSectionIds(family);
  const isDoor = item.meta.zDoor === "yes";
  const layout = zLayout(item);

  const openW = item.width - 2 * Z_FACE;
  const openH = item.height - 2 * Z_FACE;

  const g: ZGeom = {
    outer, pipe, center,
    outerW: item.width, outerH: item.height,
    mullions: [], transoms: [], sashes: [], fixed: [],
  };

  if (layout === "fixed") {
    const kind = item.shutters[0]?.kind ?? "glass";
    g.fixed.push(zMakeFixed(kind, openW, openH));
    return g;
  }

  if (layout === "grid") {
    // Verticals run the full inner height; horizontals are cut between them,
    // one per bay — the same crossing rule as the SP/DP partition.
    const L = zGridLayout(item);
    for (let b = 0; b < L.bays - 1; b++) g.mullions.push(openH);
    for (let b = 0; b < L.bays; b++) for (let r = 0; r < L.glassRows - 1; r++) g.transoms.push(L.cellW);
    for (let i = 0; i < L.bays * L.glassRows; i++) g.fixed.push(zMakeFixed("glass", L.cellW, L.glassRowH));
    if (L.hasDoor) {
      // The jamb: a Z center from the top outer to the floor. The doorway has
      // no outer across its foot, so the door opening runs from the top outer
      // down to the floor, and the leaf is cut to it like a Z-section door.
      const col = doorColumn(item, Z_FACE, 2 * Z_TRANSOM_HALF);
      g.mullions.push(item.height - Z_FACE);
      g.sashes.push(zWithCenters(g, zMakeSash("glass", L.doorW, col.openH, true), L.doorRails));
      if (col.topH > 0) {
        // a Z center over the door, fixed glass above it
        g.transoms.push(L.doorW);
        g.fixed.push(zMakeFixed("glass", L.doorW, col.topH));
      }
      g.outerBottom = item.width - L.doorW - Z_FACE;
    }
    return g;
  }

  if (layout === "combo" || layout === "row") {
    const fixedFill = item.meta.zFixedFill === "jali" ? "jali"
      : item.meta.zFixedFill === "sheet" ? "sheet" : "glass";
    // "row" is the general case: an explicit, arbitrary-length panel
    // sequence (meta.zPanels) along an explicit axis (meta.zAxis) — used by
    // the manual wizard's panel builder. "combo" is the older, simpler
    // top/side/both question asked by the guided flow and Copilot; it is
    // translated into the exact same panel-row shape so one formula (below)
    // computes both instead of two formulas that could quietly drift apart.
    const { axis, panels } = layout === "row"
      ? { axis: (item.meta.zAxis === "rows" ? "rows" : "cols") as "cols" | "rows", panels: parseZPanels(item.meta.zPanels) }
      : legacyComboPanels(item);
    applyZRowPanels(g, axis, panels, item, fixedFill);
    return g;
  }

  // openable (windows) or door
  const sashes = isDoor
    ? [item.shutters[0] ?? { kind: "glass" as const }]
    : (item.shutters.length ? item.shutters : [{ kind: "glass" as const }]);
  const n = sashes.length;
  // Every mullion takes half its face from each sash beside it, so a sash
  // only climbs its 5 mm onto the mullion — splitting the raw opening evenly
  // let two sashes each lap 25 mm onto a 40 mm mullion and hit each other.
  const sashOpenW = n > 1 ? Math.round((openW - (n - 1) * 2 * Z_TRANSOM_HALF) / n) : openW;
  if (!isDoor) for (let m = 0; m < n - 1; m++) g.mullions.push(openH);
  sashes.forEach((sh) => g.sashes.push(zMakeSash(sh.kind, sashOpenW, openH, isDoor)));
  // A Z door's center rails: Z center pieces across the leaf, inside its
  // Z-pipe frame, splitting the glass into equal panes top to bottom. Each
  // center takes half its face from the pane on either side, like a transom.
  if (isDoor) zWithCenters(g, g.sashes[0], Math.max(0, Math.min(4, parseInt(item.meta.zDoorCenters ?? "0", 10) || 0)));
  return g;
}

function frameSections(item: JobItem): { top: string; bottom: string } {
  return item.system === "normal_3t"
    ? { top: "3t_top", bottom: "3t_bottom" }
    : { top: "2t_top", bottom: "2t_bottom" };
}

/**
 * Shutter width = window width ÷ 2, ALWAYS — regardless of shutter/track
 * count (fabricator-confirmed, 2026-07-27, cross-checked against a real
 * 3-track job). This is why a sliding window only ever opens ~50%: each
 * shutter is sized to cover half the frame so one can slide fully behind
 * the other(s); extra tracks just give room to park more shutters, they
 * don't shrink shutter width.
 */
/**
 * Sliding shutter width — the same rule worldwide (Indian, Pakistani,
 * Nigerian videos 2026-11-08): bearing = (W − K) ÷ N, where N is the number
 * of shutters that SHARE the width and K is a per-system constant for that N.
 * Only used when the shop picks "equal share" (meta.shutterSplit = "equal");
 * the default is W/2 for every shutter. Only glass shutters share the width;
 * a jali covers one glass shutter's opening, so GJ, GGJ and GGJJ stay at W/2.
 * N = 3 or 4 only when that many glass shutters run side by side (GGG, GGGG).
 *   Normal 18mm (Aluminium center point): K₂ = 6¼" (≡ W/2 − 80mm, unchanged),
 *     K₃ = 7½", K₄ = 11"; shutter width = bearing + 80mm (handle + interlock).
 *   Domal 27×65 (Ramhans, SMART ALUMINIUM ×2): N=2 W/2 (founder job),
 *     N=3 (W + 1⅝") ÷ 3, N=4 (W + 4") ÷ 4.
 */
export function slidingShutterW(item: JobItem): Um {
  // Shop preference (founder 2026-11-08): most keep every shutter at W/2
  // (window opens 50%); some share the width equally (opens ~66% / 75%).
  // Default stays W/2; "equal" is opt-in via meta.shutterSplit.
  if (item.meta.shutterSplit !== "equal") return Math.round(item.width / 2);
  const glass = item.shutters.filter((s) => s.kind !== "jali").length;
  const n = Math.min(4, Math.max(2, glass));
  if (n === 2) return Math.round(item.width / 2);
  if (item.system === "domal") {
    return Math.round((item.width + (n === 3 ? inches(1.625) : inches(4))) / n);
  }
  const k = n === 3 ? inches(7.5) : inches(11);
  return Math.round((item.width - k) / n) + DEFAULTS.bearingDeduction;
}

export function shutterSize(item: JobItem, d: { shutterHeightDeduction: Um }) {
  const shutterW = slidingShutterW(item);
  // a fixed top (Domal or normal sliding) leaves the shutters the zone below it
  const shutterH = domalFix(item).slidingH - d.shutterHeightDeduction;
  return { shutterW, shutterH };
}

/** Domal and Z frames and shutters are joined at 45° — the cutting sheet says so, as the
 *  same systems do in the Studio (the lengths are already the long-point lengths). */
function mitred(pieces: CutPiece[], sections: RegExp): CutPiece[] {
  return pieces.map((p) => (sections.test(p.sectionId) && !p.angle ? { ...p, angle: 45 as const } : p));
}

/** Expand one item (×qty) into cut pieces */
export function expandItem(item: JobItem): CutPiece[] {
  if (item.system === "studio") return studioResult(item).r.pieces;
  if (item.system === "domal") return mitred(expandDomalItem(item), /^domal_(frame|frame_2t|glass_shutter|jali_shutter)$/);
  if (item.system === "door_single") return expandDoorItem(item);
  if (item.system === "partition") return expandPartitionItem(item);
  if (item.system === "z_section") return mitred(expandZSectionItem(item), /^z_(outer|pipe)_/);
  return expandNormalItem(item);
}

/** Normal 18 shutter set: 1½″ × ¾″ (40 × 18, default) or 2½″ × ¾″ (60 × 19). The
 *  2½″ pieces are 20 mm wider each: the bearing fits between a 60 handle and a 60
 *  interlock, and the glass loses 20 mm more on each side (founder 2026-11-14). */
export function normalSet(item: JobItem) {
  const big = item.meta.shutterSection === "60";
  return {
    handle: big ? "handle_60" : "handle_std",
    interlock: big ? "interlock_60" : "interlock",
    bearing: big ? "bearing_60" : "bearing",
    extra: big ? mm(40) : 0,
  };
}

function expandNormalItem(item: JobItem): CutPiece[] {
  const pieces: CutPiece[] = [];
  const { top, bottom } = frameSections(item);
  const { shutterW, shutterH } = shutterSize(item, DEFAULTS);
  const set = normalSet(item);
  // 45° shutter (founder 2026-11-17): handle pipe top and bottom, full shutter width, mitred
  const sash45 = item.meta.sash === "45";
  const bearingLen = sash45 ? shutterW : shutterW - DEFAULTS.bearingDeduction - set.extra;
  const sa: 90 | 45 = sash45 ? 45 : 90;

  for (let q = 0; q < item.qty; q++) {
    const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    const push = (sectionId: string, length: Um, role: string) =>
      pieces.push({
        sectionId, length, itemId: wId, role,
        label: `${wId} ${sizeLabel} — ${role}`,
      });

    // Frame: top + 2 sides from top-section, bottom separate. With a fixed
    // top (built like Domal, founder-confirmed): the sliding frame runs the
    // sliding zone only, and the band above is a full SP frame (top, bottom,
    // 2 sides) on the frame top, its glass held by a glazing clip all round.
    const fx = domalFix(item);
    // 90° frame (founder 2026-11-08; Aluminium center point ×3): the sides run
    // full height and the top and bottom tracks fit BETWEEN them, sitting in
    // the sides' 9mm lips — so each track is cut W − 6 sut (19mm).
    // 45° (founder 2026-11-17: some shops mitre the Normal frame): all four
    // pieces run full length, the corners cut at 45°.
    const mitre = item.meta.joint === "45";
    const sideH = fx.hasFix ? fx.slidingH : item.height;
    const trackW = mitre ? item.width : item.width - NORMAL_TRACK_DEDUCTION;
    const fa: 90 | 45 = mitre ? 45 : 90;
    pieces.push({ sectionId: top, length: trackW, itemId: wId, role: "Top", label: `${wId} ${sizeLabel} — Top`, angle: fa });
    pieces.push({ sectionId: top, length: sideH, itemId: wId, role: "Left Side", label: `${wId} ${sizeLabel} — Left Side`, angle: fa });
    pieces.push({ sectionId: top, length: sideH, itemId: wId, role: "Right Side", label: `${wId} ${sizeLabel} — Right Side`, angle: fa });
    pieces.push({ sectionId: bottom, length: trackW, itemId: wId, role: "Bottom", label: `${wId} ${sizeLabel} — Bottom`, angle: fa });
    if (fx.hasFix) for (const [sec, len, role] of fixTopPieces(item.width, fx)) push(sec, len, role);

    // Shutters — Normal Sliding: glass aur jali dono mein same sections
    item.shutters.forEach((sh, i) => {
      const sn = `S${i + 1}`;
      const tag = sh.kind === "jali" ? " (Mesh)" : "";
      const sp = (sectionId: string, length: Um, role: string) =>
        pieces.push({ sectionId, length, itemId: wId, role, label: `${wId} ${sizeLabel} — ${role}`, angle: sa });
      // three glass sharing the width: the middle one meets a shutter on both sides (see hooksBothSides)
      if (hooksBothSides({ mode: item.meta.shutterSplit ?? "half" }, item.shutters.map((x) => (x.kind === "jali" ? "J" : "G")).join(""), i)) sp(set.interlock, shutterH, `${sn} Interlock 2${tag}`);
      else sp(set.handle, shutterH, `${sn} Handle${tag}`);
      sp(set.interlock, shutterH, `${sn} Interlock${tag}`);
      sp(sash45 ? set.handle : set.bearing, bearingLen, `${sn} ${sash45 ? "Shutter" : "Bearing"} Top${tag}`);
      sp(sash45 ? set.handle : set.bearing, bearingLen, `${sn} ${sash45 ? "Shutter" : "Bearing"} Bottom${tag}`);
    });
  }
  return pieces;
}

/**
 * Domal 27/29mm: whole shutter is a 4-side mini-frame from ONE profile
 * (glass shutter = 2046, jali shutter = 2081) — no separate handle/
 * interlock/bearing roles like Normal Sliding. A single interlock strip
 * pair (2091) is cut to shutter height at every meeting of two GLASS
 * shutters — jali shutters don't take an interlock (founder-confirmed
 * 2026-07-27 and again 2026-11-08).
 */
function expandDomalItem(item: JobItem): CutPiece[] {
  const pieces: CutPiece[] = [];
  const fx = domalFix(item);
  // Sliding shutter: width from slidingShutterW (W/2 unless 3–4 glass
  // shutters share the width); height = (sliding-zone height) − Domal deduction.
  const shutterW = slidingShutterW(item);
  const shutterH = fx.slidingH - DOMAL_DEFAULTS.shutterHeightDeduction;

  for (let q = 0; q < item.qty; q++) {
    const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    const push = (sectionId: string, length: Um, role: string) =>
      pieces.push({
        sectionId, length, itemId: wId, role,
        label: `${wId} ${sizeLabel} — ${role}`,
      });

    // Outer frame (Domal track). With a fixed top, the left/right verticals
    // only run the sliding-zone height; the fixed band above uses SP pipe.
    // A 2-track window uses 2051 (two legs); 3 tracks and up use 2062 (three
    // legs). Decided by the tracks chosen, not the shutter count (3T may carry 2).
    const sideH = fx.hasFix ? fx.slidingH : item.height;
    const tracks = parseInt(item.meta.tracks ?? "", 10) || item.shutters.length;
    const frameSec = tracks <= 2 ? "domal_frame_2t" : "domal_frame";
    push(frameSec, item.width, "Frame Top");
    push(frameSec, sideH, "Frame Left");
    push(frameSec, sideH, "Frame Right");
    push(frameSec, item.width, "Frame Bottom");

    // Fixed top band (optional): a full SP frame (top, bottom, 2 sides) sitting
    // on the Domal frame top — the clip cannot hold on the Domal frame, so the
    // band has its own SP bottom (founder-confirmed). Glazing clip on all 4 sides.
    if (fx.hasFix) for (const [sec, len, role] of fixTopPieces(item.width, fx)) push(sec, len, role);

    // Sliding shutters — each a 4-side mini-frame from one profile.
    item.shutters.forEach((sh, i) => {
      const sn = `S${i + 1}`;
      const secId = sh.kind === "jali" ? "domal_jali_shutter" : "domal_glass_shutter";
      const tag = sh.kind === "jali" ? " (Mesh)" : "";
      push(secId, shutterW, `${sn} Shutter Top${tag}`);
      push(secId, shutterW, `${sn} Shutter Bottom${tag}`);
      push(secId, shutterH, `${sn} Shutter Left${tag}`);
      push(secId, shutterH, `${sn} Shutter Right${tag}`);
    });

    // Interlock patti (male+female pair) only where two GLASS shutters meet —
    // jali shutters never take one (founder-confirmed again 2026-11-08). Each
    // glass–glass meeting = 2 strips cut to shutter height: GG=2, GGG=4,
    // GGJ=2, GJ=0. (All-glass counts match the 2026-08-04 video: 2T=2, 3T=4.)
    const glassShutters = item.shutters.filter((sh) => sh.kind !== "jali").length;
    const meetings = Math.max(0, glassShutters - 1);
    for (let k = 0; k < 2 * meetings; k++) {
      push("domal_interlock", shutterH, `Interlock ${k + 1}`);
    }
  }
  return pieces;
}

/** palla size key, default "60" (Moulding Handle 63×25) */
function pallaKey(p: string | undefined): PallaKey {
  return p === "75" || p === "50" ? p : "60";
}

/**
 * Door (single, hinged): chokhat (3-side frame, optional) + palla (outer leaf,
 * one profile all 4 sides) + N center rails (same size class as palla,
 * different double-grooved die) dividing the leaf into N+1 zones, each
 * filled with sheet or jali (both fitted with rubber gasket).
 */
function expandDoorItem(item: JobItem): CutPiece[] {
  const pieces: CutPiece[] = [];
  const key = pallaKey(item.meta.palla);
  const pallaSection = `door_palla_${key}`;
  const centerSection = `door_center_${key}`;
  const frame = doorFrameOf(item);
  const d = doorGeometry(item);

  for (let q = 0; q < item.qty; q++) {
    const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    const push = (sectionId: string, length: Um, role: string, angle?: 90 | 45) =>
      pieces.push({
        sectionId, length, itemId: wId, role, angle,
        label: `${wId} ${sizeLabel} — ${role}`,
      });

    if (frame) {
      // the stepped frame is mitred at its two top corners, so all three run full length (the
      // thick-frame and the 2″×1″ frame videos both cut it at 45°)
      push(frame.section, item.width, "Frame Top", 45);
      push(frame.section, item.height, "Frame Left", 45);
      push(frame.section, item.height, "Frame Right", 45);
      // no bottom: a chokhat goes on 3 sides only — a rail across the
      // doorway trips people (fabricator-confirmed 2026-11-08)
    }

    const a = leafAngle(item), topW = a === 45 ? d.leafW : d.railW;
    push(pallaSection, topW, "Shutter Top", a);
    push(pallaSection, topW, "Shutter Bottom", a);
    push(pallaSection, d.leafH, "Shutter Left", a);
    push(pallaSection, d.leafH, "Shutter Right", a);

    for (let r = 0; r < d.rails; r++) {
      push(centerSection, d.railW, `Center Rail ${r + 1}`);
    }
  }
  return pieces;
}

/**
 * Partition (fixed, office-style): SP (Single Partition, 17003) forms the
 * outer 4-side frame. DP (Double Partition, 17502) forms N horizontal
 * dividers splitting the frame into N+1 zones, each filled with sheet or
 * glass (fabricator-confirmed 2026-07-28), further split by vertical DP
 * dividers within each zone (see column-split functions above), and held
 * by a Glazing Clip running each panel's perimeter (like wool pile, not a
 * bar section).
 */
// ---- Partition geometry (SP/DP grid, optional door, sheet+glass bands) ----
// Founder + video verified (2026-08-04):
//  • SP (Single Partition, 1 groove) = outer frame — wall/door sides, flat
//    against the wall; clip on its ONE panel-facing groove.
//  • DP (Double Partition, 2 grooves) = internal dividers (vertical + horizontal)
//    with a panel each side; clip on BOTH grooves (×2 length).
//  • Panel (glass/sheet) = clear opening − 4 sut (½"). Bottom rail = width − 3".
//  • Door (optional) reserves a column: DP jamb + a leaf (reuses the single-door
//    palla profile) with one middle rail; the door leaf takes no glazing clip.
//  • Dividers are placed from the user's chosen bay width (drawing-driven) and a
//    ≤4ft structural row limit — so no glass pane is oversized/heavy.
const PART_FACE = mm(38.1); // SP/DP 1.5" sight-line face

interface PartPanel { kind: "glass" | "sheet"; w: Um; h: Um; }
/** clips: the glazing-clip pieces this member carries — one per panel edge it
 *  borders. Clip is cut panel by panel (a crossing member or a door breaks the
 *  groove), so it never needs a run longer than one cell, however long the
 *  partition: one full-length clip used to exceed the 12' clip bar at 13 ft. */
interface PartPiece { section: string; length: Um; role: string; clips: Um[]; angle?: 90 | 45 }

/**
 * Split a run that is longer than one pipe into pieces that each fit, putting
 * every joint on a divider so it is supported. `joints` are the candidate
 * positions measured from the run's start. Returns null if no divider falls
 * within reach — the caller then leaves it whole and the cut list refuses it.
 */
function splitRun(total: Um, joints: Um[], maxLen: Um): Um[] | null {
  if (total <= maxLen) return [total];
  const cands = joints.filter((j) => j > 0 && j < total).sort((a, b) => b - a);
  const out: Um[] = [];
  let start = 0;
  while (total - start > maxLen) {
    const next = cands.find((j) => j > start && j - start <= maxLen);
    if (next === undefined) return null;
    out.push(next - start);
    start = next;
  }
  out.push(total - start);
  return out;
}
/** The grid the cut list is built from — exported so the drawing shows the
 *  very same bays and rows instead of re-deriving (and disagreeing with) them. */
export interface PartLayout {
  hasDoor: boolean; doorW: Um; fieldW: Um; innerH: Um; face: Um;
  /** Fixed glass above the door (its pocket height), when the partition is
   *  taller than the door; 0 = the door runs the full height. */
  doorTopH: Um;
  /** center rails across the door's leaf */
  doorRails: number;
  bays: number; cellW: Um; sheetH: Um; glassRows: number; glassRowH: Um;
}
interface PartGeom { pieces: PartPiece[]; panels: PartPanel[]; layout: PartLayout }

export function partitionGeometry(item: JobItem): PartGeom {
  const hasDoor = item.meta.partDoor === "yes";
  const doorW = hasDoor ? mm((parseFloat(item.meta.partDoorW ?? "3") || 3) * 304.8) : 0;
  const door = doorColumn(item, PART_FACE, PART_FACE);
  const sheetFt = Math.max(0, parseFloat(item.meta.partSheetFt ?? "0") || 0);
  const bayFt = Math.max(1, parseFloat(item.meta.partBayFt ?? "2.5") || 2.5);
  const rowFt = Math.max(1, parseFloat(item.meta.partRowFt ?? "3.5") || 3.5);

  const face = PART_FACE;
  const clear = PARTITION_DEFAULTS.panelClearance;
  const innerH = item.height - 2 * face;

  const pieces: PartPiece[] = [];
  const panels: PartPanel[] = [];
  const P = (section: string, length: Um, role: string, clips: Um[] = [], angle?: 90 | 45) =>
    pieces.push({ section, length, role, clips, angle });
  const maxLen = feet(getSection("partition_frame").barLengthFt ?? 16);
  /** A member that may be longer than a pipe: joined on a divider when it is. */
  const RUN = (section: string, total: Um, role: string, joints: Um[], clips: Um[]) => {
    const parts = splitRun(total, joints, maxLen) ?? [total];
    parts.forEach((len, i) =>
      P(section, len, parts.length > 1 ? `${role} (part ${i + 1} of ${parts.length})` : role, i === 0 ? clips : []));
  };
  const times = (arr: Um[], m: number) => Array.from({ length: m }).flatMap(() => arr);

  // The field is what is left for glass/sheet once the outer SP and the
  // optional door column (DP jamb + door width) are taken out.
  const fieldW = item.width - 2 * face - (hasDoor ? doorW + face : 0);

  // Vertical bays across the field (from the chosen bay width). Each bay's
  // clear width shares the DP faces between them — n bays have n−1 DPs.
  const bays = Math.max(1, Math.round(toFeet(fieldW) / bayFt));
  const cellW = (fieldW - (bays - 1) * face) / bays;

  // Horizontal bands: bottom sheet (optional) + glass rows above.
  const sheetH = sheetFt > 0 ? mm(sheetFt * 304.8) : 0;
  const glassBandH = innerH - (sheetFt > 0 ? sheetH + face : 0);
  const glassRows = Math.max(1, Math.round(toFeet(glassBandH) / rowFt));
  const glassRowH = (glassBandH - (glassRows - 1) * face) / glassRows;
  // The panel edges each member borders — the clip is cut to these.
  const rowCells: Um[] = [...(sheetFt > 0 ? [sheetH] : []), ...Array<Um>(glassRows).fill(glassRowH)];
  const colCells: Um[] = Array<Um>(bays).fill(cellW);

  // Where a long run may be joined: on the centre of a divider.
  // x from the outer left edge; y from the outer top edge.
  const dpX = Array.from({ length: bays - 1 }, (_, i) => face + (i + 1) * (cellW + face) - face / 2);
  const jambX = hasDoor ? [face + fieldW + face / 2] : [];
  const hY = [
    ...Array.from({ length: glassRows - 1 }, (_, r) => face + (r + 1) * (glassRowH + face) - face / 2),
    ...(sheetFt > 0 ? [face + glassBandH + face / 2] : []),
  ];

  // Outer SP frame, 90° (founder 2026-11-08; Amar Aluminum point ×3, SMART
  // ALUMINIUM): the top runs the full width; every vertical — the two SP
  // sides, each DP and the door jamb — hangs under it at H − one face and
  // stands on the floor; the bottom is cut per bay BETWEEN the verticals and
  // stops at the door jamb (nobody puts a rail across a doorway).
  const topClip = door.topH > 0 ? [door.topH] : [];
  const vertH = item.height - face;
  const vertJ = hY.map((y) => y - face);
  RUN("partition_frame", item.width, "SP Top", [...dpX, ...jambX], [...colCells, ...(door.topH > 0 ? [doorW] : [])]);
  for (let b = 0; b < bays; b++) P("partition_frame", cellW, bays > 1 ? `SP Bottom (bay ${b + 1})` : "SP Bottom", [cellW]);
  RUN("partition_frame", vertH, "SP Left", vertJ, rowCells);
  // Beside a door the right SP borders the door leaf, which takes no clip —
  // only the glass above the door, when there is some.
  RUN("partition_frame", vertH, "SP Right", vertJ, hasDoor ? topClip : rowCells);

  if (hasDoor) {
    // DP jamb: glass on one side, the door on the other — one clip (and the
    // glass above the door on the door side).
    RUN("partition_divider", vertH, "DP Door-jamb", vertJ, [...rowCells, ...topClip]);
    if (door.topH > 0) {
      // Door head: a DP across the door column, glass above, the door below.
      P("partition_divider", doorW, "DP Door-head", [doorW]);
      panels.push({ kind: "glass", w: doorW - clear, h: door.topH - clear });
    }
    // Door leaf, built like the standalone door: stiles full height, rails fitted BETWEEN the
    // stiles. Its pipe and its center rails are asked (a shop, 2027-01-01: "door me bhi middle
    // dena hai, uska option kahan hai").
    // Standard gaps (founder 2026-11-08; SMART ALUMINIUM partition-door video:
    // "हाइट में केवल 3 सूत … चौड़ाई में केवल 2 सूत"): the leaf is the clear door
    // opening (floor to the SP or door head above) less 3 sut in height and
    // 2 sut in width. It used to take a whole face + ¾" off the height (~2" short).
    const key = pallaKey(item.meta.partDoorPalla);
    const d = doorLeaf(doorW - LEAF_GAP.w, door.openH - LEAF_GAP.h, key, partDoorRails(item));
    const a = leafAngle(item), topW = a === 45 ? d.leafW : d.railW;
    P(`door_palla_${key}`, topW, "Door Top", [], a);
    P(`door_palla_${key}`, topW, "Door Bottom", [], a);
    P(`door_palla_${key}`, d.leafH, "Door Left", [], a);
    P(`door_palla_${key}`, d.leafH, "Door Right", [], a);
    for (let r = 0; r < d.rails; r++) P(`door_center_${key}`, d.railW, d.rails > 1 ? `Door Middle ${r + 1}` : "Door Middle");
    // Its panels: glass on top, sheet below (founder-confirmed 2026-10-28: "upar glass niche
    // sheet"); with no center rail the one panel is glass.
    for (let r = 0; r <= d.rails; r++) panels.push({ kind: r ? "sheet" : "glass", w: d.panelW, h: d.panelH });
  }

  // Verticals run full height; horizontals are cut BETWEEN them, one piece
  // per bay — both running full length would put two profiles in one crossing.
  for (let i = 0; i < bays - 1; i++) {
    RUN("partition_divider", vertH, `DP Vertical ${i + 1}`, vertJ, times(rowCells, 2));
  }
  for (let b = 0; b < bays; b++) {
    const bay = bays > 1 ? ` (bay ${b + 1})` : "";
    if (sheetFt > 0) P("partition_divider", cellW, `DP Sheet-line${bay}`, [cellW, cellW]);
    for (let r = 0; r < glassRows - 1; r++) P("partition_divider", cellW, `DP Glass-row ${r + 1}${bay}`, [cellW, cellW]);
  }

  // Panels per bay — a sheet cell (if any) + the glass rows.
  for (let b = 0; b < bays; b++) {
    if (sheetFt > 0) panels.push({ kind: "sheet", w: cellW - clear, h: sheetH - clear });
    for (let r = 0; r < glassRows; r++) panels.push({ kind: "glass", w: cellW - clear, h: glassRowH - clear });
  }
  return {
    pieces, panels,
    layout: { hasDoor, doorW, fieldW, innerH, face, bays, cellW, sheetH, glassRows, glassRowH, doorTopH: door.topH, doorRails: hasDoor ? partDoorRails(item) : 0 },
  };
}

function expandPartitionItem(item: JobItem): CutPiece[] {
  const pieces: CutPiece[] = [];
  const g = partitionGeometry(item);

  for (let q = 0; q < item.qty; q++) {
    const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    for (const pc of g.pieces) {
      pieces.push({ sectionId: pc.section, length: pc.length, itemId: wId, role: pc.role, angle: pc.angle,
        label: `${wId} ${sizeLabel} — ${pc.role}` });
      // Glazing clip, one piece per panel edge this member borders (SP = one
      // side, DP = both). The "(part n of m)" of a joined member is dropped.
      const clipRole = `${pc.role.replace(/ \(part \d+ of \d+\)$/, "")} Clip`;
      for (const len of pc.clips) {
        pieces.push({ sectionId: "glazing_clip", length: len, itemId: wId, role: clipRole,
          label: `${wId} ${sizeLabel} — ${clipRole}` });
      }
    }
  }
  return pieces;
}

/**
 * Z-section (hinge-openable). Outer frame (4 sides, raw wall-opening size —
 * mounted flush) + horizontal transoms + vertical mullions (z_center) + one
 * Z-pipe shutter frame per openable sash (CUT LARGER — climbs over the frame)
 * + a glazing clip running the full 4-side perimeter of every GLASS panel
 * only. All sizing comes from zGeometry() so pieces and glass never drift.
 * Works for both the small (light 40×40) and big (heavy 40×55/70) families.
 */
function expandZSectionItem(item: JobItem): CutPiece[] {
  const pieces: CutPiece[] = [];
  const cut = zCutOf(item);
  /** how much longer or shorter the shop cuts this piece: "S1 Shutter Top" → its "Shutter Top" */
  const own = (role: string): Um => {
    if (!cut) return 0;
    const name = role.replace(/^(S|Fix)\d*\s+/, "").replace(/\s*\(.*\)$/, "").replace(/^Mullion \d+$/, "Mullion");
    return (/^Fix/.test(role) ? cut.fixedClip : cut.piece)[name] ?? 0;
  };
  const g = zGeometry(item);

  for (let q = 0; q < item.qty; q++) {
    const wId = `${item.id}${item.qty > 1 ? `.${q + 1}` : ""}`;
    const sizeLabel = `${formatFtInSut(item.width)}×${formatFtInSut(item.height)}`;
    const push = (sectionId: string, length: Um, role: string) =>
      pieces.push({
        sectionId, length: length + own(role), itemId: wId, role,
        label: `${wId} ${sizeLabel} — ${role}`,
      });
    // Clip = 4 sides of a glass pocket (glass panels only).
    const pushClip = (w: Um, h: Um, tag: string) => {
      push("z_clip", w, `${tag} Clip Top`);
      push("z_clip", w, `${tag} Clip Bottom`);
      push("z_clip", h, `${tag} Clip Left`);
      push("z_clip", h, `${tag} Clip Right`);
    };

    push(g.outer, item.width, "Outer Top");
    push(g.outer, g.outerBottom ?? item.width, "Outer Bottom");
    push(g.outer, item.height, "Outer Left");
    push(g.outer, item.height, "Outer Right");

    g.transoms.forEach((len, i) => push(g.center, len, `Transom ${i + 1}`));
    g.mullions.forEach((len, i) => push(g.center, len, `Mullion ${i + 1}`));

    // Fixed panels — no shutter; glass sits in the frame/transom + clip.
    g.fixed.forEach((f, i) => {
      const tag = g.fixed.length > 1 ? `Fix${i + 1}` : "Fix";
      if (f.kind === "glass") pushClip(f.pocketW, f.pocketH, tag);
    });

    // Openable sashes — Z-pipe shutter frame (+ clip if glass).
    g.sashes.forEach((s, i) => {
      const sn = `S${i + 1}`;
      const kindTag = s.kind === "jali" ? " (Mesh)" : s.kind === "sheet" ? " (Sheet)" : "";
      push(g.pipe, s.shW, `${sn} Shutter Top${kindTag}`);
      push(g.pipe, s.shW, `${sn} Shutter Bottom${kindTag}`);
      push(g.pipe, s.shH, `${sn} Shutter Left${kindTag}`);
      push(g.pipe, s.shH, `${sn} Shutter Right${kindTag}`);
      if (s.kind === "glass") {
        if (s.panes) s.panes.forEach((p, k) => pushClip(p.pocketW, p.pocketH, `${sn} Pane ${k + 1}`));
        else pushClip(s.pocketW, s.pocketH, sn);
      }
    });
  }
  return pieces;
}

/**
 * A layout that cannot exist — fixed panels wider than the opening, a fixed or
 * sheet band taller than it. The formulas then produce zero or negative cut
 * lengths and pane sizes, which used to print straight onto the cutting sheet
 * and the glass order. Refuse instead, naming the opening and the part.
 */
export class ImpossibleLayoutError extends Error {
  constructor(public itemId: string, public part: string, public size: Um) {
    super(`Impossible layout: ${itemId} ${part} ${size}`);
    this.name = "ImpossibleLayoutError";
  }
}

/** A leftover at least this long is kept for the next job, not scrapped. */
export const KEEP_OFFCUT: Um = feet(2);

/** `count`: only what the job is made of (pieces, glass, hardware), no pipes packed: the packing is
 *  nearly all of the work, and the hardware page or a menu does not need it. */
export function estimate(items: JobItem[], count = false): MaterialList {
  const pieces = items.flatMap((it) => expandItem(it));
  for (const p of pieces) if (!(p.length > 0)) throw new ImpossibleLayoutError(p.itemId.replace(/\.\d+$/, ""), p.role, p.length);
  if (count) for (const p of pieces) { const bar = feet(getSection(p.sectionId).barLengthFt ?? 16); if (p.length > bar) throw new PieceTooLongError(p, bar); }
  const bars = count ? [] : packAllSections(pieces);
  const sections = summarize(bars);

  // Glass / mesh / sheet
  const glass: GlassPanel[] = [];
  const mesh: GlassPanel[] = [];
  const sheet: GlassPanel[] = [];
  let meshSplineFt = 0;
  let sheetSplineFt = 0;
  let woolpileFt = 0;
  let rollers = 0, locks = 0, cleats = 0, hinges = 0;
  const studioHw = new Map<string, { formula: string; qty: number; unit: string }>();

  for (const item of items) {
    if (item.system === "studio") {
      const { r } = studioResult(item);
      for (const p of r.panels) {
        const target = p.kind === "sheet" ? sheet : p.kind === "jali" ? mesh : glass;
        target.push({ itemId: item.id, width: p.w, height: p.h, count: p.count });
        if (p.kind === "jali") meshSplineFt += 2 * (toFeet(p.w) + toFeet(p.h)) * p.count;
        if (p.kind === "sheet") sheetSplineFt += 2 * (toFeet(p.w) + toFeet(p.h)) * p.count;
      }
      for (const x of r.hardware) {
        if (x.id === "rollers") { rollers += x.qty; continue; }
        if (x.id === "lock") { locks += x.qty; continue; }
        if (x.id === "cleats") { cleats += x.qty; continue; }
        if (x.id === "woolpile") { woolpileFt += x.qty; continue; }
        const e = studioHw.get(x.name);
        if (e) e.qty += x.qty; else studioHw.set(x.name, { formula: x.formula, qty: x.qty, unit: x.unit });
      }
      continue;
    }
    if (item.system === "door_single") {
      const zones = item.shutters.length;
      const { panelW: iW, panelH: iH } = doorGeometry(item);

      const sheetZones = item.shutters.filter((s) => s.kind === "sheet").length;
      const glassZones = item.shutters.filter((s) => s.kind === "glass").length;
      const jaliZones = zones - sheetZones - glassZones;

      if (glassZones > 0) {
        glass.push({ itemId: item.id, width: iW, height: iH, count: glassZones * item.qty });
      }
      if (sheetZones > 0) {
        sheet.push({ itemId: item.id, width: iW, height: iH, count: sheetZones * item.qty });
        sheetSplineFt += 2 * (toFeet(iW) + toFeet(iH)) * sheetZones * item.qty;
      }
      if (jaliZones > 0) {
        mesh.push({ itemId: item.id, width: iW, height: iH, count: jaliZones * item.qty });
        meshSplineFt += 2 * (toFeet(iW) + toFeet(iH)) * jaliZones * item.qty;
      }
      hinges += 3 * item.qty;
      locks += 1 * item.qty;
      continue;
    }

    if (item.system === "z_section") {
      // Hardware (friction stays, handles, locks) is intentionally OUT of the
      // Z-section deliverable (founder scope, 2026-08-03). Material list only:
      // aluminium pipes (in `pieces`), glass/jali/sheet panels, and clip.
      const g = zGeometry(item);
      const addPanel = (kind: "glass" | "jali" | "sheet", w: Um, h: Um) => {
        const target = kind === "sheet" ? sheet : kind === "jali" ? mesh : glass;
        target.push({ itemId: item.id, width: w, height: h, count: item.qty });
        if (kind === "jali") meshSplineFt += 2 * (toFeet(w) + toFeet(h)) * item.qty;
        if (kind === "sheet") sheetSplineFt += 2 * (toFeet(w) + toFeet(h)) * item.qty;
      };
      g.fixed.forEach((f) => addPanel(f.kind, f.glassW, f.glassH));
      g.sashes.forEach((s) => (s.panes ?? [s]).forEach((p) => addPanel(s.kind, p.glassW, p.glassH)));
      continue;
    }

    if (item.system === "partition") {
      // Panels come straight from the shared geometry. Glazing clip is already
      // emitted as cut pieces in expandPartitionItem (bar-packed), so there is
      // no separate clip hardware line here (avoids double-counting).
      const g = partitionGeometry(item);
      // aggregate identical panels (same kind + rounded W×H) into one line
      const groups = new Map<string, { kind: "glass" | "sheet"; w: Um; h: Um; count: number }>();
      for (const p of g.panels) {
        const key = `${p.kind}:${Math.round(p.w / 1000)}x${Math.round(p.h / 1000)}`;
        const ex = groups.get(key);
        if (ex) ex.count += item.qty;
        else groups.set(key, { kind: p.kind, w: p.w, h: p.h, count: item.qty });
      }
      for (const grp of groups.values()) {
        const target = grp.kind === "glass" ? glass : sheet;
        target.push({ itemId: item.id, width: grp.w, height: grp.h, count: grp.count });
        if (grp.kind === "sheet")
          sheetSplineFt += 2 * (toFeet(grp.w) + toFeet(grp.h)) * grp.count;
      }
      continue;
    }

    // Domal — self-contained (honours the optional fixed-top band). Sliding
    // shutters are sized to the sliding-zone height; the fixed glass (if any)
    // is added as its own panel.
    if (item.system === "domal") {
      const fx = domalFix(item);
      const n = item.shutters.length;
      const shutterW = slidingShutterW(item);
      const shutterH = fx.slidingH - DOMAL_DEFAULTS.shutterHeightDeduction;
      const gW = shutterW - DOMAL_DEFAULTS.glassDeductionW;
      const gH = shutterH - DOMAL_DEFAULTS.glassDeductionH;
      const glassShutters = item.shutters.filter((s) => s.kind === "glass").length;
      const jaliShutters = item.shutters.filter((s) => s.kind === "jali").length;
      // Solid sheet shutter: same infill size as its glass would have been,
      // held in the same groove — it only changes what is ordered.
      const sheetShutters = item.shutters.filter((s) => s.kind === "sheet").length;

      if (glassShutters > 0)
        glass.push({ itemId: item.id, width: gW, height: gH, count: glassShutters * item.qty });
      if (jaliShutters > 0) {
        mesh.push({ itemId: item.id, width: gW, height: gH, count: jaliShutters * item.qty });
        meshSplineFt += 2 * (toFeet(gW) + toFeet(gH)) * jaliShutters * item.qty;
      }
      if (sheetShutters > 0) {
        sheet.push({ itemId: item.id, width: gW, height: gH, count: sheetShutters * item.qty });
        sheetSplineFt += 2 * (toFeet(gW) + toFeet(gH)) * sheetShutters * item.qty;
      }
      if (fx.hasFix)
        glass.push({ itemId: item.id, width: fx.fixedGlassW, height: fx.fixedGlassH, count: item.qty });

      rollers += 2 * n * item.qty;
      locks += 1 * item.qty;
      cleats += 4 * item.qty;
      woolpileFt += 2 * (toFeet(shutterH) + toFeet(shutterW)) * n * item.qty;
      continue;
    }

    // Normal Sliding (2T/3T)
    const d = DEFAULTS;
    const n = item.shutters.length;
    const { shutterW, shutterH } = shutterSize(item, d);
    const extra = normalSet(item).extra;
    const gW = shutterW - d.glassDeductionW - extra;
    // 45° shutter: the glass sits in the handle groove on all four sides, so it loses the same both ways
    const gH = shutterH - (item.meta.sash === "45" ? d.glassDeductionW : d.glassDeductionH) - extra;

    const glassShutters = item.shutters.filter((s) => s.kind === "glass").length;
    const jaliShutters = item.shutters.filter((s) => s.kind === "jali").length;
    const sheetShutters = item.shutters.filter((s) => s.kind === "sheet").length;

    if (glassShutters > 0)
      glass.push({ itemId: item.id, width: gW, height: gH, count: glassShutters * item.qty });
    if (jaliShutters > 0) {
      mesh.push({ itemId: item.id, width: gW, height: gH, count: jaliShutters * item.qty });
      meshSplineFt += 2 * (toFeet(gW) + toFeet(gH)) * jaliShutters * item.qty;
    }
    if (sheetShutters > 0) {
      sheet.push({ itemId: item.id, width: gW, height: gH, count: sheetShutters * item.qty });
      sheetSplineFt += 2 * (toFeet(gW) + toFeet(gH)) * sheetShutters * item.qty;
    }
    const fx = domalFix(item);
    if (fx.hasFix)
      glass.push({ itemId: item.id, width: fx.fixedGlassW, height: fx.fixedGlassH, count: item.qty });

    rollers += 2 * n * item.qty;
    locks += 1 * item.qty;
    cleats += 4 * item.qty;
    woolpileFt += 2 * (toFeet(shutterH) + toFeet(shutterW)) * n * item.qty;
  }

  const wastage = 1 + DEFAULTS.wastagePct / 100;
  const glassSqft = glass.reduce((a, g) => a + sqft(g.width, g.height) * g.count, 0);
  const meshSqft = mesh.reduce((a, g) => a + sqft(g.width, g.height) * g.count, 0);
  const sheetSqft = sheet.reduce((a, g) => a + sqft(g.width, g.height) * g.count, 0);

  const hardware: HardwareLine[] = [];
  if (rollers > 0) hardware.push({ name: "Rollers / Bearings", formula: "2 per shutter", qty: rollers, unit: "nos" });
  if (locks > 0) hardware.push({ name: "Lock", formula: "1 per window/door", qty: locks, unit: "nos" });
  if (cleats > 0) hardware.push({ name: "Cleats (cast)", formula: "4 per frame", qty: cleats, unit: "nos" });
  if (woolpileFt > 0)
    hardware.push({
      name: "Wool pile", formula: `2×(shutterH+shutterW)×shutters +${DEFAULTS.wastagePct}%`,
      qty: Math.ceil(woolpileFt * wastage), unit: "rft",
    });
  if (hinges > 0)
    hardware.push({ name: "Hinges", formula: "3 per door (typical)", qty: hinges, unit: "nos" });
  if (meshSplineFt > 0)
    hardware.push({
      name: "Mesh spline / rubber", formula: `mesh perimeter +${DEFAULTS.wastagePct}%`,
      qty: Math.ceil(meshSplineFt * wastage), unit: "rft",
    });
  if (sheetSplineFt > 0)
    hardware.push({
      name: "Sheet rubber gasket", formula: `sheet perimeter +${DEFAULTS.wastagePct}%`,
      qty: Math.ceil(sheetSplineFt * wastage), unit: "rft",
    });
  for (const [name, x] of studioHw) hardware.push({ name, formula: x.formula, qty: x.unit === "rft" ? Math.ceil(x.qty * wastage) : x.qty, unit: x.unit });
  const bars16 = sections.reduce((a, s) => a + s.bars16, 0);
  const bars8 = sections.reduce((a, s) => a + s.bars8, 0);
  // Sum the ACTUAL stock length of each section's bars (some sections — e.g.
  // the glazing clips — ship in 12' bars, not 16', so a flat 16/8 undercounts).
  const totalPipeFt = sections.reduce((a, s) => a + s.boughtFt, 0);
  const wasteFt = sections.reduce((a, s) => a + toFeet(s.waste), 0);
  // A leftover of 2 ft or more is cut from on the next job; only the shorter
  // ends are truly lost. Telling the two apart is the difference between
  // "11% scrap" and "3% scrap, keep these six pieces".
  const keep = bars.filter((b) => b.waste >= KEEP_OFFCUT);
  const keepFt = keep.reduce((a, b) => a + toFeet(b.waste), 0);
  const scrapFt = wasteFt - keepFt;

  for (const [part, list] of [["glass", glass], ["mesh", mesh], ["sheet", sheet]] as const) {
    for (const p of list) {
      if (!(p.width > 0 && p.height > 0)) throw new ImpossibleLayoutError(p.itemId, `${part} panel`, Math.min(p.width, p.height));
    }
  }

  return {
    pieces, bars, sections, glass, glassSqft,
    mesh: { panels: mesh, sqft: meshSqft, splineFt: Math.ceil(meshSplineFt * wastage) },
    sheet: { panels: sheet, sqft: sheetSqft },
    hardware,
    totals: {
      bars16, bars8, totalPipeFt,
      wasteFt: Math.round(wasteFt * 10) / 10,
      wastePct: totalPipeFt > 0 ? Math.round((wasteFt / totalPipeFt) * 1000) / 10 : 0,
      keepPieces: keep.length,
      keepFt: Math.round(keepFt * 10) / 10,
      scrapFt: Math.round(scrapFt * 10) / 10,
      scrapPct: totalPipeFt > 0 ? Math.round((scrapFt / totalPipeFt) * 1000) / 10 : 0,
    },
  };
}
