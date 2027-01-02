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
    hi: "App kholne ke liye mobile number se login hota hai. Hum aapka number, naam, firm ka naam (agar diya) aur city apne record me rakhte hain. Naye login par yeh bhi: aap FabriQ par kahan se aaye (jaise Google ya Instagram), pehla page aur samay, aur phone / browser ka prakar.",
    en: "You log in with your mobile number to open the app. We keep your number, name, firm name (if given) and city on record. For a new login, also where you came to FabriQ from (such as Google or Instagram), the first page and time, and the type of phone and browser.",
  },
  {
    hi: "Aapke jobs, quotation, window series, maal ke rate aur dukaan ki details (address, GST number, bank aur UPI agar bhare ho) online save hote hain — taaki doosre phone par bhi mile aur phone kho jaye to kaam na khoye.",
    en: "Your jobs, quotations, window series, material rates and shop details (address, GST number, bank and UPI if filled) are saved online — so they are on your other phone too, and safe if a phone is lost.",
  },
  {
    hi: "Mobile number sirf login (SMS code) aur zarurat padne par aapse sampark ke liye hai.",
    en: "Your mobile number is used only for login (SMS code) and to contact you if needed.",
  },
  {
    hi: "Data India me (Mumbai server) surakshit rakha jata hai. Koi doosri dukaan aapka data nahi dekh sakti.",
    en: "Data is kept safely in India (Mumbai server). No other shop can see your data.",
  },
  {
    hi: "FabriQ team aapki madad aur app behtar banane ke liye online save hui dukaan ki details, jobs aur quotation dekh sakti hai. Yeh team ke andar hi rehta hai.",
    en: "To help you and improve the app, the FabriQ team can see an online-saved shop's details, jobs and quotations. It stays within the team.",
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
    hi: "Sab hatwana hai? Settings → \"Delete my data\". Aapki details, jobs aur login online se turant hat jate hain.",
    en: "Want it all removed? Settings → \"Delete my data\". Your details, jobs and login are removed from online at once.",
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

      <p className="mt-6 text-xs" style={{ color: "var(--ink-3)" }}>Last updated: 22 December 2026</p>
    </main>
  );
}
