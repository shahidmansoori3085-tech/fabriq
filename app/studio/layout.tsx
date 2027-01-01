import type { Metadata } from "next";

// the page is a client component, so its title and description live here
export const metadata: Metadata = {
  title: "Aluminium window cutting formula: Normal, Domal, Euro, Gulf, Z section | FabriQ",
  description: "The cutting formula of every aluminium window series in FabriQ: Normal 18 mm, Domal 20 to 35 mm, Euro, Gulf and casement Z. See it and change it to your own cut.",
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
