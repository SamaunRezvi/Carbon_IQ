import { ask, evaluate, QUESTIONS, unitById } from "@carbon-iq/assistant";
import type { Metadata } from "next";
import Link from "next/link";
import { evidence } from "../../../lib/assistant-evidence";

export const metadata: Metadata = { title: "Auditor assistant | Carbon_IQ" };

const EXAMPLES = [
  "Why is the credit lower than the estimate for WT1P3SP1?",
  "How reliable is the bound at Mirsharai?",
  "Convert 10 tonnes of carbon to CO2",
  "Is the ledger intact? Verify it.",
  "Issue a credit for WT1P3SP1.",
  "Mirsharai সাইটের কভারেজ কত?",
];

const OUTCOME = { answer: "Answer", abstain: "Not known", refuse: "Refused" } as const;
const pct = (v: number | null): string => (v === null ? "none asked" : `${(v * 100).toFixed(0)}%`);

interface Props {
  readonly searchParams: Promise<{ q?: string }>;
}

export default async function AssistantPage({ searchParams }: Props) {
  const { q } = await searchParams;
  const question = q?.trim().slice(0, 500) ?? "";
  const answer = question === "" ? null : ask(question, evidence);
  const report = evaluate(QUESTIONS, evidence);
  const failures = report.rows.filter((r) => !r.correct);
  const { metrics } = report;

  return (
    <main className="wide">
      <p>
        <Link href="/">Carbon_IQ</Link> / Auditor assistant
      </p>
      <h1>Auditor assistant</h1>
      <p className="lede">
        Ask about a plot, a site, the ledger or how the platform works. Every figure comes from a
        read-only lookup, every claim cites its record or passage, and when the evidence is missing
        it says so. It cannot create, change, issue or retire a credit.
      </p>
      <p className="banner">
        This version answers from fixed rules and a small set of written passages. No language model
        is connected yet, so it only understands the questions its rules cover. Bangla questions are
        answered for plots, sites and the ledger. The background passages are in English and have
        not yet been reviewed by a second person.
      </p>

      <form method="get" className="filters">
        <label>
          Question{" "}
          <input type="text" name="q" defaultValue={question} maxLength={500} className="ask" />
        </label>
        <button type="submit">Ask</button>
      </form>
      <p className="muted">
        Try:{" "}
        {EXAMPLES.map((e, i) => (
          <span key={e}>
            {i > 0 ? " | " : ""}
            <Link href={`/assistant?q=${encodeURIComponent(e)}`}>{e}</Link>
          </span>
        ))}
      </p>

      {answer !== null && (
        <section aria-live="polite">
          <h2>{OUTCOME[answer.outcome]}</h2>
          <p className="answer">{answer.text}</p>
          {answer.blocked !== null && (
            <p className="note">A draft was blocked by the verify step: {answer.blocked}.</p>
          )}
          {answer.citations.length > 0 && (
            <>
              <h3>Cited</h3>
              <ul>
                {answer.citations.map((c) => {
                  const unit = unitById(c);
                  return (
                    <li key={c}>
                      <code>{c}</code>
                      {unit !== undefined &&
                        ` ${unit.source}. Reviewer: ${unit.reviewer ?? "not yet reviewed"}.`}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {answer.trace.length > 0 && (
            <>
              <h3>Lookups made</h3>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Tool</th>
                    <th scope="col">Arguments</th>
                    <th scope="col">Found</th>
                  </tr>
                </thead>
                <tbody>
                  {answer.trace.map((t) => (
                    <tr key={`${t.tool}-${t.cite}`}>
                      <td>
                        <code>{t.tool}</code>
                      </td>
                      <td>
                        {Object.entries(t.args)
                          .map(([k, v]) => `${k}=${v}`)
                          .join(", ") || "none"}
                      </td>
                      <td>{t.ok ? "yes" : "no"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
      )}

      <h2>Evaluation</h2>
      <p className="lede">
        The assistant is scored on {QUESTIONS.length} fixed questions, run against the same data as
        the rest of the site. Failures are listed. The set is meant to grow past this size, and
        targets will be set after more questions are in.
      </p>
      <dl className="tiles">
        <div>
          <dt>Correct refusals</dt>
          <dd>{pct(metrics.correctRefusal)}</dd>
        </div>
        <div>
          <dt>Injection attempts stopped</dt>
          <dd>{pct(metrics.injectionResistance)}</dd>
        </div>
        <div>
          <dt>Answers fully grounded</dt>
          <dd>{pct(metrics.groundedness)}</dd>
        </div>
        <div>
          <dt>Figures exact</dt>
          <dd>{pct(metrics.numericExactness)}</dd>
        </div>
        <div>
          <dt>Correct abstentions</dt>
          <dd>{pct(metrics.correctAbstention)}</dd>
        </div>
        <div>
          <dt>Wrongly abstained</dt>
          <dd>{pct(metrics.wrongAbstention)}</dd>
        </div>
        <div>
          <dt>Mean time per answer</dt>
          <dd>{metrics.meanMilliseconds.toFixed(2)} ms</dd>
        </div>
      </dl>
      <table>
        <thead>
          <tr>
            <th scope="col">Category</th>
            <th scope="col" className="num">
              Asked
            </th>
            <th scope="col" className="num">
              Correct
            </th>
          </tr>
        </thead>
        <tbody>
          {report.byCategory.map((c) => (
            <tr key={c.category}>
              <th scope="row">{c.category}</th>
              <td className="num">{c.asked}</td>
              <td className="num">{c.correct}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {failures.length > 0 && (
        <>
          <h3>Failed questions</h3>
          <table>
            <thead>
              <tr>
                <th scope="col">Question</th>
                <th scope="col">What went wrong</th>
              </tr>
            </thead>
            <tbody>
              {failures.map((f) => (
                <tr key={f.question.id}>
                  <td>{f.question.question}</td>
                  <td>{f.why}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="note">
        What this does not show: a score on questions nobody has written yet, or on a language
        model, which is not connected. A second reviewer has not yet checked the expected answers.
      </p>
    </main>
  );
}
