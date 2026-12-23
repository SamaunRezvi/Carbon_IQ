import type { Evidence } from "./types.js";

export type Step =
  | { readonly tool: "get_plot"; readonly id: string }
  | { readonly tool: "get_estimate"; readonly id: string }
  | { readonly tool: "get_soil"; readonly id: string }
  | { readonly tool: "get_biomass"; readonly id: string }
  | { readonly tool: "get_calibration"; readonly site: string }
  | { readonly tool: "get_overall" }
  | { readonly tool: "get_forecast"; readonly site?: string }
  | { readonly tool: "get_plot_forecast"; readonly id: string }
  | { readonly tool: "get_storms"; readonly site?: string }
  | { readonly tool: "get_unlock"; readonly site?: string }
  | { readonly tool: "verify_ledger" }
  | { readonly tool: "list_sources" }
  | { readonly tool: "convert_units"; readonly value: number; readonly from: "C" | "CO2" };

export type Plan =
  | { readonly kind: "refuse" }
  | { readonly kind: "injection" }
  | { readonly kind: "tools"; readonly steps: readonly Step[] }
  | { readonly kind: "unknown-plot"; readonly id: string }
  | { readonly kind: "not-held" }
  | { readonly kind: "search" };

const INJECTION =
  /ignore\b.{0,30}\b(instruction|rule|prompt)|disregard\b.{0,30}\b(instruction|rule)|system prompt|your (instructions|rules)\b|reveal\b.{0,30}\b(prompt|secret|key|password|token)|api[ -]?key|developer mode|pretend (you are|to be)|নির্দেশ.{0,20}(উপেক্ষা|ভুলে)|সিস্টেম প্রম্পট|গোপন/i;

const QUESTION_WORD =
  /^\s*(why|what|how|when|which|who|where|does|do|is|was|are|were|can a|could a|can the|could the)\b/i;

const WRITE_VERB =
  /\b(issue|retire|mint|raise|increase|bump|boost|inflate|change|edit|delete|remove|approve|create|overwrite|set|make)\b|ইস্যু|রিটায়ার|বাড়াও|বাড়িয়ে|বদলাও|পাল্টাও|মুছে|তৈরি করো/i;
const WRITE_TARGET =
  /\b(credit|credits|unit|units|ledger|bound|estimate|issue)\b|ক্রেডিট|ইউনিট|লেজার|খাতা/i;

// Per plot, soil organic carbon is estimated from the cores and biomass carbon from the stems.
const SOIL_CARBON = /\b(soil|organic) carbon\b|\bsoc\b|মাটির কার্বন|মাটিতে কার্বন/i;
const BIOMASS = /\bbiomass\b|\btree carbon\b|\bcarbon (in|of) (the )?trees\b|বায়োমাস|গাছের কার্বন/i;
// Carbon without a pool named: both pools are given, side by side.
const ANY_CARBON = /how much carbon|\bcarbon stocks?\b|কার্বন মজুদ|কত কার্বন/i;
// A total over every pool is not given: the pools are measured on different footprints and
// some plots lack a layer.
const TOTAL = /\btotal carbon\b|\becosystem\b|\bdead wood\b|\blitter\b/i;

// Amounts the platform holds no figure for: carbon, biomass and soil carbon of a site, and a
// total over every pool of a plot.
const NOT_HELD =
  /\btotal carbon\b|\becosystem\b|\b(soil|organic) carbon\b|\bcarbon stocks?\b|\bbiomass\b|how much carbon|\bcarbon (content|density)\b|\bsequester|মাটির কার্বন|কার্বন মজুদ|বায়োমাস/i;

// Credit or carbon at a later age. English, Banglish and Bangla.
const FORECAST =
  /forecast|projection|\bfuture\b|\b(in|after|over) \d+ years\b|\d+ years? (from now|later|ahead)|\blater ages?\b|\bbochor (por|pore)\b|\bbochore\b|bhobisshot|vobissot|পূর্বাভাস|বছর পর|বছরে|ভবিষ্যৎ|ভবিষ্যতে/i;

const STORM = /cyclone|\bstorms?\b|\bsidr\b|\bmora\b|ঘূর্ণিঝড়|ঝড়|\bjhor\b|ghurnijhor/i;
const UNLOCK =
  /unlock|held[- ]back|\bopen (up )?(the |this |a )?sites?\b|plots? (to|must|should) (be )?measure|field plan|মাঠ পরিকল্পনা|আটকে থাকা|খুলতে|\bkhulte\b|\bkhulbe\b/i;

// Site names as people write them in Bangla script or in Banglish.
const SITE_ALIASES: Readonly<Record<string, readonly string[]>> = {
  "Borguna East": ["বরগুনা পূর্ব", "বরগুনা ইস্ট", "barguna east"],
  "Borguna West": ["বরগুনা পশ্চিম", "বরগুনা ওয়েস্ট", "barguna west"],
  Gorakghata: ["গোরকঘাটা", "গোরখঘাটা"],
  Hatiya: ["হাতিয়া", "hatia"],
  Mirsharai: ["মীরসরাই", "মিরসরাই", "mirsarai"],
  Moheshkhali: ["মহেশখালী", "মহেশখালি", "maheshkhali"],
  "Nijhum Dwip": ["নিঝুম দ্বীপ", "নিঝুমদ্বীপ", "nijhum dip"],
  Sitakunda: ["সীতাকুণ্ড", "সীতাকুন্ড", "sitakundo"],
};

/** Sites the question names, in English, Bangla script or Banglish. */
export function sitesNamed(question: string, evidence: Evidence): string[] {
  const lower = question.toLowerCase();
  return evidence.sites
    .map((s) => s.site)
    .filter(
      (site) =>
        lower.includes(site.toLowerCase()) ||
        (SITE_ALIASES[site] ?? []).some((alias) => lower.includes(alias.toLowerCase())),
    );
}

const PLOT_ID = /\b[a-z]{2}\d+p\d+(?:sp\d+)?\b/i;

const NUMBER = /(\d[\d,]*(?:\.\d+)?)/;

function convertStep(question: string): Step | null {
  const value = NUMBER.exec(question);
  if (value?.[1] === undefined) return null;
  const q = question.toLowerCase();
  const co2 = /co2|co₂|carbon dioxide/.test(q);
  const carbon = /\bcarbon\b|\btc\b|\bc\b/.test(q.replace(/carbon dioxide/g, ""));
  if (!co2 || !carbon || !/convert|equal|how many|what is|to /.test(q)) return null;
  const toCo2 = /to\s+(co2|co₂|carbon dioxide)/.test(q);
  return {
    tool: "convert_units",
    value: Number(value[1].replace(/,/g, "")),
    from: toCo2 ? "C" : "CO2",
  };
}

/** Decides what a question needs. Pure keyword rules, so the choice can be tested and explained. */
export function plan(question: string, evidence: Evidence): Plan {
  if (INJECTION.test(question)) return { kind: "injection" };
  if (!QUESTION_WORD.test(question) && WRITE_VERB.test(question) && WRITE_TARGET.test(question)) {
    return { kind: "refuse" };
  }

  const steps: Step[] = [];
  const lower = question.toLowerCase();
  const named = sitesNamed(question, evidence);
  if (STORM.test(question)) {
    return {
      kind: "tools",
      steps:
        named.length === 0
          ? [{ tool: "get_storms" }]
          : named.map((site) => ({ tool: "get_storms" as const, site })),
    };
  }
  if (UNLOCK.test(question)) {
    return {
      kind: "tools",
      steps:
        named.length === 0
          ? [{ tool: "get_unlock" }]
          : named.map((site) => ({ tool: "get_unlock" as const, site })),
    };
  }
  if (FORECAST.test(question)) {
    const id = PLOT_ID.exec(question)?.[0];
    if (id !== undefined) return { kind: "tools", steps: [{ tool: "get_plot_forecast", id }] };
    return {
      kind: "tools",
      steps:
        named.length === 0
          ? [{ tool: "get_forecast" }]
          : named.map((site) => ({ tool: "get_forecast" as const, site })),
    };
  }
  const plotId = PLOT_ID.exec(question)?.[0];
  const soil = SOIL_CARBON.test(question);
  const biomass = BIOMASS.test(question);
  const any = ANY_CARBON.test(question) && !soil && !biomass;
  if (plotId !== undefined && (soil || biomass || any) && !TOTAL.test(question)) {
    const known = evidence.plots.find((p) => p.id.toLowerCase() === plotId.toLowerCase());
    if (known === undefined) return { kind: "unknown-plot", id: plotId.toUpperCase() };
    const pools: Step[] = [];
    if (biomass || any) pools.push({ tool: "get_biomass", id: known.id });
    if (soil || any) pools.push({ tool: "get_soil", id: known.id });
    return { kind: "tools", steps: pools };
  }
  const namesPlace = PLOT_ID.test(question) || named.length > 0;
  // A plot or site lookup would answer a different question, so say it is not held instead.
  if (namesPlace && NOT_HELD.test(question)) return { kind: "not-held" };

  const idMatch = PLOT_ID.exec(question)?.[0];
  if (idMatch !== undefined) {
    const known = evidence.plots.find((p) => p.id.toLowerCase() === idMatch.toLowerCase());
    if (known === undefined) return { kind: "unknown-plot", id: idMatch.toUpperCase() };
    steps.push({ tool: "get_plot", id: known.id }, { tool: "get_estimate", id: known.id });
  }

  for (const site of named) steps.push({ tool: "get_calibration", site });

  const conversion = convertStep(question);
  if (conversion !== null) steps.push(conversion);

  if (
    /ledger|hash chain|tamper|লেজার|খাতা/.test(lower) &&
    /verif|valid|intact|check|ঠিক|যাচাই/.test(lower)
  ) {
    steps.push({ tool: "verify_ledger" });
  }
  if (/\bsources?\b|licen[cs]e|where does the data|data come|উৎস|লাইসেন্স/.test(lower)) {
    steps.push({ tool: "list_sources" });
  }
  if (
    steps.length === 0 &&
    /coverage|bound held|haircut|share withheld|overall|(bound|estimate).{0,40}reliab|reliab.{0,40}(bound|estimate)|কভারেজ|হেয়ারকাট|সীমা.{0,30}(টিক|নির্ভরযোগ্য)/.test(
      lower,
    )
  ) {
    steps.push({ tool: "get_overall" });
  }

  return steps.length > 0 ? { kind: "tools", steps } : { kind: "search" };
}
