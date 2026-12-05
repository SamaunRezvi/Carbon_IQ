import Link from "next/link";
import type { ReactNode } from "react";

export type Basis = "Measured" | "Estimated" | "Simulated" | "Drawn";

const SHAPE: Record<Basis, string> = {
  Measured: "pv-chip--measured",
  Estimated: "pv-chip--estimated",
  Simulated: "pv-chip--simulated",
  Drawn: "pv-chip--drawn",
};

/** Status label. The label text carries the meaning, colour and shape only help. */
export function Chip({ basis }: { readonly basis: Basis }) {
  return <span className={`pv-chip ${SHAPE[basis]}`}>{basis}</span>;
}

interface SplitProps {
  readonly estimate: number;
  readonly lower: number;
  readonly label: string;
}

const whole = (v: number): string => Math.round(v).toLocaleString("en");

/** The estimate and the part a credit could use. The withheld part is hatched. */
export function Split({ estimate, lower, label }: SplitProps) {
  const kept = estimate === 0 ? 0 : Math.min(1, lower / estimate);
  return (
    <figure className="pv-split" aria-label={label}>
      <div className="pv-split-bar">
        <span className="pv-split-kept" style={{ width: `${(kept * 100).toFixed(2)}%` }} />
        <span className="pv-split-held" style={{ width: `${((1 - kept) * 100).toFixed(2)}%` }} />
      </div>
      <figcaption>
        <span>
          <b>{whole(lower)}</b> creditable ({(kept * 100).toFixed(1)}%)
        </span>
        <span>
          <b>{whole(estimate - lower)}</b> withheld ({((1 - kept) * 100).toFixed(1)}%)
        </span>
      </figcaption>
    </figure>
  );
}

export function Empty({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <div className="pv-empty">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

export function Kpi({
  label,
  value,
  note,
}: {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}) {
  return (
    <div className="pv-kpi">
      <dt>{label}</dt>
      <dd>{value}</dd>
      <small>{note}</small>
    </div>
  );
}

export interface NavItem {
  readonly label: string;
  readonly href: string;
  readonly current?: boolean;
}

export function Shell({
  title,
  kicker,
  nav,
  children,
}: {
  readonly title: string;
  readonly kicker: string;
  readonly nav: readonly NavItem[];
  readonly children: ReactNode;
}) {
  return (
    <div className="pv-shell">
      <aside className="pv-side">
        <Link href="/preview" className="pv-brand">
          Carbon_IQ
        </Link>
        <p className="pv-kicker">{kicker}</p>
        <nav aria-label="Workspace">
          {nav.map((n) => (
            <Link
              key={n.label}
              href={n.href}
              aria-current={n.current === true ? "page" : undefined}
            >
              {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <main className="pv-content">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}
