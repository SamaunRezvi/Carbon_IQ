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
    "নিম্নসীমায় প্রোটোটাইপ ক্রেডিট (হেক্টরপ্রতি tCO2e)",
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
    verify_ledger: "খাতা যাচাই",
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

// The basis lines the lookups attach, in Bangla. Names and figures stay as written.
const BASIS_BN: Readonly<Record<string, string>> = {
  "Estimated from the published loss on ignition with equation 1 of Uddin, Abdul Aziz and Lovelock (2023)":
    "হিসাব করা: প্রকাশিত পোড়ানোয় ওজন হ্রাস (LOI) থেকে Uddin, Abdul Aziz ও Lovelock (2023)-এর সমীকরণ 1 দিয়ে",
  "Estimated with the equations Uddin, Abdul Aziz and Lovelock (2023) used: Mahmood et al. (2019) for Sonneratia apetala, Chave et al. (2005) for other species, Komiyama et al. (2008) for roots":
    "হিসাব করা, Uddin, Abdul Aziz ও Lovelock (2023) যে সমীকরণ ব্যবহার করেছেন তা দিয়ে: Sonneratia apetala-র জন্য Mahmood et al. (2019), অন্য প্রজাতির জন্য Chave et al. (2005), শিকড়ের জন্য Komiyama et al. (2008)",
  "Measured: storm wind radii in the IBTrACS best-track record (Knapp et al. 2010, NOAA). Gale force is 34 knots or more, hurricane force 64 knots or more. Wind is not damage, and no buffer share is set from this.":
    "মাপা: IBTrACS বেস্ট-ট্র্যাক রেকর্ডে ঝড়ের বাতাসের বিস্তার (Knapp et al. 2010, NOAA)। ঝোড়ো বাতাস মানে 34 নট বা তার বেশি, হারিকেন-শক্তি মানে 64 নট বা তার বেশি। বাতাস মানেই ক্ষতি নয়, আর এ থেকে কোনো বাফার অংশ ঠিক করা হয় না।",
  "Estimated: the site's bound recalibrated on repeated stratified draws of its surveyed plots and checked on the plots not drawn. Indicative; a unit still needs the field check, approval and the registry.":
    "হিসাব করা: জরিপ করা প্লট থেকে স্তরভিত্তিক বারবার নমুনা নিয়ে এলাকার সীমা নতুন করে মেলানো, আর বাছাই না হওয়া প্লটে যাচাই করা। ইঙ্গিতমূলক; একটি ইউনিটের জন্য এখনো মাঠের যাচাই, অনুমোদন আর রেজিস্ট্রি লাগবে।",
};

const FORECAST_BASIS =
  /^Indicative\. The regional growth curve of (.+) applied to each plot's measured stems, then counted at the site's lower bound, the rule a unit is proposed with today\. It covers ages up to (\d+) years\. It assumes the stand is not cut or lost to a storm and the share withheld stays the same\. No soil carbon\. A credit for growth is never issued in advance: the plot must be measured again, checked by an auditor and issued by the registry\.$/;

function value(language: Language, text: string): string {
  if (language === "en") return text;
  if (text === "yes") return "হ্যাঁ";
  if (text === "no") return "না";
  if (text === "none") return "নেই";
  const basis = BASIS_BN[text];
  if (basis !== undefined) return basis;
  const growth = FORECAST_BASIS.exec(text);
  if (growth !== null) {
    return `ইঙ্গিতমূলক: ${growth[1] ?? ""}-এর আঞ্চলিক বৃদ্ধির রেখা প্রতিটি প্লটের মাপা কাণ্ডে প্রয়োগ করে এলাকার নিম্নসীমায় গোনা, যে নিয়মে আজ ইউনিট প্রস্তাব হয়। রেখাটি ${growth[2] ?? ""} বছর বয়স পর্যন্ত। ধরে নেওয়া হয়েছে বন কাটা পড়বে না বা ঝড়ে নষ্ট হবে না, আর বাদ রাখা অংশ একই থাকবে। মাটির কার্বন ধরা হয়নি। বৃদ্ধির ক্রেডিট কখনো আগাম ইস্যু হয় না: প্লট আবার মাপতে হবে, অডিটর যাচাই করবেন, তারপর রেজিস্ট্রি ইস্যু করবে।`;
  }
  // Short value patterns the lookups write; figures are kept exactly as they were.
  const total = /^([\d,.]+) in (\d+) years$/.exec(text);
  if (total !== null) return `${total[2] ?? ""} বছরে ${total[1] ?? ""}`;
  return text
    .replace(/^(\d+) trees, (\d+) saplings$/, "$1টি গাছ, $2টি চারা")
    .replace(/^(\d+) of (\d+)$/, "$2টির মধ্যে $1টি")
    .replace(/^([\d,.]+) to ([\d,.]+)$/, "$1 থেকে $2")
    .replace(/\(some plots held at the curve's end\)/g, "(কিছু প্লট রেখার শেষ বয়সে ধরা)")
    .replace(/\(held at the curve's end\)/g, "(রেখার শেষ বয়সে ধরা)")
    .replace(/\bnow ([\d,.]+)/g, "এখন $1")
    .replace(/\bin (\d+) years ([\d,.]+)/g, "$1 বছর পরে $2");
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
