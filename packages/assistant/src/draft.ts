import type { Draft, Drafter, Language, ToolResult } from "./types.js";

const LABELS_BN: Record<string, string> = {
  Site: "সাইট",
  Stand: "বন",
  "Structure index (cm2 m)": "গঠন সূচক (cm2 m)",
  "Tidal position": "জোয়ারের অবস্থান",
  "Stand age (years)": "বনের বয়স (বছর)",
  Surveyed: "জরিপের তারিখ",
  "Point estimate (cm2 m)": "অনুমান (cm2 m)",
  "Lower bound (cm2 m)": "নিম্নসীমা (cm2 m)",
  "Share withheld": "আটকে রাখা অংশ",
  Plots: "প্লট",
  "Bound held": "সীমা টিকেছে",
  "Median share withheld": "আটকে রাখা অংশের মধ্যমা",
  Target: "লক্ষ্য",
  "Plots modelled": "মডেল করা প্লট",
  Sites: "সাইট সংখ্যা",
  "Entries checked": "যাচাই করা এন্ট্রি",
  "Chain intact": "শৃঙ্খল অক্ষত",
  Title: "শিরোনাম",
  Attribution: "স্বীকৃতি",
  Licence: "লাইসেন্স",
  Link: "লিংক",
  Retrieved: "সংগ্রহের তারিখ",
  Factor: "গুণক",
};

const HEADINGS: Record<Language, Record<string, string>> = {
  en: {
    get_plot: "Plot record",
    get_estimate: "Estimate for this plot",
    get_calibration: "Site reliability",
    get_overall: "Overall reliability",
    verify_ledger: "Ledger check",
    list_sources: "Data source",
    convert_units: "Unit conversion",
  },
  bn: {
    get_plot: "প্লটের রেকর্ড",
    get_estimate: "এই প্লটের অনুমান",
    get_calibration: "সাইটের নির্ভরযোগ্যতা",
    get_overall: "সামগ্রিক নির্ভরযোগ্যতা",
    verify_ledger: "লেজার যাচাই",
    list_sources: "তথ্যের উৎস",
    convert_units: "এককের রূপান্তর",
  },
};

function label(language: Language, text: string): string {
  if (language === "en") return text;
  if (LABELS_BN[text] !== undefined) return LABELS_BN[text];
  if (text.startsWith("Mass of ")) return `${text.slice(8)} এর ভর`;
  return text;
}

function value(language: Language, text: string): string {
  if (language === "bn" && text === "yes") return "হ্যাঁ";
  if (language === "bn" && text === "no") return "না";
  return text;
}

function block(language: Language, result: ToolResult): string {
  const heading = HEADINGS[language][result.tool] ?? result.tool;
  const lines = result.facts.map((f) => `${label(language, f.label)}: ${value(language, f.value)}`);
  return [`${heading} [${result.cite}]`, ...lines].join("\n");
}

/** Builds the answer from tool results and passages only. It adds no figure of its own. */
export const templateDrafter: Drafter = ({ language, trace, units }) => {
  const parts = trace.filter((t) => t.ok).map((t) => block(language, t));
  const note = language === "bn" ? "প্রাসঙ্গিক অংশ (ইংরেজিতে)" : "Background";
  for (const unit of units) parts.push(`${note} [${unit.id}] ${unit.title}\n${unit.text}`);
  const citations = [...trace.filter((t) => t.ok).map((t) => t.cite), ...units.map((u) => u.id)];
  return { text: parts.join("\n\n"), citations } satisfies Draft;
};
