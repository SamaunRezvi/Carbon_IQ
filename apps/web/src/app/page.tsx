import Link from "next/link";

export default function HomePage() {
  return (
    <main>
      <h1>Carbon_IQ</h1>
      <p className="lede">
        Carbon credits for Bangladesh that an auditor can check, and that never claim more than the
        evidence supports.
      </p>
      <span className="status">Under development</span>
      <p>
        <Link href="/dashboard">Dashboard</Link>
        <br />
        <Link href="/map">Surveyed plots on the map</Link>
        <br />
        <Link href="/estimates">Estimates and reliability by site</Link>
        <br />
        <Link href="/ledger">Ledger and credit rules</Link>
        <br />
        <Link href="/simulator">Attack simulator</Link>
        <br />
        <Link href="/assistant">Auditor assistant</Link>
      </p>

      <h2>How a credit is decided</h2>
      <ul>
        <li>The credit is the lower bound of the estimate, not the estimate itself.</li>
        <li>Every bound is calibrated on sites the model has not seen.</li>
        <li>Each credit unit is recorded on a hash-chained ledger anyone can re-verify.</li>
      </ul>
    </main>
  );
}
