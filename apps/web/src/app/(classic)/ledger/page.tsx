import type { Metadata } from "next";
import Link from "next/link";
import { whole } from "../../../lib/estimates";
import { ruleChecks } from "../../../lib/rule-check";
import { sandbox } from "../../../lib/sandbox";

export const metadata: Metadata = { title: "Ledger | Carbon_IQ" };

const short = (hash: string): string => `${hash.slice(0, 10)}...`;

interface Props {
  readonly searchParams: Promise<{ tamper?: string }>;
}

export default async function LedgerPage({ searchParams }: Props) {
  const { tamper } = await searchParams;
  const requested = tamper === undefined ? null : Number.parseInt(tamper, 10);
  const demo = sandbox(Number.isInteger(requested) ? requested : null);
  const { plot, checks } = ruleChecks();
  const { verification } = demo;

  return (
    <main className="wide">
      <p>
        <Link href="/">Carbon_IQ</Link> / Ledger
      </p>
      <h1>Ledger and credit rules</h1>
      <p className="lede">
        Every credit unit would be written to an append-only ledger. Each entry carries the hash of
        the one before it, so changing any past entry breaks every entry after it and anyone can
        detect that by recomputing the hashes.
      </p>

      <h2>Real credit units</h2>
      <dl className="tiles">
        <div>
          <dt>Units issued</dt>
          <dd>0</dd>
        </div>
      </dl>
      <p>
        No unit has been issued, and none can be yet, for two reasons. No consent from a plot owner
        is on record, and the current estimates are a tree-size index, not tonnes of CO2e. The rules
        below refuse both cases. They are run now and nothing is stored. The first, second and last
        rows use the real estimate for plot {plot.id} ({plot.site}). The consent row is a
        simulation, because no real unit in tonnes of CO2e exists to test it on.
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Action</th>
            <th scope="col">Result</th>
            <th scope="col">Reason</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((c) => (
            <tr key={c.title}>
              <th scope="row">{c.title}</th>
              <td>{c.outcome === "accepted" ? "Accepted" : "Refused"}</td>
              <td>{c.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        Estimate for {plot.id}: {whole(plot.point)}, lower bound {whole(plot.lower)} (index units).
      </p>

      <h2>Try the ledger: simulation</h2>
      <p className="banner">
        Simulation. The units, plots and quantities below are invented to show how the ledger works.
        They are not real credits and are not used in any calculation.
      </p>
      <table className="chain">
        <thead>
          <tr>
            <th scope="col" className="num">
              Entry
            </th>
            <th scope="col">Event</th>
            <th scope="col">Unit</th>
            <th scope="col">Previous hash</th>
            <th scope="col">Hash</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {demo.entries.map((e) => {
            const payload = e.payload as { type: string; unitId: string };
            const broken = !verification.valid && verification.index === e.index;
            return (
              <tr key={e.index} className={broken ? "bad" : undefined}>
                <td className="num">{e.index}</td>
                <td>{payload.type}</td>
                <td>{payload.unitId}</td>
                <td className="hash">{short(e.prevHash)}</td>
                <td className="hash">{short(e.hash)}</td>
                <td>
                  {demo.tampered === e.index ? (
                    "edited"
                  ) : (
                    <Link href={`/ledger?tamper=${String(e.index)}`}>Edit this entry</Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <p role="status" className={verification.valid ? "verdict ok" : "verdict fail"}>
        {verification.valid
          ? "Verification passed: every hash matches and every entry links to the one before."
          : `Verification failed at entry ${String(verification.index)} (${verification.reason} mismatch). Entries from there on cannot be trusted.`}
      </p>
      {demo.tampered !== null && (
        <p>
          <Link href="/ledger">Undo the edit</Link>
        </p>
      )}
      <p className="note">
        Merkle root of the entry hashes: <span className="hash">{demo.root}</span>. Publishing this
        one value lets anyone later prove that a given entry was part of the ledger.
      </p>
    </main>
  );
}
