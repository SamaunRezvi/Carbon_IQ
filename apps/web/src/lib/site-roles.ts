import {
  Bot,
  Calculator,
  LayoutDashboard,
  Map as MapIcon,
  ScrollText,
  FlaskConical,
  Trees,
  type LucideIcon,
} from "lucide-react";

export const ROLE_KEYS = ["landowner", "auditor", "registry", "regulator", "buyer"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: LucideIcon;
}

export interface RoleConfig {
  readonly label: string;
  readonly question: string;
  readonly nav: readonly NavItem[];
}

const overview = (role: RoleKey): NavItem => ({
  href: `/preview/dashboard/${role}`,
  label: "Overview",
  icon: LayoutDashboard,
});
const twin: NavItem = { href: "/preview/twin", label: "Plot twin", icon: Trees };
const map: NavItem = { href: "/map", label: "Map", icon: MapIcon };
const estimates: NavItem = { href: "/estimates", label: "Estimates", icon: Calculator };
const assistant: NavItem = { href: "/assistant", label: "Assistant", icon: Bot };

export const ROLES: Record<RoleKey, RoleConfig> = {
  landowner: {
    label: "Landowner or project holder",
    question: "Why is the credit lower than the estimate for WT1P3SP1?",
    nav: [overview("landowner"), map, twin, assistant],
  },
  auditor: {
    label: "Verifier or auditor",
    question: "How reliable is the bound at Mirsharai?",
    nav: [overview("auditor"), twin, estimates, map, assistant],
  },
  registry: {
    label: "Registry officer",
    question: "Is the ledger intact? Verify it.",
    nav: [
      overview("registry"),
      { href: "/ledger", label: "Ledger", icon: ScrollText },
      estimates,
      assistant,
    ],
  },
  regulator: {
    label: "Regulator",
    question: "How reliable is the bound at Mirsharai?",
    nav: [
      overview("regulator"),
      estimates,
      { href: "/dashboard", label: "Statistics", icon: LayoutDashboard },
      { href: "/simulator", label: "Simulator", icon: FlaskConical },
      map,
      assistant,
    ],
  },
  buyer: {
    label: "Buyer or stakeholder",
    question: "Convert 10 tonnes of carbon to CO2",
    nav: [overview("buyer"), map, estimates, assistant],
  },
};

export const isRole = (value: string): value is RoleKey =>
  (ROLE_KEYS as readonly string[]).includes(value);
