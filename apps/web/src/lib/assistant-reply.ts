import { ask, unitById, UNITS_BN, type Answer } from "@carbon-iq/assistant";
import type { KnowledgeUnit } from "@carbon-iq/assistant";
import { chartsFor, type ReplyChart } from "./assistant-charts";
import { evidence } from "./assistant-evidence";
import { report } from "./estimates";
import {
  callModelUntil,
  draftWithModel,
  modelConfigured,
  REPLY_BUDGET_MS,
  type Generate,
  type Grounding,
} from "./assistant-llm";
import { semanticUnits } from "./semantic";

export const MAX_QUESTION = 500;
/** How many earlier questions are given to the model for context. */
export const MAX_HISTORY = 3;

export interface Reply {
  readonly outcome: "answer" | "abstain" | "refuse";
  readonly language: "en" | "bn";
  readonly text: string;
  readonly sources: readonly {
    readonly id: string;
    readonly title: string | null;
    readonly source: string | null;
    readonly reviewed: boolean;
  }[];
  readonly lookups: readonly {
    readonly tool: string;
    readonly args: string;
    readonly found: boolean;
  }[];
  readonly blocked: string | null;
  /** Who wrote the reply: the rule engine, or a language model working from the same lookups. */
  readonly engine: "rules" | "model";
  /** True when the reply is a general explanation and not from the survey records. */
  readonly general: boolean;
  /** Why the model was not used, when the person should know. */
  readonly notice: "limit" | "unavailable" | null;
  /** Charts of the figures the lookups returned; built here, never written by the model. */
  readonly charts: readonly ReplyChart[];
  /** Questions the person can tap to ask next. Older saved replies have none. */
  readonly suggestions?: readonly string[];
}

/** Who is asking, so a greeting can use their name and suggest questions that fit their work. */
export interface Asker {
  readonly name: string;
  readonly roles: readonly string[];
}

function toReply(a: Answer, over: Partial<Reply> = {}): Reply {
  return {
    outcome: a.outcome,
    language: a.language,
    text: a.text,
    sources: a.citations.map((id) => {
      const unit = unitById(id);
      return {
        id,
        title: (a.language === "bn" ? UNITS_BN[id]?.title : undefined) ?? unit?.title ?? null,
        source: unit?.source ?? null,
        reviewed: unit !== undefined && unit.reviewer !== null,
      };
    }),
    lookups: a.trace.map((t) => ({
      tool: t.tool,
      args:
        Object.entries(t.args)
          .map(([k, v]) => `${k}=${v}`)
          .join(", ") || "none",
      found: t.ok,
    })),
    blocked: a.blocked,
    engine: "rules",
    general: false,
    notice: null,
    charts: a.outcome === "answer" ? chartsFor(a.trace, evidence) : [],
    ...over,
  };
}

/** Longest wait for passages found by meaning; the keyword search stands alone after that. */
const NEAREST_MS = 6_000;

const SALAM =
  /^(as+[\s-]*s?alam+u?[\s-]*a?l[ae]i?kum+|salam+|slm|আস+সালাম+ু?\s*আলাই?কুম|আসসালামু আলাইকুম|সালাম)/;
const HELLO =
  /^(hi+|hello+|hey+|hiya|good (morning|afternoon|evening)|হাই|হ্যালো|হেলো|শুভ (সকাল|দুপুর|বিকাল|সন্ধ্যা)|নমস্কার|nomoskar|adab|আদাব)$/;
const THANKS = /^(thanks?( you)?|thank u|thx|ধন্যবাদ|dhonnobad|শুকরিয়া|shukriya)$/;
const HOW_ARE_YOU =
  /^(how are you|how r u|kemon achen?|kemon acho|ki obostha|কেমন আছেন|কেমন আছো|কী অবস্থা|কি অবস্থা)$/;

const BANGLA = /[\u0980-\u09FF]/;
const BANGLISH = /\b(kemon|achen|acho|apni|ami|dhonnobad|nomoskar|adab|obostha)\b/;

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const bnNumber = (n: number): string => String(n).replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);

/** The part of the day in Bangladesh (UTC+6), for a greeting that fits the hour. */
function partOfDay(now: Date): "morning" | "noon" | "afternoon" | "evening" | null {
  const h = (now.getUTCHours() + 6) % 24;
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 16) return "noon";
  if (h >= 16 && h < 18) return "afternoon";
  if (h >= 18 && h < 21) return "evening";
  return null;
}

const DAY_BN = {
  morning: "শুভ সকাল।",
  noon: "শুভ দুপুর।",
  afternoon: "শুভ বিকাল।",
  evening: "শুভ সন্ধ্যা।",
} as const;
const DAY_EN = {
  morning: "Good morning.",
  noon: "Good afternoon.",
  afternoon: "Good afternoon.",
  evening: "Good evening.",
} as const;

/** Questions that route to a lookup, picked for what each kind of user usually needs. */
const SUGGEST: Record<"landowner" | "buyer" | "checker" | "other", { bn: string[]; en: string[] }> =
  {
    landowner: {
      bn: ["২০ বছর পর ক্রেডিট কত হবে?", "নিম্নসীমা মানে কী?", "মীরসরাই খুলতে কয়টা প্লট মাপতে হবে?"],
      en: [
        "What is the credit forecast for Hatiya?",
        "Why is the credit lower than the estimate for WT1P3SP1?",
        "How reliable is the bound at Mirsharai?",
      ],
    },
    buyer: {
      bn: ["হাতিয়ার ক্রেডিটের পূর্বাভাস কত?", "খাতা ঠিক আছে কি? যাচাই করুন।", "নিম্নসীমা মানে কী?"],
      en: [
        "What is the credit forecast for Hatiya?",
        "Is the ledger intact? Verify it.",
        "How reliable is the bound at Mirsharai?",
      ],
    },
    checker: {
      bn: [
        "মীরসরাইয়ে নিম্নসীমা কতটা নির্ভরযোগ্য?",
        "খাতা ঠিক আছে কি? যাচাই করুন।",
        "WT1P3SP1-এর ক্রেডিট হিসাবের চেয়ে কম কেন?",
      ],
      en: [
        "How reliable is the bound at Mirsharai?",
        "Is the ledger intact? Verify it.",
        "Why is the credit lower than the estimate for WT1P3SP1?",
      ],
    },
    other: {
      bn: [
        "২০ বছর পর ক্রেডিট কত হবে?",
        "মীরসরাইয়ে নিম্নসীমা কতটা নির্ভরযোগ্য?",
        "খাতা ঠিক আছে কি? যাচাই করুন।",
      ],
      en: [
        "What is the credit forecast for Hatiya?",
        "How reliable is the bound at Mirsharai?",
        "Is the ledger intact? Verify it.",
      ],
    },
  };

function kindOf(roles: readonly string[]): keyof typeof SUGGEST {
  if (roles.includes("landowner")) return "landowner";
  if (roles.includes("buyer")) return "buyer";
  if (roles.some((r) => r === "auditor" || r === "registry" || r === "regulator")) return "checker";
  return "other";
}

/** The first name, when it looks like a name and not an address or a code. */
function firstName(name: string | undefined): string | null {
  const first = (name ?? "").trim().split(/\s+/)[0] ?? "";
  return /^[\p{L}][\p{L}.'-]{1,23}$/u.test(first) ? first : null;
}

/**
 * A message that is only a greeting, a thank-you or "how are you" is answered at once, without
 * any lookup or model, so a plain "hi" never waits on the network. The reply greets by name and
 * by the hour, says in one line what the assistant can do from the records, and offers questions
 * that fit the person's work. Anything with a question in it goes the usual way.
 */
export function smallTalk(
  question: string,
  preferred: "en" | "bn",
  options: {
    readonly who?: Asker | null;
    readonly earlier?: readonly string[];
    readonly now?: Date;
  } = {},
): Reply | null {
  const t = question
    .toLowerCase()
    .replace(/[!?.,।:;'"()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (t === "" || t.length > 60) return null;
  // Split a greeting followed by "how are you" into its parts, so both forms are caught.
  const parts = t
    .split(/\s(?=how are you|how r u|kemon|কেমন|কী অবস্থা|কি অবস্থা|ki obostha)/)
    .map((x) => x.trim());
  const kinds = parts.map((x) =>
    SALAM.test(x) &&
    x
      .replace(SALAM, "")
      .trim()
      .replace(/^(wa|o)\s*/, "") === ""
      ? "salam"
      : HELLO.test(x)
        ? "hello"
        : THANKS.test(x)
          ? "thanks"
          : HOW_ARE_YOU.test(x)
            ? "how"
            : null,
  );
  if (kinds.some((k) => k === null)) return null;
  const bn = BANGLA.test(question) || BANGLISH.test(t) || preferred === "bn";
  const has = (k: string): boolean => kinds.includes(k as (typeof kinds)[number]);
  const name = firstName(options.who?.name);
  const day = partOfDay(options.now ?? new Date());
  const again = (options.earlier ?? []).length > 0;
  const suggestions = SUGGEST[kindOf(options.who?.roles ?? [])][bn ? "bn" : "en"];
  const lines: string[] = [];

  const hello = has("salam")
    ? bn
      ? "ওয়ালাইকুম আসসালাম"
      : "Wa alaikum assalam"
    : has("hello") || has("how")
      ? bn
        ? "আসসালামু আলাইকুম"
        : "Assalamu alaikum"
      : null;
  if (hello !== null) {
    const opening = `${hello}${name === null ? "" : `, ${name}`}!`;
    lines.push(day === null || again ? opening : `${opening} ${bn ? DAY_BN[day] : DAY_EN[day]}`);
  }
  if (has("how"))
    lines.push(bn ? "আলহামদুলিল্লাহ, ভালো আছি। আপনি কেমন আছেন?" : "I am well, thank you. And you?");
  if (has("thanks") && hello === null) {
    lines.push(
      bn
        ? `আপনাকেও ধন্যবাদ${name === null ? "" : `, ${name}`}। আর কিছু জানার থাকলে জিজ্ঞেস করুন।`
        : `You are welcome${name === null ? "" : `, ${name}`}. Ask if there is anything else.`,
    );
  } else if (again) {
    lines.push(bn ? "বলুন, কী জানতে চান?" : "What would you like to know?");
  } else {
    const { plots, sites } = report.overall;
    lines.push(
      bn
        ? `আমি C6·BD-এর সহকারী। ${bnNumber(sites)}টি এলাকার ${bnNumber(plots)}টি প্লটের রেকর্ড দেখে উত্তর দিই: প্লটের হিসাব, ২০ বছরের ক্রেডিট, কোন এলাকা কতটা নির্ভরযোগ্য, আর খাতা ঠিক আছে কি না। নিচের যেকোনো একটা দিয়ে শুরু করতে পারেন।`
        : `I am the C6·BD assistant. I answer from the records of ${String(plots)} plots at ${String(sites)} sites: a plot's estimate, credits over 20 years, how reliable each site is, and whether the ledger is intact. You could start with one of these.`,
    );
  }
  return {
    outcome: "answer",
    language: bn ? "bn" : "en",
    text: lines.join("\n"),
    sources: [],
    lookups: [],
    blocked: null,
    engine: "rules",
    general: true,
    notice: null,
    charts: [],
    suggestions,
  };
}

/** Waits for a promise only so long, then goes on with the fallback value. */
async function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<T>((resolve) => {
    timer = setTimeout(() => {
      resolve(fallback);
    }, ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** The rule engine alone: cited lookups, no model. Used for the checks and as the fallback. */
export function reply(question: string, preferred: "en" | "bn" = "en"): Reply {
  return toReply(ask(question.trim().slice(0, MAX_QUESTION), evidence, undefined, preferred));
}

/**
 * The reply a person gets. The rule engine looks things up first; a language model then writes
 * the answer from those lookups and the site guide, in the person's language and in plain
 * words. Every number it writes must come from the lookups or the guide. If the model is off,
 * over the daily limit, fails, or writes a number nobody gave it, the rule engine's answer is
 * returned, so the assistant never goes silent and never invents a figure.
 */
export async function replyWithModel(
  question: string,
  preferred: "en" | "bn",
  /** Takes one reply from the person's daily allowance; false when it is used up. */
  allow: () => Promise<boolean>,
  generate: Generate = callModelUntil(Date.now() + REPLY_BUDGET_MS),
  /** The person's own earlier questions in this chat, oldest first. Their answers are not sent. */
  history: readonly string[] = [],
  /** Passages nearest in meaning to the question; empty when the embedding service is off. */
  nearest: (question: string) => Promise<KnowledgeUnit[]> = (x) => semanticUnits(x),
  /** The signed-in person, for a greeting by name; null in tests and local runs. */
  who: Asker | null = null,
): Promise<Reply> {
  const q = question.trim().slice(0, MAX_QUESTION);
  const earlier = history.slice(-MAX_HISTORY).map((h) => h.trim().slice(0, MAX_QUESTION));
  const chat = smallTalk(q, preferred, { who, earlier });
  if (chat !== null) return chat;
  let base = ask(q, evidence, undefined, preferred);
  // A short follow-up such as "and for Hatiya?" finds nothing alone: try it after the last question.
  const last = earlier[earlier.length - 1];
  if (last !== undefined && !base.trace.some((t) => t.ok) && base.outcome !== "refuse") {
    const joined = ask(`${last} ${q}`.slice(0, MAX_QUESTION * 2), evidence, undefined, preferred);
    if (joined.trace.some((t) => t.ok)) base = joined;
  }
  const plain = toReply(base);
  // A request to change something, or an attempt to bend the rules, is answered by the rules.
  if (base.outcome === "refuse" || !modelConfigured()) return plain;
  if (!(await allow())) return { ...plain, notice: "limit" };
  const known = new Set(base.units.map((u) => u.id));
  const extra = (await within(nearest(q), NEAREST_MS, [])).filter((u) => !known.has(u.id));
  const grounding: Grounding = {
    facts: base.trace
      .filter((t) => t.ok)
      .flatMap((t) => t.facts.map((f) => `${t.cite} ${f.label}: ${f.value}`)),
    passages: [...base.units, ...extra].map((u) => `${u.id} ${u.title}: ${u.text}`),
  };
  const text = await draftWithModel(q, grounding, generate, process.env.LLM_API_KEY ?? "", earlier);
  if (text === null) return { ...plain, notice: "unavailable" };
  const fromRecords = grounding.facts.length > 0 || grounding.passages.length > 0;
  const shown = toReply({ ...base, citations: [...base.citations, ...extra.map((u) => u.id)] });
  return toReply(base, {
    sources: shown.sources,
    outcome: "answer",
    text,
    engine: "model",
    general: !fromRecords,
    blocked: null,
  });
}
