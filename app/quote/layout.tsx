import type { Metadata } from "next";

// how the quotation maker shows on Google and when its link is shared
export const metadata: Metadata = {
  title: "Quotation maker for aluminium windows — FabriQ",
  description: "Make a clean, professional quotation for aluminium windows, doors, partitions and railing: sizes, rate per sq ft or running ft, GST, PDF on WhatsApp.",
};

export default function QuoteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
