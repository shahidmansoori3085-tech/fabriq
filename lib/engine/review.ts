/**
 * FabriQ Review Brain — deterministic checks.
 * Runs on every estimate, no AI needed. The AI layer (when an API key is
 * present) adds richer senior-fabricator commentary on top of these.
 */
import { mm, formatFtInSut } from "./units";
import type { JobItem, MaterialList, ReviewFinding, ReviewResult } from "./types";
import { DEFAULTS, DOMAL_DEFAULTS, shutterSize, zGeometry, domalFix } from "./estimator";
import { computeSizes } from "../studio/evaluate";
import { studioJobOf, systemOfItem } from "../studio/runtime";

/** A single door shutter wider than this is made as two in every shop. */
const DOOR_ONE_LEAF = mm(1219.2);
/** A sliding shutter smaller than this either way (10 inch) is a size typed wrong, or one track too many. */
const SHUTTER_SMALL = mm(254);
/** Glass longer than this (8 ft) is asked for before it is ordered. */
const GLASS_LONG = mm(2438.4);

/** Below this a hinged Z-section leaf is not something a shop actually builds —
 *  the hinge, the handle and the lock have nowhere to go. */
const Z_SASH_UNBUILDABLE = mm(330);
/** Buildable, but narrow enough to be worth a second look before cutting. */
const Z_SASH_AWKWARD = mm(450);

export function reviewEstimate(items: JobItem[], list: MaterialList): ReviewResult {
  const findings: ReviewFinding[] = [];
  let confidence = 98;
  /** Openable Z-section leaves across the whole job — hardware for these is
   *  ordered outside this list, and this count is what the shop buys against. */
  let zLeaves = 0;

  for (const item of items) {
    if (item.type === "door" && item.width > DOOR_ONE_LEAF) {
      findings.push({
        severity: "warning",
        category: "system-choice",
        message: `${item.id}: this door is ${formatFtInSut(item.width)} wide and the list is for one shutter. FabriQ does not make a two-shutter door yet.`,
      });
      confidence -= 6;
    }
    const long = list.glass.find((g) => g.itemId === item.id && Math.max(g.width, g.height) > GLASS_LONG);
    if (long) {
      findings.push({
        severity: "warning",
        category: "glass-size",
        message: `${item.id}: one glass is ${formatFtInSut(long.width)}×${formatFtInSut(long.height)}. Ask your glass shop if it comes in one piece.`,
      });
      confidence -= 4;
    }

    if (item.system === "door_single") {
      findings.push({
        severity: "suggestion",
        category: "section-verify",
        message: `${item.id}: the catalogue code for the center rail is not verified yet. The size is correct — confirm the section number with your dealer.`,
      });
      confidence -= 2;
      continue;
    }

    if (item.system === "partition") {
      // Longer than one pipe: say where it is joined, so nobody hunts for a
      // 20 ft SP pipe or butts the joint between two dividers.
      const joined = [...new Set(list.pieces
        .filter((p) => p.itemId.replace(/\.\d+$/, "") === item.id && / \(part \d+ of \d+\)$/.test(p.role))
        .map((p) => p.role.replace(/ \(part \d+ of \d+\)$/, "")))];
      if (joined.length) {
        findings.push({
          severity: "warning",
          category: "joint",
          message: `${item.id}: ${joined.join(", ")} ${joined.length > 1 ? "are longer than one 16' pipe, so they are" : "is longer than one 16' pipe, so it is"} cut in parts. Make each joint on a vertical divider.`,
        });
      }
      findings.push({
        severity: "suggestion",
        category: "section-verify",
        message: `${item.id}: panel clearance for sheet and glass is not yet verified on a real job — confirm the glazing groove with your dealer.`,
      });
      confidence -= 2;
      continue;
    }

    // A Z-section panel row takes its openable width from whatever the fixed
    // panels leave over, so a fixed panel written a little too big quietly
    // produces a leaf too narrow to hang. The arithmetic stays correct and the
    // cut list still prints, which is exactly why it needs saying out loud —
    // the sizes come from zGeometry itself, not a second copy of the formula.
    // Hinges, stays and handles are deliberately outside the Z-section list
    // (founder scope). Left unsaid it reads as a complete list with the
    // hardware forgotten, and the shop orders pipe and glass for windows that
    // cannot be hung. Counted here, said ONCE below — four openings repeating
    // the same sentence is noise a fabricator learns to scroll past.
    if (item.system === "z_section") zLeaves += zGeometry(item).sashes.length * item.qty;

    if (item.system === "z_section" && item.meta.zDoor !== "yes") {
      const g = zGeometry(item);
      const narrowest = g.sashes.reduce<number | null>(
        (min, s) => (min === null || s.shW < min ? s.shW : min), null);
      if (narrowest !== null && narrowest < Z_SASH_UNBUILDABLE) {
        findings.push({
          severity: "blocker",
          category: "panel-size",
          message: `${item.id}: the openable leaf in this layout is only ${formatFtInSut(narrowest)} wide — too narrow for hinges and a handle. Check the fixed panel sizes and the overall width before cutting.`,
        });
        confidence -= 20;
      } else if (narrowest !== null && narrowest < Z_SASH_AWKWARD) {
        findings.push({
          severity: "warning",
          category: "panel-size",
          message: `${item.id}: the narrowest openable leaf is ${formatFtInSut(narrowest)}. It can be built, but it is tight — confirm the fixed panel sizes.`,
        });
        confidence -= 6;
      }
      continue;
    }

    // The sheet drew a fixed band on top, the fabricator chose plain sliding.
    // Deliberate, but the band still has to be made — say so where he orders.
    if (item.meta.sheetFixFt && item.meta.domalFix !== "yes") {
      findings.push({
        severity: "warning",
        category: "fixed-band",
        message: `${item.id}: a ${item.meta.sheetFixFt} ft fixed panel on top was noted — this list covers the sliding part only. The fixed panel's pipe and glass must be made and ordered separately.`,
      });
      confidence -= 6;
    }

    // A 4-track job saved by an older version was built on a 2-track frame —
    // more shutters than the frame has tracks. Say so instead of cutting it.
    const tracksInFrame = item.system === "normal_2t" ? 2 : item.system === "normal_3t" ? 3 : Infinity;
    if (item.shutters.length > tracksInFrame) {
      findings.push({
        severity: "blocker",
        category: "system-choice",
        message: `${item.id}: ${item.shutters.length} shutters cannot fit a ${tracksInFrame}-track frame. Edit this item and choose 2 or 3 Track.`,
      });
      confidence -= 20;
    }

    const d = item.system === "domal" ? DOMAL_DEFAULTS : DEFAULTS;
    // a series of its own (Euro, Gulf, Domal 20…) has its own shutter width
    const sys = item.system === "studio" ? systemOfItem(item) : undefined;
    const shutterW = (sys && computeSizes(sys, studioJobOf(item)).values.shutterW) || shutterSize(item, d).shutterW;
    // A Domal with a fixed top only slides in the zone below it — the same
    // height the cut list uses, or this check talks about a shutter 2 ft taller
    // than the one being made.
    const shutterH = domalFix(item).slidingH - d.shutterHeightDeduction;

    // too small to make: the list was printed without a word (2026-12-31)
    const high = sys ? computeSizes(sys, { ...studioJobOf(item), H: domalFix(item).slidingH }).values.shutterH ?? shutterH : shutterH;
    if (Math.min(shutterW, high) < SHUTTER_SMALL) {
      findings.push({
        severity: "warning",
        category: "shutter-size",
        message: `${item.id}: each shutter is only ${formatFtInSut(shutterW)}×${formatFtInSut(high)}. Check the size${domalFix(item).hasFix ? ", the fixed glass on top" : ""} and the number of tracks.`,
      });
      confidence -= 8;
    }

    // Sanity: shutter too wide
    if (shutterW > mm(1400)) {
      findings.push({
        severity: "warning",
        category: "shutter-size",
        message: `${item.id}: each shutter is ${formatFtInSut(shutterW)} wide. Shutters wider than 1400 mm get heavy — add a track or split the opening.`,
      });
      confidence -= 6;
    }

    // Sanity: glass panel too big for 4mm
    // the size named is the one on the glass list
    const pane = list.glass.find((g) => g.itemId === item.id);
    if (pane && shutterW > mm(650) && shutterH > mm(1700)) {
      findings.push({
        severity: "suggestion",
        category: "glass-thickness",
        message: `${item.id}: this glass panel is large (${formatFtInSut(pane.width)}×${formatFtInSut(pane.height)}). 5 mm glass is safer here than 4 mm.`,
      });
      confidence -= 2;
    }

    // (No "3 glass, no mesh?" check: the shutter mix is now always an explicit
    // choice on the form, so questioning it only second-guesses the fabricator.)

    // Very small window on 3-track
    if (item.system === "normal_3t" && item.width < mm(1200)) {
      findings.push({
        severity: "suggestion",
        category: "system-choice",
        message: `${item.id}: a ${formatFtInSut(item.width)} wide window does not need 3 tracks — 2 tracks costs less and uses a smaller bottom section.`,
      });
      confidence -= 3;
    }
  }

  if (zLeaves > 0) {
    findings.push({
      severity: "suggestion",
      category: "hardware",
      message: `Hinges, friction stay aur handle is list me nahi hain. Hardware me jod lein: ${zLeaves} khulne wal${zLeaves > 1 ? "e" : "a"} shutter.`,
    });
  }

  // Scrap: the result screen shows it in full (kept leftover vs real scrap);
  // say something here only when the real scrap is high enough to act on.
  if (list.totals.scrapPct > 8) {
    findings.push({
      severity: "suggestion",
      category: "scrap",
      message: `Real scrap is ${list.totals.scrapPct}% (${list.totals.scrapFt} ft). Entering the whole site as one job usually lowers it — more pieces share each pipe.`,
    });
  }

  const summary =
    confidence >= 95
      ? "The estimate looks good — you can start work."
      : confidence >= 88
        ? "The estimate is fine. Please review the suggestions below."
        : "Some items need checking first — please read the warnings below.";

  return { confidence: Math.max(confidence, 60), findings: mergeRepeats(findings), summary };
}

/** "W1: X" and "W2: X" are one finding, "W1, W2: X" — five partitions saying
 *  the same sentence five times is noise a fabricator learns to scroll past. */
function mergeRepeats(findings: ReviewFinding[]): ReviewFinding[] {
  const out: ReviewFinding[] = [];
  const byText = new Map<string, { f: ReviewFinding; ids: string[] }>();
  for (const f of findings) {
    const m = /^([WDP]\d+): ([\s\S]*)$/.exec(f.message);
    if (!m) { out.push(f); continue; }
    const key = `${f.severity}|${m[2]}`;
    const seen = byText.get(key);
    if (seen) { seen.ids.push(m[1]); continue; }
    const entry = { f: { ...f }, ids: [m[1]] };
    byText.set(key, entry);
    out.push(entry.f);
  }
  for (const [key, { f, ids }] of byText) f.message = `${ids.join(", ")}: ${key.slice(key.indexOf("|") + 1)}`;
  return out;
}
