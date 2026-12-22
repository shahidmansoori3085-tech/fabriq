/**
 * The phone keeps only the newest jobs (50) and quotations (100). What falls off
 * that list was not deleted by the shop: note its id, so cloud save leaves it
 * online instead of deleting it there too (lib/cloud/local.ts reads this).
 */
const KEY = "fabriq_trimmed";
type Kind = "project" | "quote";

export function loadTrimmed(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}

export function noteTrimmed(kind: Kind, ids: string[]): void {
  if (!ids.length) return;
  try { localStorage.setItem(KEY, JSON.stringify([...new Set([...loadTrimmed(), ...ids.map((id) => `${kind}:${id}`)])].slice(-2000))); } catch { /* storage full */ }
}
