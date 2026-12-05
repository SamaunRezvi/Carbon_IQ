import type { Metadata } from "next";
import { PlotExplorer } from "../../../components/PlotExplorer";
import { plots } from "../../../lib/plots";

export const metadata: Metadata = { title: "Plots | Carbon_IQ" };

export default function MapPage() {
  return <PlotExplorer plots={plots} />;
}
