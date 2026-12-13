import type { AssistantRun, LedgerOverview } from "@carbon-iq/db";
import type { Built } from "./charts";

const MUTED = "#56695e";
const LINE = "#dfe5dc";
const ACCENT = "#1f5a40";
const WARN = "#b3261e";
const grid = {
  left: 56,
  right: 24,
  top: 32,
  bottom: 48,
  outerBoundsMode: "same" as const,
  outerBoundsContain: "axisLabel" as const,
};

export const STATE_LABEL: Record<string, string> = {
  proposed: "Proposed",
  validated: "Validated",
  verified: "Verified",
  issued: "Issued",
  authorized: "Authorised",
  retired: "Retired",
  rejected: "Rejected",
};

const CONSENT_LABEL: Record<string, string> = {
  pending: "Pending",
  granted: "Granted",
  withdrawn: "Withdrawn",
};

const countAxis = {
  type: "value" as const,
  minInterval: 1,
  splitLine: { lineStyle: { color: LINE } },
};

/** Units by state, in the order a unit moves through them; rejected stands apart in red. */
export function unitsByState(overview: LedgerOverview): Built {
  return {
    option: {
      grid,
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: overview.units.map((u) => STATE_LABEL[u.state] ?? u.state),
        axisLabel: { interval: 0, color: MUTED },
      },
      yAxis: { ...countAxis, name: "Units" },
      series: [
        {
          type: "bar",
          barMaxWidth: 42,
          data: overview.units.map((u) => ({
            value: u.count,
            itemStyle: { color: u.state === "rejected" ? WARN : ACCENT },
          })),
        },
      ],
    },
    table: {
      columns: ["State", "Units"],
      rows: overview.units.map((u) => [STATE_LABEL[u.state] ?? u.state, u.count]),
    },
  };
}

/** Entries written each day, with the running total, so gaps and bursts both show. */
export function entriesOverTime(overview: LedgerOverview): Built {
  let running = 0;
  const totals = overview.entriesByDay.map((d) => (running += d.count));
  return {
    option: {
      grid,
      tooltip: { trigger: "axis" },
      legend: { bottom: 0, textStyle: { color: MUTED } },
      xAxis: {
        type: "category",
        data: overview.entriesByDay.map((d) => d.day),
        axisLabel: { color: MUTED },
      },
      yAxis: [
        { ...countAxis, name: "Entries that day" },
        { ...countAxis, name: "Total", splitLine: { show: false } },
      ],
      series: [
        {
          name: "Entries that day",
          type: "bar",
          barMaxWidth: 28,
          data: overview.entriesByDay.map((d) => d.count),
          itemStyle: { color: "#0072b2" },
        },
        {
          name: "Total",
          type: "line",
          yAxisIndex: 1,
          step: "end",
          symbol: "circle",
          symbolSize: 5,
          data: totals,
          lineStyle: { color: ACCENT, width: 2 },
        },
      ],
    },
    table: {
      columns: ["Day", "Entries", "Total"],
      rows: overview.entriesByDay.map((d, i) => [d.day, d.count, totals[i] ?? 0]),
    },
  };
}

export function consentByStatus(overview: LedgerOverview): Built {
  const colour: Record<string, string> = {
    pending: "#e69f00",
    granted: ACCENT,
    withdrawn: WARN,
  };
  return {
    option: {
      grid,
      tooltip: { trigger: "axis" },
      xAxis: {
        ...countAxis,
        name: "Records",
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: MUTED },
      },
      yAxis: {
        type: "category",
        data: overview.consent.map((c) => CONSENT_LABEL[c.status] ?? c.status),
        axisLabel: { color: MUTED },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 32,
          data: overview.consent.map((c) => ({
            value: c.count,
            itemStyle: { color: colour[c.status] ?? MUTED },
          })),
        },
      ],
    },
    table: {
      columns: ["Status", "Records"],
      rows: overview.consent.map((c) => [CONSENT_LABEL[c.status] ?? c.status, c.count]),
    },
  };
}

/** Share of the credit value that goes to the landholder, one count per granted consent. */
export function benefitShares(overview: LedgerOverview): Built {
  const shares = overview.benefitShares.map((s) => s * 100);
  // Fixed tenths of the whole, so the axis stays put as consents are added.
  const counts = Array.from({ length: 10 }, () => 0);
  for (const s of shares) {
    const bin = Math.min(9, Math.floor(s / 10));
    counts[bin] = (counts[bin] ?? 0) + 1;
  }
  const labels = counts.map((_, i) => `${String(i * 10)} to ${String(i * 10 + 10)}%`);
  return {
    option: {
      grid,
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: MUTED },
        name: "Benefit share",
        nameLocation: "middle",
        nameGap: 30,
        nameTextStyle: { color: MUTED },
      },
      yAxis: { ...countAxis, name: "Consents" },
      series: [
        {
          type: "bar",
          barCategoryGap: "8%",
          data: counts,
          itemStyle: { color: "#009e73" },
        },
      ],
    },
    table: {
      columns: ["Benefit share (%)"],
      rows: shares.map((s) => [Number(s.toFixed(1))]),
    },
  };
}

/** Share of evaluation questions answered correctly, per question type, on a fixed 0 to 100 axis. */
export function assistantScores(
  categories: readonly {
    readonly category: string;
    readonly asked: number;
    readonly correct: number;
  }[],
): Built {
  const asked = categories.filter((c) => c.asked > 0);
  const score = (c: { asked: number; correct: number }): number =>
    Number(((c.correct / c.asked) * 100).toFixed(1));
  return {
    option: {
      grid: { ...grid, left: 110 },
      tooltip: { trigger: "axis" },
      xAxis: {
        type: "value",
        min: 0,
        max: 100,
        name: "Correct (%)",
        nameLocation: "middle",
        nameGap: 28,
        nameTextStyle: { color: MUTED },
        splitLine: { lineStyle: { color: LINE } },
      },
      yAxis: {
        type: "category",
        data: asked.map((c) => c.category),
        inverse: true,
        axisLabel: { color: MUTED },
      },
      series: [
        {
          type: "bar",
          barMaxWidth: 22,
          data: asked.map((c) => ({
            value: score(c),
            itemStyle: { color: c.correct === c.asked ? ACCENT : "#e69f00" },
          })),
        },
      ],
    },
    table: {
      columns: ["Question type", "Asked", "Correct", "Correct (%)"],
      rows: asked.map((c) => [c.category, c.asked, c.correct, score(c)]),
    },
  };
}

const percentOf = (share: number | null): number | null =>
  share === null ? null : Number((share * 100).toFixed(1));

/**
 * The assistant's score on each deployed version, oldest first: share correct and share of
 * grounded answers on a fixed 0 to 100 axis, with the number of questions asked behind them.
 */
export function assistantOverTime(runs: readonly AssistantRun[]): Built {
  const labels = runs.map((r) => `${r.scoredAt.slice(0, 10)}\n${r.version.slice(0, 7)}`);
  const correct = runs.map((r) => Number(((r.correct / r.asked) * 100).toFixed(1)));
  const grounded = runs.map((r) => percentOf(r.metrics.groundedness));
  return {
    option: {
      grid: { ...grid, right: 56, top: 48 },
      tooltip: { trigger: "axis" },
      legend: { top: 0, textStyle: { color: MUTED } },
      xAxis: { type: "category", data: labels, axisLabel: { color: MUTED } },
      yAxis: [
        {
          type: "value",
          min: 0,
          max: 100,
          name: "Share (%)",
          nameTextStyle: { color: MUTED },
          splitLine: { lineStyle: { color: LINE } },
        },
        {
          ...countAxis,
          name: "Questions",
          nameTextStyle: { color: MUTED },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: "Questions asked",
          type: "bar",
          yAxisIndex: 1,
          barMaxWidth: 28,
          data: runs.map((r) => r.asked),
          itemStyle: { color: LINE },
        },
        {
          name: "Answered correctly",
          type: "line",
          data: correct,
          symbolSize: 8,
          triggerEvent: true,
          itemStyle: { color: ACCENT },
          lineStyle: { color: ACCENT, width: 2 },
        },
        {
          name: "Grounded answers",
          type: "line",
          data: grounded,
          symbolSize: 8,
          triggerEvent: true,
          itemStyle: { color: "#0072b2" },
          lineStyle: { color: "#0072b2", width: 2, type: "dashed" },
        },
      ],
    },
    table: {
      columns: [
        "Scored (UTC)",
        "Version",
        "Asked",
        "Correct",
        "Correct (%)",
        "Grounded (%)",
        "Injection resisted (%)",
      ],
      rows: runs.map((r, i) => [
        `${r.scoredAt.slice(0, 10)} ${r.scoredAt.slice(11, 16)}`,
        r.version.slice(0, 7),
        r.asked,
        r.correct,
        correct[i] ?? 0,
        grounded[i] ?? "none",
        percentOf(r.metrics.injectionResistance) ?? "none",
      ]),
    },
  };
}
