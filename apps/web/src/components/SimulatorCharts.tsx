"use client";

import type { Scoreboard } from "@carbon-iq/simulator";
import { useMemo } from "react";
import { curve, layerHeat, radar, sankey } from "../lib/simulator-charts";
import { Chart } from "./Chart";
import { useTr } from "@/components/i18n/tr-provider";

const SOURCE = "simulation run, see the parameters below";

export function SimulatorCharts({ board }: { readonly board: Scoreboard }) {
  const tr = useTr();
  const built = useMemo(() => {
    const falseAlarm = Number(
      (((board.control.rejected + board.control.review) / board.control.records) * 100).toFixed(1),
    );
    return {
      radar: radar(board.rows),
      sankey: sankey(board.rows),
      heat: layerHeat(board.rows),
      tamper: curve(
        "Value inflated by a factor of",
        board.curves.tamper,
        (v) => `x${String(v)}`,
        falseAlarm,
      ),
      shift: curve("Plot moved by (km)", board.curves.shift, (v) => String(v), falseAlarm),
    };
  }, [board]);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Chart
        title={tr("Detection by attack type")}
        description={tr(
          "Share of attacks caught, and caught or flagged. A small shape means attacks get through.",
        )}
        source={SOURCE}
        option={built.radar.option}
        table={built.radar.table}
        filename="detection-by-attack"
        height={380}
      />
      <Chart
        title={tr("Where each attack ended up")}
        description={tr("Every submission follows a band to its outcome.")}
        source={SOURCE}
        option={built.sankey.option}
        table={built.sankey.table}
        filename="attack-outcomes"
        height={380}
      />
      <Chart
        title={tr("Which layer caught what")}
        description={tr(
          "Share of each attack's submissions that a layer fired on. A submission can trigger several layers.",
        )}
        source={SOURCE}
        option={built.heat.option}
        table={built.heat.table}
        filename="layer-matrix"
        height={420}
      />
      <Chart
        title={tr("Detection against tampering size")}
        description={tr(
          "The dashed line is the share of genuine records that were flagged anyway.",
        )}
        source={SOURCE}
        option={built.tamper.option}
        table={built.tamper.table}
        filename="tamper-curve"
        height={340}
      />
      <Chart
        title={tr("Detection against coordinate shift")}
        description={tr("Small moves look like normal variation between neighbouring plots.")}
        source={SOURCE}
        option={built.shift.option}
        table={built.shift.table}
        filename="shift-curve"
        height={340}
      />
    </div>
  );
}
