/**
 * Login for cloud save — Firebase (founder 2026-11-29: "login with phone number").
 * A mobile number gets a 6-digit SMS code (phone only, founder 2026-11-29).
 * Firebase only says who the person is: the shop's data lives in Supabase, which
 * trusts this project's Firebase tokens (Third-Party Auth). Off until the public
 * Firebase web settings are in the app's environment.
 */
import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import {
  getAuth, PhoneAuthProvider, RecaptchaVerifier, signInWithCredential, signInWithPhoneNumber,
  signOut as fbSignOut, type Auth, type User,
} from "firebase/auth";

const CONFIG = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseOn = () => !!(CONFIG.apiKey && CONFIG.authDomain && CONFIG.projectId && CONFIG.appId);

let app: FirebaseApp | null = null;
export function fbAuth(): Auth | null {
  if (!firebaseOn() || typeof window === "undefined") return null;
  app ??= getApps()[0] ?? initializeApp(CONFIG);
  const auth = getAuth(app);
  auth.languageCode = "en";
  return auth;
}

/** The signed-in person, once Firebase has read its saved login. */
export async function fbUser(): Promise<User | null> {
  const a = fbAuth(); if (!a) return null;
  await a.authStateReady();
  return a.currentUser;
}

/** The token Supabase checks on every request (null when logged out). */
export async function fbToken(): Promise<string | null> {
  const a = fbAuth();
  return (await a?.currentUser?.getIdToken()) ?? null;
}

/** Why a code could not be sent or checked. `service`: not the person's doing (SMS
 *  limit, billing, the bot check failing) — the app lets them in for now. */
export class LoginError extends Error {
  constructor(message: string, readonly service: boolean) { super(message); }
}
function loginError(e: unknown): LoginError {
  const code = (e as { code?: string })?.code ?? "";
  const theirs = ["invalid-verification-code", "code-expired", "too-many-requests", "invalid-phone-number", "missing-phone-number", "missing-code", "network", "user-disabled"];
  return new LoginError(plain(e), !theirs.some((t) => code.includes(t)));
}

let verifier: RecaptchaVerifier | null = null;

/** Send the SMS code to an Indian mobile number (10 digits). Firebase's invisible
 *  bot check goes inside `holder`, in a fresh element each time (it cannot be drawn twice in one).
 *  Returns what the code is checked against: plain text, so it can outlive the page. */
export async function sendCode(mobile10: string, holder: HTMLElement): Promise<string> {
  const a = fbAuth(); if (!a) throw new Error("Login is not set up yet.");
  verifier?.clear();
  const spot = document.createElement("div");
  holder.replaceChildren(spot);
  verifier = new RecaptchaVerifier(a, spot, { size: "invisible" });
  try {
    return (await signInWithPhoneNumber(a, `+91${mobile10}`, verifier)).verificationId;
  } catch (e) {
    verifier.clear();
    verifier = null;
    throw loginError(e);
  }
}

/** Check the code the person typed, against what sendCode returned. */
export async function confirmCode(sent: string, code: string): Promise<User> {
  const a = fbAuth(); if (!a) throw new Error("Login is not set up yet.");
  try {
    return (await signInWithCredential(a, PhoneAuthProvider.credential(sent, code))).user;
  } catch (e) {
    throw loginError(e);
  }
}


export async function fbLogout(): Promise<void> {
  const a = fbAuth(); if (a) await fbSignOut(a);
}

/** Firebase's error codes in words a shop understands. */
function plain(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("invalid-verification-code")) return "Wrong code. Check the SMS and type it again.";
  if (code.includes("code-expired")) return "This code has expired. Ask for a new one.";
  if (code.includes("too-many-requests")) return "Too many tries. Please wait a little and try again.";
  if (code.includes("invalid-phone-number")) return "Type a 10-digit mobile number.";
  if (code.includes("quota-exceeded")) return "SMS limit reached for today. Please try again tomorrow.";
  if (code.includes("network")) return "No internet. Check the connection and try again.";
  if (code.includes("operation-not-allowed")) return "Phone login is not switched on yet.";
  if (code.includes("billing-not-enabled")) return "SMS login is not switched on yet. Please try again later.";
  console.warn("login error", code, e);
  return `Could not log in${code ? ` (${code.replace("auth/", "")})` : ""}. Please try again.`;
}

/** Remove the login itself (after the shop's data is deleted). If Firebase wants a
 *  fresh login first, just log out — the data is already gone. */
export async function fbDeleteMe(): Promise<void> {
  const a = fbAuth(); if (!a?.currentUser) return;
  try { await a.currentUser.delete(); } catch { await fbSignOut(a); }
}
