/**
 * The Supabase connection for cloud save. Off (null) until the project's
 * address and public key, and the Firebase login settings, are in the app's
 * environment — then the app works exactly as before, on the phone only.
 *
 * Who is asking is Firebase's business (lib/cloud/firebase.ts): every request
 * carries the signed-in person's Firebase token, which Supabase checks.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { firebaseOn, fbToken } from "./firebase";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
export function cloud(): SupabaseClient | null {
  if (!cloudOn() || typeof window === "undefined") return null;
  client ??= createClient(URL!, KEY!, { accessToken: fbToken });
  return client;
}
export const cloudOn = () => !!URL && !!KEY && firebaseOn();
