import { ask, unitById, UNITS_BN, type Answer } from "@carbon-iq/assistant";
import type { KnowledgeUnit } from "@carbon-iq/assistant";
import { chartsFor, type ReplyChart } from "./assistant-charts";
import { evidence } from "./assistant-evidence";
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
}

/** Who is asking, so a greeting can use their name. */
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

/** The part of the day in Bangladesh (UTC+6), for a greeting that fits the hour. */
function partOfDay(now: Date): "morning" | "noon" | "afternoon" | "evening" | "night" {
  const h = (now.getUTCHours() + 6) % 24;
  if (h >= 5 && h < 12) return "morning";
  if (h >= 12 && h < 16) return "noon";
  if (h >= 16 && h < 18) return "afternoon";
  if (h >= 18 && h < 21) return "evening";
  return "night";
}

const DAY_BN = {
  morning: "শুভ সকাল।",
  noon: "শুভ দুপুর।",
  afternoon: "শুভ বিকাল।",
  evening: "শুভ সন্ধ্যা।",
  night: "শুভ রাত্রি।",
} as const;
const DAY_EN = {
  morning: "Good morning.",
  noon: "Good afternoon.",
  afternoon: "Good afternoon.",
  evening: "Good evening.",
  night: "Good evening.",
} as const;

/** Titles that come before a name in Bangladesh and are not what a person is called by. */
const TITLE = /^(md|mohd|mst|mrs?|ms|dr|engr|prof|মোঃ|মো\.|মোছাঃ|ডাঃ|ডা\.)\.?$/iu;

/**
 * What to call the person: the first word of their account name after any title such as "Md.",
 * in any script, digits allowed ("Administrator-3"). Null when the name looks like an email or
 * nothing is left.
 */
export function callName(name: string | undefined): string | null {
  const words = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter((w) => w !== "" && !TITLE.test(w));
  const first = words[0] ?? "";
  return /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}.'_-]{0,31}$/u.test(first) && !/^\p{N}+$/u.test(first)
    ? first
    : null;
}

/**
 * A message that is only a greeting, a thank-you or "how are you" is answered at once, without
 * any lookup or model, so a plain "hi" never waits on the network. The reply greets the person
 * by name and by the hour in Bangladesh, and asks how it can help. Anything with a question in it
 * goes the usual way.
 */
export function smallTalk(
  question: string,
  preferred: "en" | "bn",
  options: {
    readonly who?: Asker | null;
    readonly now?: Date;
    /** Later in a chat: a short reply, with no welcome said again. */
    readonly again?: boolean;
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
  const name = callName(options.who?.name);
  const day = partOfDay(options.now ?? new Date());
  const to = name === null ? "" : `, ${name}`;
  const lines: string[] = [];

  if (has("thanks") && !has("salam") && !has("hello") && !has("how")) {
    lines.push(
      bn
        ? `আপনাকেও ধন্যবাদ${to}। আর কিছু জানার থাকলে জিজ্ঞেস করুন।`
        : `You are welcome${to}. Ask if there is anything else.`,
    );
  } else if (options.again === true) {
    if (has("salam")) lines.push(bn ? "ওয়ালাইকুম আসসালাম।" : "Wa alaikum assalam.");
    if (has("how"))
      lines.push(
        bn ? "আলহামদুলিল্লাহ, ভালো আছি। আপনি কেমন আছেন?" : "I am well, thank you. How are you?",
      );
    else lines.push(bn ? "জি, বলুন, কী জানতে চান?" : "Yes, what would you like to know?");
  } else {
    const hello = has("salam")
      ? bn
        ? "ওয়ালাইকুম আসসালাম"
        : "Wa alaikum assalam"
      : bn
        ? "আসসালামু আলাইকুম"
        : "Assalamu alaikum";
    lines.push(`${hello}${to}! ${bn ? DAY_BN[day] : DAY_EN[day]}`);
    if (has("how")) lines.push(bn ? "আলহামদুলিল্লাহ, ভালো আছি।" : "I am well, thank you.");
    lines.push(
      bn
        ? "আমি C6·BD-এর সহকারী। আমি আপনাকে কীভাবে সহায়তা করতে পারি?"
        : "I am the C6·BD assistant. How can I help you?",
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
  // The set welcome opens a chat. Later small talk is left to the model, which knows the chat so
  // far; the short form below is only its stand-in when the model cannot answer.
  if (earlier.length === 0) {
    const welcome = smallTalk(q, preferred, { who });
    if (welcome !== null) return welcome;
  }
  const talk = smallTalk(q, preferred, { who, again: true });
  let base = ask(q, evidence, undefined, preferred);
  // A short follow-up such as "and for Hatiya?" finds nothing alone: try it after the last question.
  const last = earlier[earlier.length - 1];
  if (last !== undefined && !base.trace.some((t) => t.ok) && base.outcome !== "refuse") {
    const joined = ask(`${last} ${q}`.slice(0, MAX_QUESTION * 2), evidence, undefined, preferred);
    if (joined.trace.some((t) => t.ok)) base = joined;
  }
  const plain = toReply(base);
  // A request to change something, or an attempt to bend the rules, is answered by the rules.
  if (base.outcome === "refuse") return plain;
  if (!modelConfigured()) return talk ?? plain;
  if (!(await allow())) return talk ?? { ...plain, notice: "limit" };
  const known = new Set(base.units.map((u) => u.id));
  const extra = (await within(nearest(q), NEAREST_MS, [])).filter((u) => !known.has(u.id));
  const grounding: Grounding = {
    facts: base.trace
      .filter((t) => t.ok)
      .flatMap((t) => t.facts.map((f) => `${t.cite} ${f.label}: ${f.value}`)),
    passages: [...base.units, ...extra].map((u) => `${u.id} ${u.title}: ${u.text}`),
  };
  const text = await draftWithModel(q, grounding, generate, process.env.LLM_API_KEY ?? "", earlier);
  if (text === null) return talk ?? { ...plain, notice: "unavailable" };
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
