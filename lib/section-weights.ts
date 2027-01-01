/**
 * Weight of a 16 ft pipe, in kg, as the founder's shop weighs and sells it (notebook of
 * 27 Oct 2026, the same list as the shop's billing software; read 25 Dec 2026). Takes the
 * place of the catalogue's figure. A shop whose pipe differs types its own over it.
 *
 * The partition's glazing clip is not here: it is sold by the piece (lib/costing.ts).
 */
export const PIPE_KG: Record<string, number> = {
  // Normal 18 mm
  "3t_top": 3.6, "3t_bottom": 3.6, "2t_top": 2.5, "2t_bottom": 2.5,
  handle_std: 1.5, interlock: 1.6, bearing: 1.5,
  handle_60: 3, interlock_60: 3.15, bearing_60: 3,
  handle_2x1: 1.8,
  // Domal 27 mm: "Domal Handle Round 27×65", "Jali Handle Round", "Interlock Clip"
  domal_frame: 5.5, domal_frame_2t: 3.8, domal_glass_shutter: 3.5, domal_jali_shutter: 3.8, domal_interlock: 1.5,
  // Euro 27 mm: "Euro 3 Track", "Track Clip", "Slim Interlock" (founder 2026-12-25: they are the 27 mm's;
  // Euro 27 takes the 29 mm track of either make)
  el29_track_3t: 7, a29_track_3t: 7, el29_clip: 0.6, a29_clip: 0.6, el27_slim: 2.8,
  // doors: 3×1 and 2½×1 moulding, 2×1 plain — handle and center
  door_palla_75: 2.8, door_center_75: 2.8, door_palla_60: 2.4, door_center_60: 2.4, door_palla_50: 1.8, door_center_50: 1.8,
  door_frame_pattam: 3, // founder 2026-12-25
  door_frame_50: 1.39, // OMEO p.120: 1.300 kg for 15 ft
  // partition 2½ × 1½
  partition_frame: 2.8, partition_divider: 2.8,
  // Z-section
  z_outer_40: 2.7, z_pipe_40: 3, z_center_55: 3.1, z_outer_55: 3.8, z_pipe_55: 4, z_center_70: 4.2, z_clip: 1.1,
};

type Kg = { value: number; perFt: number };
/** The catalogue figures these replaced: a shop's older copy of a section may still carry one. */
export const REPLACED_KG = new Map<string, Kg[]>([["domal_frame", [{ value: 4.968, perFt: 16 }]]]);
export function pipeKg(id: string, was?: Kg): Kg | undefined {
  const v = PIPE_KG[id];
  if (!v) return was;
  if (was && !(was.value === v && was.perFt === 16)) REPLACED_KG.set(id, [...(REPLACED_KG.get(id) ?? []), was]);
  return { value: v, perFt: 16 };
}
/** a figure the shop did not type itself: it came along with an old copy of the section */
export const isReplaced = (id: string, kg: Kg | undefined): boolean =>
  !!kg && (REPLACED_KG.get(id) ?? []).some((k) => k.value === kg.value && k.perFt === kg.perFt);
