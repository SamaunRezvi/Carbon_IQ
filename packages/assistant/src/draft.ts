import { UNITS_BN } from "./knowledge-bn.js";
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
  "Soil layers kept": "রাখা মাটির স্তর",
  "Soil organic carbon, top 1 m (Mg C/ha)": "মাটির জৈব কার্বন, উপরের ১ মিটার (Mg C/ha)",
  "Soil organic carbon in layers with an estimate (Mg C/ha)":
    "অনুমান থাকা স্তরগুলোর মাটির জৈব কার্বন (Mg C/ha)",
  "Depth those layers cover (cm)": "ওই স্তরগুলোর গভীরতা (cm)",
  "Top 1 m": "উপরের ১ মিটার",
  "Layers beyond the fitted range": "সমীকরণের সীমার বাইরের স্তর",
  "Layers counted as zero": "শূন্য ধরা স্তর",
  Basis: "ভিত্তি",
  "Stems measured": "মাপা গাছ",
  "Above-ground biomass (Mg/ha)": "মাটির উপরের বায়োমাস (Mg/ha)",
  "Root biomass (Mg/ha)": "শিকড়ের বায়োমাস (Mg/ha)",
  "Biomass carbon, trees (Mg C/ha)": "বায়োমাস কার্বন, গাছ (Mg C/ha)",
  "Biomass carbon, saplings (Mg C/ha)": "বায়োমাস কার্বন, চারা (Mg C/ha)",
  "Biomass carbon, trees and saplings (Mg C/ha)": "বায়োমাস কার্বন, গাছ ও চারা মিলে (Mg C/ha)",
  "Trees and saplings (tCO2e per hectare)": "গাছ ও চারা (হেক্টরপ্রতি tCO2e)",
  "Prototype credit at the lower bound (tCO2e per hectare)":
    "নিচের সীমায় প্রোটোটাইপ ক্রেডিট (হেক্টরপ্রতি tCO2e)",
  "Credit added over the period (tCO2e per hectare)": "এই সময়ে যোগ হওয়া ক্রেডিট (হেক্টরপ্রতি tCO2e)",
  "Forecast credit": "পূর্বাভাসের ক্রেডিট",
  Plot: "প্লট",
  "Years covered": "যে বছরগুলো ধরা",
  "Gale-force storms that reached it": "যত ঝোড়ো বাতাসের ঝড় পৌঁছেছে",
  "Hurricane-force storms that reached it": "যত হারিকেন-শক্তির ঝড় পৌঁছেছে",
  "Bound held now": "এখন সীমা টিকেছে",
  "Plots to measure": "মাপতে হবে এমন প্লট",
  "Field plan": "মাঠ পরিকল্পনা",
  "Range across the equations of the paper (Mg C/ha)":
    "গবেষণাপত্রের সমীকরণগুলোর মধ্যে পরিসর (Mg C/ha)",
};

const HEADINGS: Record<Language, Record<string, string>> = {
  en: {
    get_plot: "Plot record",
    get_estimate: "Estimate for this plot",
    get_soil: "Soil carbon estimate",
    get_biomass: "Biomass carbon estimate",
    get_calibration: "Site reliability",
    get_overall: "Overall reliability",
    verify_ledger: "Ledger check",
    list_sources: "Data source",
    convert_units: "Unit conversion",
    get_forecast: "Credit forecast",
    get_plot_forecast: "Credit forecast for this plot",
    get_storms: "Storm exposure",
    get_unlock: "Field plan to open held-back sites",
  },
  bn: {
    get_plot: "প্লটের রেকর্ড",
    get_estimate: "এই প্লটের অনুমান",
    get_soil: "মাটির কার্বনের অনুমান",
    get_biomass: "বায়োমাস কার্বনের অনুমান",
    get_calibration: "সাইটের নির্ভরযোগ্যতা",
    get_overall: "সামগ্রিক নির্ভরযোগ্যতা",
    verify_ledger: "লেজার যাচাই",
    list_sources: "তথ্যের উৎস",
    convert_units: "এককের রূপান্তর",
    get_forecast: "ক্রেডিটের পূর্বাভাস",
    get_plot_forecast: "এই প্লটের ক্রেডিটের পূর্বাভাস",
    get_storms: "ঝড়ের ঝুঁকি",
    get_unlock: "আটকে থাকা সাইট খোলার মাঠ পরিকল্পনা",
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
  const note = language === "bn" ? "প্রাসঙ্গিক অংশ" : "Background";
  for (const unit of units) {
    const bn = language === "bn" ? UNITS_BN[unit.id] : undefined;
    parts.push(`${note} [${unit.id}] ${bn?.title ?? unit.title}\n${bn?.text ?? unit.text}`);
  }
  const citations = [...trace.filter((t) => t.ok).map((t) => t.cite), ...units.map((u) => u.id)];
  return { text: parts.join("\n\n"), citations } satisfies Draft;
};
