import type { Metadata } from "next";
import { Dashboard } from "../../../components/Dashboard";

export const metadata: Metadata = { title: "Dashboard | Carbon_IQ" };

export default function DashboardPage() {
  return <Dashboard />;
}
