/**
 * Cloud save on the phone: login (lib/cloud/firebase.ts), the shop's details once, and
 * syncing (pull → merge → push). The merge rules are in ./sync.ts.
 */
import { cloud } from "./client";
import { fbDeleteMe, fbLogout, fbUser } from "./firebase";
import { reconcile, type Row } from "./sync";
import { loadTrimmed } from "@/lib/trimmed";
import { snapshot, applyRows, loadCloudLocal, saveCloudLocal, clearCloudLocal } from "./local";

export interface ShopDetails { name: string; mobile: string; address: string }

/** Leave: the phone keeps its data; it just stops syncing. */
export async function signOut(): Promise<void> {
  await fbLogout();
  clearCloudLocal();
}

/** Who is logged in: the mobile number they logged in with. */
export async function currentUser(): Promise<{ id: string; email: string; name: string } | null> {
  const u = await fbUser();
  if (!u) return null;
  const who = u.phoneNumber ? u.phoneNumber.replace(/^\+91/, "") : u.email ?? "";
  return { id: u.uid, email: who, name: u.displayName ?? "" };
}

/** The shop this login belongs to, or null when the shop details are still to be given. */
export async function myShop(): Promise<{ id: string } & ShopDetails | null> {
  const c = cloud(); if (!c) return null;
  const { data, error } = await c.from("shops").select("id,name,mobile,address").limit(1).maybeSingle();
  // no answer is not "no shop": asking for the shop's details again would be wrong
  if (error) throw new Error("Could not reach online save. Check the internet and try again.");
  return data ? (data as { id: string } & ShopDetails) : null;
}

/** First login: make the shop (once) and link this phone to it. */
export async function createShop(d: ShopDetails): Promise<string> {
  const c = cloud(); if (!c) throw new Error("Cloud is off");
  const { data, error } = await c.rpc("create_shop", { p_name: d.name, p_mobile: d.mobile, p_address: d.address, p_city: "" });
  if (error) throw error;
  const local = loadCloudLocal();
  saveCloudLocal({ ...local, shopId: data as string });
  return data as string;
}

const PAGE = 500;

type Synced = { pulled: number; pushed: number; applied: number };
let running: Promise<Synced> | null = null;

/** One sync at a time (the minute timer and a tap can meet). Returns how many records came in and went out. */
export function syncNow(): Promise<Synced> {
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
}

export interface AdminShop {
  shop_id: string; name: string; mobile: string; address: string; city: string; created_at: string;
  members: number; jobs: number; systems: number; quotes: number; last_active: string | null;
}

/** The admin list, or null when this login is not an admin. */
export async function adminShops(): Promise<AdminShop[] | null> {
  const c = cloud(); if (!c) return null;
  const { data: ok } = await c.rpc("is_app_admin");
  if (!ok) return null;
  const { data, error } = await c.rpc("admin_shops");
  if (error) throw error;
  return (data ?? []) as AdminShop[];
}

export interface AdminRecord { kind: "project" | "quote" | "pref"; id: string; data: unknown; updated_at: string }

/** One shop's jobs and quotations, for the admin page. */
export async function adminShopRecords(shopId: string): Promise<AdminRecord[]> {
  const c = cloud(); if (!c) return [];
  const { data, error } = await c.rpc("admin_shop_records", { p_shop: shopId });
  if (error) throw error;
  return (data ?? []) as AdminRecord[];
}
