import type { Queryable } from "../db.js";
import type { LedgerKind } from "./context.js";

export interface ProjectView {
  readonly code: string;
  readonly name: string;
  readonly site: string;
  readonly ledger: LedgerKind;
  readonly plots: readonly {
    readonly code: string;
    readonly consent: string;
    readonly unit: string | null;
  }[];
}

/** A project holder's own projects with the consent state and open unit of each plot. */
export async function ownerProjects(q: Queryable, ownerId: string): Promise<ProjectView[]> {
  const rows = (
    await q.query<{
      code: string;
      name: string;
      site: string;
      ledger: LedgerKind;
      plot: string;
      consent: string | null;
      unit: string | null;
    }>(
      `SELECT pr.code, pr.name, s.name AS site, pr.ledger, p.code AS plot,
              (SELECT CASE WHEN bool_or(c.status = 'withdrawn') THEN 'withdrawn'
                           WHEN bool_or(c.status = 'pending') THEN 'pending'
                           WHEN count(*) > 0 THEN 'granted' END
                 FROM (SELECT DISTINCT ON (party_name) status FROM consent
                        WHERE plot_id = p.id AND ledger = pr.ledger ORDER BY party_name, id DESC) c) AS consent,
              (SELECT code FROM credit_unit WHERE plot_id = p.id AND ledger = pr.ledger AND state <> 'rejected' LIMIT 1) AS unit
         FROM project pr JOIN site s ON s.id = pr.site_id
         JOIN project_plot pp ON pp.project_id = pr.id JOIN plot p ON p.id = pp.plot_id
        WHERE pr.owner_id = $1 ORDER BY pr.id DESC, p.code`,
      [ownerId],
    )
  ).rows;
  const byCode = new Map<
    string,
    ProjectView & { plots: { code: string; consent: string; unit: string | null }[] }
  >();
  for (const r of rows) {
    const project = byCode.get(r.code) ?? {
      code: r.code,
      name: r.name,
      site: r.site,
      ledger: r.ledger,
      plots: [],
    };
    project.plots.push({ code: r.plot, consent: r.consent ?? "none", unit: r.unit });
    byCode.set(r.code, project);
  }
  return [...byCode.values()];
}

export interface PlotChoice {
  readonly code: string;
  readonly site: string;
  readonly position: string | null;
  readonly age: number | null;
}

/** Surveyed plots with an estimate that no project on this ledger has claimed. */
export async function freePlots(q: Queryable, ledger: LedgerKind): Promise<PlotChoice[]> {
  return (
    await q.query<PlotChoice>(
      `SELECT p.code, s.name AS site, p.attributes->>'position' AS position, (p.attributes->>'ageYears')::float AS age
         FROM plot p JOIN site s ON s.id = p.site_id
        WHERE p.code IS NOT NULL AND EXISTS (SELECT 1 FROM estimate e WHERE e.plot_id = p.id)
          AND NOT EXISTS (SELECT 1 FROM project_plot pp WHERE pp.plot_id = p.id AND pp.ledger = $1)
        ORDER BY s.name, p.code`,
      [ledger],
    )
  ).rows;
}

export async function siteNames(q: Queryable): Promise<string[]> {
  return (await q.query<{ name: string }>("SELECT name FROM site ORDER BY name")).rows.map(
    (r) => r.name,
  );
}
