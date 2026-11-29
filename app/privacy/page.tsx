/**
 * Privacy — what the app keeps and why (founder 2026-11-29). Plain words, Hindi
 * then English, short enough to read on a phone. Linked under the login.
 */
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy — FabriQ",
  description: "What FabriQ keeps, why, and how to delete it.",
};

const ROWS: { hi: string; en: string }[] = [
  {
    hi: "App bina login ke chalta hai. Tab aapka saara kaam (sizes, jobs, rate) sirf aapke phone me rehta hai — hamare paas kuch nahi aata.",
    en: "The app works without a login. Then all your work (sizes, jobs, rates) stays only on your phone — nothing comes to us.",
  },
  {
    hi: "\"Save online\" me login karne par hum rakhte hain: aapka mobile number, dukaan ka naam, address, aur aapke jobs / window series — taaki doosre phone par bhi mile aur phone kho jaye to kaam na khoye.",
    en: "When you log in to \"Save online\" we keep: your mobile number, shop name, address, and your jobs / window series — so they are on your other phone too, and safe if a phone is lost.",
  },
  {
    hi: "Mobile number sirf login (SMS code) aur zarurat padne par aapse sampark ke liye hai.",
    en: "Your mobile number is used only for login (SMS code) and to contact you if needed.",
  },
  {
    hi: "Data India me (Mumbai server) surakshit rakha jata hai. Har dukaan ka data sirf usi dukaan ke login se khulta hai.",
    en: "Data is kept safely in India (Mumbai server). Each shop's data opens only with that shop's login.",
  },
  {
    hi: "Hum aapka number ya data kisi ko bechte ya dete nahi. Na ad ke liye, na kisi company ko.",
    en: "We never sell or give your number or data to anyone — not for ads, not to any company.",
  },
  {
    hi: "App kitna use hota hai, iski ginti (bina naam / number ke) hoti hai, taaki app behtar bana sakein.",
    en: "We count how the app is used (without your name or number) to make it better.",
  },
  {
    hi: "Sab hatwana hai? Settings → Save online → \"Delete my data\". Aapki online dukaan, jobs aur login turant hat jate hain.",
    en: "Want it all removed? Settings → Save online → \"Delete my data\". Your online shop, jobs and login are removed at once.",
  },
];

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-16 pt-4">
      <Link href="/" className="btn-ghost inline-block px-3 py-2 text-sm">← Home</Link>
      <h1 className="mt-4 text-2xl font-extrabold">Privacy</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--ink-3)" }}>Aapki jaankari ka hum kya karte hain · What we do with your data</p>

      <ol className="mt-5 flex flex-col gap-3">
        {ROWS.map((r, i) => (
          <li key={i} className="card flex gap-3 p-4">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-extrabold text-white" style={{ background: "var(--ink)" }}>{i + 1}</span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-snug">{r.hi}</span>
              <span className="mt-1 block text-sm leading-snug" style={{ color: "var(--ink-3)" }}>{r.en}</span>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-6 text-xs" style={{ color: "var(--ink-3)" }}>Last updated: 29 November 2026</p>
    </main>
  );
}
