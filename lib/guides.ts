/**
 * The public pages that answer what fabricators type into Google (founder 2027-01-01: "search karne par
 * aata nahi, aata hai to sabse niche"). One real question per page, answered on the page itself with
 * numbers worked out by the app's own engine; the app is the next step, not the answer.
 */
export interface Guide { slug: string; /** the title Google shows */ title: string; /** the line under it */ description: string; /** its name in a list */ label: string; /** one line in the list */ sub: string }

export const GUIDES: Guide[] = [
  { slug: "aluminium-window-material-calculator", title: "Aluminium Window Material Calculator: pipes, glass, weight | FabriQ",
    description: "Aluminium window material list by size: pipes to buy, weight in kg, glass and wire mesh for Normal 18 mm and Domal 27 mm, 2 track and 3 track. With a worked example.",
    label: "Aluminium window material calculator", sub: "Pipes, glass, mesh and weight for the usual sizes" },
  { slug: "aluminium-window-cutting-list", title: "Aluminium Window Cutting List: cutting size, 90° and 45° | FabriQ",
    description: "Ready aluminium sliding window cutting list: every piece, its length and angle, glass size and how to cut it from 16 ft pipes. Normal 18 mm and Domal 27 mm.",
    label: "Aluminium window cutting list", sub: "Every piece, its length and angle, and the pipe it is cut from" },
  { slug: "aluminium-window-size-kaise-nikale", title: "Aluminium Window ka Size Kaise Nikale: cutting formula 2 track, 3 track | FabriQ",
    description: "Aluminium sliding window ka cutting size aur glass size nikalne ka tareeka: handle, interlock, bearing, track aur glass ka formula, example ke saath. Normal 18 mm aur Domal 27 mm.",
    label: "Aluminium window ka size kaise nikale", sub: "Handle, interlock, bearing aur glass ka formula, example ke saath" },
  { slug: "aluminium-window-quotation-format", title: "Aluminium Window Quotation Format, with GST and without | FabriQ",
    description: "Aluminium window quotation format with GST and without GST: what to write, rate per sq ft, HSN code, advance, terms. See a sample and make your own PDF for WhatsApp, free.",
    label: "Aluminium window quotation format", sub: "A sample with GST and one without, and what each line is for" },
  { slug: "aluminium-section-weight-chart", title: "Aluminium Section Weight Chart: window, door, partition kg per ft | FabriQ",
    description: "Aluminium window section weight chart in kg: per foot, per metre, per 12 ft and 16 ft pipe. Normal 18 mm, Domal 27 mm, Euro, Z section, door and partition sections, with the formula.",
    label: "Aluminium section weight chart", sub: "Kg per foot, per metre and per pipe, section by section" },
  { slug: "aluminium-partition-material-list", title: "Aluminium Partition Material List with calculation | FabriQ",
    description: "Aluminium partition material list for a 10 × 8 ft partition with a door: 2½ × 1½ section, divider, clip, door section and glass sizes, and how to calculate any other size.",
    label: "Aluminium partition material list", sub: "A 10 × 8 ft partition with a door, piece by piece" },
];
export const guide = (slug: string): Guide => GUIDES.find((g) => g.slug === slug)!;
