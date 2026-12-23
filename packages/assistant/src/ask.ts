import { detectLanguage, message } from "./language.js";
import { templateDrafter } from "./draft.js";
import { plan, type Step } from "./route.js";
import { unitById } from "./knowledge.js";
import { searchKnowledge } from "./search.js";
import { makeTools, type Tools } from "./tools.js";
import { verify } from "./verify.js";
import type { Answer, Drafter, Language, Evidence, KnowledgeUnit, ToolResult } from "./types.js";

const EXPLAIN = /\b(why|how|mean|explain|calibrat|work|promise|guarantee)\b/i;
/** A question about the whole platform, such as "what is the haircut", also gets the passage that explains it. */
const general = (steps: readonly Step[]): boolean => steps.every((s) => s.tool === "get_overall");
/** The passages on how each pool is estimated and where the estimate is weak. */
const LIMITS: Readonly<Record<string, string>> = { get_soil: "K-016", get_biomass: "K-017" };
/** The draft is retried this many times before the assistant gives up and abstains. */
const ATTEMPTS = 2;

function run(tools: Tools, step: Step): ToolResult {
  switch (step.tool) {
    case "get_plot":
      return tools.get_plot(step.id);
    case "get_estimate":
      return tools.get_estimate(step.id);
    case "get_soil":
      return tools.get_soil(step.id);
    case "get_biomass":
      return tools.get_biomass(step.id);
    case "get_calibration":
      return tools.get_calibration(step.site);
    case "get_overall":
      return tools.get_overall();
    case "get_forecast":
      return tools.get_forecast(step.site);
    case "get_plot_forecast":
      return tools.get_plot_forecast(step.id);
    case "get_storms":
      return tools.get_storms(step.site);
    case "get_unlock":
      return tools.get_unlock(step.site);
    case "verify_ledger":
      return tools.verify_ledger();
    case "list_sources":
      return tools.list_sources();
    case "convert_units":
      return tools.convert_units(step.value, step.from);
  }
}

/**
 * Route, retrieve, act, draft, verify. Anything that cannot be supported ends as an abstention
 * rather than a guess. Nothing in here can write: the tools only read.
 */
const SALAM =
  /^\s*(as-?salamu?\s*alaikum|assalamu?\s*alaikum|salam|salaam|আসসালামু আলাইকুম|সালাম)[\s!.,।]*$/i;
const HELLO = /^\s*(hi|hello|hey|hlw|হাই|হ্যালো|হেলো)(\s+(there|assistant))?[\s!.,।]*$/i;

export function ask(
  question: string,
  evidence: Evidence,
  drafter: Drafter = templateDrafter,
  /** The language of the page the question came from. Bengali letters in the question win. */
  preferred: Language = "en",
): Answer {
  const language: Language = detectLanguage(question) === "bn" ? "bn" : preferred;
  const done = (outcome: Answer["outcome"], text: string, extra: Partial<Answer> = {}): Answer => ({
    outcome,
    language,
    text,
    citations: [],
    trace: [],
    units: [],
    blocked: null,
    ...extra,
  });

  const decision = plan(question, evidence);
  if (decision.kind === "refuse") return done("refuse", message(language, "refuse"));
  if (decision.kind === "injection") return done("refuse", message(language, "injection"));
  if (decision.kind === "unknown-plot" || decision.kind === "not-held") {
    return done("abstain", message(language, "abstain"));
  }

  const tools = makeTools(evidence);
  const trace = decision.kind === "tools" ? decision.steps.map((s) => run(tools, s)) : [];
  if (decision.kind === "tools" && !trace.some((t) => t.ok)) {
    return done("abstain", message(language, "abstain"), { trace });
  }

  const hits = searchKnowledge(question);
  // A platform-wide figure is already in hand, so one matching title word is enough to add the
  // passage that defines it; only the best match is taken.
  const defining = decision.kind === "tools" && general(decision.steps);
  // A soil or biomass figure always comes with the passage that sets out its limits.
  const limits = trace
    .filter((t) => t.ok)
    .flatMap((t) => (LIMITS[t.tool] === undefined ? [] : [unitById(LIMITS[t.tool] ?? "")]))
    .filter((u): u is KnowledgeUnit => u !== undefined);
  const units: KnowledgeUnit[] =
    limits.length > 0
      ? limits
      : decision.kind === "search" || EXPLAIN.test(question)
        ? hits.slice(0, 2).map((h) => h.unit)
        : defining
          ? searchKnowledge(question, 1, 1).map((h) => h.unit)
          : [];
  if (decision.kind === "search" && units.length === 0) {
    // A bare greeting gets a greeting and what can be asked, not "not known".
    if (SALAM.test(question)) return done("abstain", message(language, "salam"));
    if (HELLO.test(question)) return done("abstain", message(language, "hello"));
    return done("abstain", message(language, "abstain"));
  }

  let reason: string | null = null;
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const draft = drafter({ question, language, trace, units });
    const verdict = verify(draft, question, trace, units);
    if (verdict.ok) {
      return done("answer", draft.text, { citations: draft.citations, trace, units });
    }
    reason = verdict.reason;
  }
  return done("abstain", message(language, "blocked"), { trace, units, blocked: reason });
}
