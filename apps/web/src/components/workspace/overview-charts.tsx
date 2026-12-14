import type { LedgerOverview } from "@carbon-iq/db";
import { Chart, type DataTable } from "@/components/Chart";
import { report } from "@/lib/estimates";
import type { Tr } from "@/lib/messages/workspace";
import type { RoleKey } from "@/lib/site-roles";

const MODEL_SOURCE = "estimates.json, from the model service run on the Figshare tree surveys";
const LEDGER_SOURCE = "The platform ledger (main), read when the page opened";
const TARGET = 0.9;
const RED = "#d55e00";
const BLUE = "#0072b2";
const AMBER = "#e69f00";
const GREEN = "#009e73";
const PINK = "#cc79a7";

const round = (n: number, digits = 1): number => Number(n.toFixed(digits));

/** Per site: the average estimate split into what a credit could use and what is withheld. */
function creditable() {
  const bySite = new Map<string, { n: number; point: number; lower: number }>();
  for (const p of report.plots) {
    const s = bySite.get(p.site) ?? { n: 0, point: 0, lower: 0 };
    s.n += 1;
    s.point += p.point;
    s.lower += p.lower;
    bySite.set(p.site, s);
  }
  const rows = [...bySite.entries()]
    .map(([site, s]) => ({
      site,
      lower: round(s.lower / s.n),
      withheld: round((s.point - s.lower) / s.n),
    }))
    .sort((a, b) => a.lower + a.withheld - (b.lower + b.withheld));
  const option = {
    color: [GREEN, AMBER],
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    legend: { top: 0 },
    grid: { left: 8, right: 16, top: 40, bottom: 36, containLabel: true },
    xAxis: {
      type: "value",
      name: "Structure index (cm2 m), average per plot",
      nameLocation: "middle",
      nameGap: 30,
    },
    yAxis: { type: "category", data: rows.map((r) => r.site) },
    series: [
      {
        name: "Creditable (lower bound)",
        type: "bar",
        stack: "all",
        data: rows.map((r) => r.lower),
        itemStyle: { borderColor: "#fff", borderWidth: 2 },
      },
      {
        name: "Withheld",
        type: "bar",
        stack: "all",
        data: rows.map((r) => r.withheld),
        itemStyle: { borderColor: "#fff", borderWidth: 2 },
      },
    ],
  };
  const table: DataTable = {
    columns: ["Site", "Creditable (lower bound)", "Withheld"],
    rows: rows.map((r) => [r.site, r.lower, r.withheld]),
  };
  return { option, table };
}

/** Share of plots at or above the bound per site, with the target drawn as a line. */
function reliability() {
  const rows = [...report.sites].sort((a, b) => a.coverage - b.coverage);
  const option = {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 8, right: 24, top: 28, bottom: 36, containLabel: true },
    xAxis: {
      type: "value",
      min: 0,
      max: 100,
      name: "Plots at or above the bound (%)",
      nameLocation: "middle",
      nameGap: 30,
    },
    yAxis: { type: "category", data: rows.map((r) => r.site) },
    series: [
      {
        name: "Bound held",
        type: "bar",
        data: rows.map((r) => ({
          value: round(r.coverage * 100),
          itemStyle: { color: r.coverage < TARGET ? RED : GREEN },
        })),
        markLine: {
          symbol: "none",
          lineStyle: { type: "dashed", color: "#333" },
          label: { formatter: "Target 90%" },
          data: [{ xAxis: TARGET * 100 }],
        },
      },
    ],
  };
  const table: DataTable = {
    columns: ["Site", "Bound held (%)", "Plots"],
    rows: rows.map((r) => [r.site, round(r.coverage * 100), r.plots]),
  };
  return { option, table };
}

const STATE_ORDER = [
  "proposed",
  "validated",
  "verified",
  "issued",
  "authorized",
  "retired",
  "rejected",
];

/** How many units sit in each state on the main ledger. */
function unitStates(overview: LedgerOverview) {
  const counts = new Map(overview.units.map((u) => [u.state as string, u.count]));
  const names = [
    ...STATE_ORDER.filter((s) => counts.has(s)),
    ...[...counts.keys()].filter((s) => !STATE_ORDER.includes(s)),
  ];
  const label = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
  const option = {
    color: [BLUE],
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    grid: { left: 8, right: 16, top: 28, bottom: 24, containLabel: true },
    xAxis: { type: "category", data: names.map(label) },
    yAxis: { type: "value", minInterval: 1, name: "Units" },
    series: [{ name: "Units", type: "bar", data: names.map((s) => counts.get(s) ?? 0) }],
  };
  const table: DataTable = {
    columns: ["State", "Units"],
    rows: names.map((s) => [label(s), counts.get(s) ?? 0]),
  };
  return { option, table, empty: names.length === 0 };
}

/** Ledger entries written per day. */
function activity(overview: LedgerOverview) {
  const days = [...overview.entriesByDay].sort((a, b) => a.day.localeCompare(b.day)).slice(-30);
  const option = {
    color: [PINK],
    tooltip: { trigger: "axis" },
    grid: { left: 8, right: 16, top: 28, bottom: 24, containLabel: true },
    xAxis: { type: "category", data: days.map((d) => d.day.slice(5)) },
    yAxis: { type: "value", minInterval: 1, name: "Entries" },
    series: [
      { name: "Ledger entries", type: "line", smooth: true, data: days.map((d) => d.count) },
    ],
  };
  const table: DataTable = {
    columns: ["Day", "Ledger entries"],
    rows: days.map((d) => [d.day, d.count]),
  };
  return { option, table, empty: days.length === 0 };
}

const STAFF: readonly RoleKey[] = ["registry", "regulator", "admin", "auditor", "buyer"];
const LEDGER_ACTIVITY: readonly RoleKey[] = ["registry", "regulator", "admin"];

/** The charts under each role's overview: the same facts, picked for what that role decides. */
export function OverviewCharts({
  role,
  overview,
  tr,
}: {
  readonly role: RoleKey;
  readonly overview: LedgerOverview | null;
  readonly tr: Tr;
}) {
  const split = creditable();
  const reliable = reliability();
  const states = overview !== null && STAFF.includes(role) ? unitStates(overview) : null;
  const days = overview !== null && LEDGER_ACTIVITY.includes(role) ? activity(overview) : null;
  const first = role === "auditor" ? "reliability" : "split";

  const reliabilityChart = (
    <Chart
      key="reliability"
      title={tr("Reliability by site")}
      description={tr(
        "Share of plots at or above the bound, against the target (red: below it), and the share withheld.",
      )}
      source={MODEL_SOURCE}
      option={reliable.option}
      table={reliable.table}
      filename="overview-reliability"
      height={300}
    />
  );
  const splitChart = (
    <Chart
      key="split"
      title={tr("What a credit could use, by site")}
      description={tr(
        "Average estimate per plot, split into the lower bound a credit counts and the part withheld because it is uncertain.",
      )}
      source={MODEL_SOURCE}
      option={split.option}
      table={split.table}
      filename="overview-creditable"
      height={300}
    />
  );

  return (
    <section aria-label={tr("Charts")} className="grid gap-6 xl:grid-cols-2">
      {first === "reliability" ? [reliabilityChart, splitChart] : [splitChart, reliabilityChart]}
      {states !== null && (
        <Chart
          title={tr("Units by state")}
          description={tr("How many units are at each step, from proposed to retired.")}
          source={LEDGER_SOURCE}
          option={states.option}
          table={states.table}
          filename="overview-unit-states"
          height={280}
          empty={tr("No units yet.")}
        />
      )}
      {days !== null && (
        <Chart
          title={tr("Ledger activity")}
          description={tr("Entries written to the ledger each day, last 30 days with activity.")}
          source={LEDGER_SOURCE}
          option={days.option}
          table={days.table}
          filename="overview-ledger-activity"
          height={280}
          empty={tr("No ledger activity yet.")}
        />
      )}
    </section>
  );
}
