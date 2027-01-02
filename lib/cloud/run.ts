/**
 * Cloud save on the phone: login (lib/cloud/firebase.ts), the shop's details once, and
 * syncing (pull → merge → push). The merge rules are in ./sync.ts.
 */
import { cloud } from "./client";
import { fbDeleteMe, fbLogout, fbUser } from "./firebase";
import { reconcile, type Row } from "./sync";
import { loadTrimmed } from "@/lib/trimmed";
import { loadShop, saveShop } from "@/lib/shop";
import { came, type Came } from "@/lib/track";
import { snapshot, applyRows, loadCloudLocal, saveCloudLocal, clearCloudLocal, clearRecords, setIn } from "./local";

/** One login on record: the person, the firm (optional), the city, the number the SMS proved. */
export interface ShopRow { id: string; person: string; name: string; mobile: string; city: string }
export const profileDone = (s: ShopRow | null) => !!s && !!s.person && !!s.city;

let leaving = false;

/** Log out: everything is saved online first (or it does not log out), then it leaves
 *  this phone, so the next person to log in here starts with their own work. */
export async function signOut(): Promise<void> {
  if (await myShop()) await syncNow();
  leaving = true;
  try {
    await fbLogout();
    clearCloudLocal();
    clearRecords();
    setIn(false);
  } finally { leaving = false; }
}

/** Who is logged in: the mobile number they logged in with. */
export async function currentUser(): Promise<{ id: string; email: string; name: string } | null> {
  const u = await fbUser();
  if (!u) return null;
  const who = u.phoneNumber ? u.phoneNumber.replace(/^\+91/, "") : u.email ?? "";
  return { id: u.uid, email: who, name: u.displayName ?? "" };
}

/** The shop this login belongs to, or null when the shop details are still to be given. */
export async function myShop(): Promise<ShopRow | null> {
  const c = cloud(); if (!c) return null;
  const { data, error } = await c.from("shops").select("id,person,name,mobile,city").limit(1).maybeSingle();
  // no answer is not "no shop": asking for the shop's details again would be wrong
  if (error) throw new Error("Could not reach online save. Check the internet and try again.");
  return data ? (data as ShopRow) : null;
}

/** Right after the SMS code: the number is on record even if the details never come. */
export async function touchLogin(): Promise<void> {
  const c = cloud(); if (!c) return;
  const { error } = await c.rpc("touch_login");
  if (error) throw new Error("Could not reach FabriQ. Check the internet and try again.");
  // where a new login came from; the database notes it once and only for a new one. Never in the way of logging in
  const from = came();
  if (from) void c.rpc("note_source", { p_came: from }).then(() => {}, () => {});
}

export async function saveProfile(d: { person: string; firm: string; city: string }): Promise<void> {
  const c = cloud(); if (!c) throw new Error("Login is not set up yet.");
  const { error } = await c.rpc("save_profile", { p_person: d.person, p_firm: d.firm, p_city: d.city });
  if (error) throw new Error("Could not save. Check the internet and try again.");
}

/** The person's details, then the work: this phone's goes online, theirs from another phone comes here. */
export async function enter(shop: ShopRow): Promise<void> {
  const local = loadCloudLocal();
  if (local.shopId && local.shopId !== shop.id) {
    // another number was on this phone: its work goes, unless some of it was never saved online
    const unsaved = reconcile(snapshot(), local.state, [], Date.now(), new Set(loadTrimmed())).push.length > 0;
    clearCloudLocal();
    if (!unsaved) clearRecords();
  }
  // a weak connection here is no reason to keep them out: the next minute's sync does it
  try { await syncNow(); } catch { /* later */ }
  const s = loadShop();
  saveShop({ ...s, name: s.name.trim() || shop.name, phone: s.phone || shop.mobile, address: s.address || shop.city });
  setIn(true);
}

const PAGE = 500;

type Synced = { pulled: number; pushed: number; applied: number };
let running: Promise<Synced> | null = null;

/** One sync at a time (the minute timer and a tap can meet). Returns how many records came in and went out. */
export function syncNow(): Promise<Synced> {
  if (leaving) return Promise.resolve({ pulled: 0, pushed: 0, applied: 0 });
  running ??= syncOnce().finally(() => { running = null; });
  return running;
}

async function syncOnce(): Promise<Synced> {
  const c = cloud(); if (!c) return { pulled: 0, pushed: 0, applied: 0 };
  const local = loadCloudLocal();
  let shopId = local.shopId;
  if (!shopId) { const s = await myShop(); if (!s) throw new Error("Shop details not given yet"); shopId = s.id; }

  // pull what changed in the cloud since the last pull (by server write time)
  const pulled: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = c.from("records").select("kind,id,data,updated_at,deleted_at,synced_at").eq("shop_id", shopId).order("synced_at").order("kind").order("id").range(from, from + PAGE - 1);
    if (local.state.lastPull) q = q.gt("synced_at", local.state.lastPull);
    const { data, error } = await q;
    if (error) throw error;
    pulled.push(...((data ?? []) as Row[]));
    if (!data || data.length < PAGE) break;
  }

  const r = reconcile(snapshot(), local.state, pulled, Date.now(), new Set(loadTrimmed()));
  const applied = applyRows(r.apply);

  for (let i = 0; i < r.push.length; i += PAGE) {
    const { error } = await c.rpc("push_records", { p_shop: shopId, p_rows: r.push.slice(i, i + PAGE) });
    if (error) throw error;
  }
  saveCloudLocal({ shopId, state: r.state, lastSync: Date.now() });
  return { pulled: pulled.length, pushed: r.push.length, applied };
}

/** "Delete my data": the shop online (when nobody else is in it) and the login itself.
 *  What is on this phone stays — it was here before the login. */
export async function deleteMyData(): Promise<void> {
  const c = cloud(); if (!c) return;
  const { error } = await c.rpc("delete_my_data");
  if (error) throw error;
  clearCloudLocal();
  await fbDeleteMe();
  setIn(false);
}

export interface AdminShop {
  shop_id: string; person: string; name: string; mobile: string; address: string; city: string; created_at: string;
  members: number; jobs: number; systems: number; quotes: number; last_active: string | null;
  /** how a login since 2 Jan 2027 came to FabriQ */
  came?: Came;
}

/** The admin list, or null when this login is not an admin. */
export async function adminShops(): Promise<AdminShop[] | null> {
  const c = cloud(); if (!c) return null;
  const { data: ok } = await c.rpc("is_app_admin");
  if (!ok) return null;
  const { data, error } = await c.rpc("admin_shops");
  if (error) throw error;
  // where each came from is a list of its own: without it the users still show
  const { data: src } = await c.rpc("admin_came");
  const by = new Map(((src ?? []) as { shop_id: string; came: Came }[]).map((r) => [r.shop_id, r.came]));
  return ((data ?? []) as AdminShop[]).map((s) => ({ ...s, came: by.get(s.shop_id) }));
}

export interface AdminRecord { kind: "project" | "quote" | "pref"; id: string; data: unknown; updated_at: string }

/** One shop's jobs and quotations, for the admin page. */
export async function adminShopRecords(shopId: string): Promise<AdminRecord[]> {
  const c = cloud(); if (!c) return [];
  const { data, error } = await c.rpc("admin_shop_records", { p_shop: shopId });
  if (error) throw error;
  return (data ?? []) as AdminRecord[];
}
