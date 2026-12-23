import {
  Activity,
  Bot,
  FileText,
  History,
  Calculator,
  LayoutDashboard,
  Map as MapIcon,
  ScrollText,
  Factory,
  FlaskConical,
  Box,
  ListChecks,
  SearchCheck,
  UserPen,
  type LucideIcon,
} from "lucide-react";

export const ROLE_KEYS = [
  "landowner",
  "auditor",
  "registry",
  "regulator",
  "buyer",
  "admin",
] as const;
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
  href: `/dashboard/${role}`,
  label: "Overview",
  icon: LayoutDashboard,
});
const twin: NavItem = { href: "/twin", label: "Plot twin", icon: Box };
const map: NavItem = { href: "/map", label: "Map", icon: MapIcon };
const estimates: NavItem = { href: "/estimates", label: "Estimates", icon: Calculator };
const assistant: NavItem = { href: "/assistant", label: "Assistant", icon: Bot };
const readings = (role: RoleKey): NavItem => ({
  href: `/dashboard/${role}/readings`,
  label: "Stations and readings",
  icon: Activity,
});
const auditLog = (role: RoleKey): NavItem => ({
  href: `/dashboard/${role}/audit`,
  label: "Audit log",
  icon: History,
});
const review = (role: RoleKey): NavItem => ({
  href: `/dashboard/${role}/review`,
  label: "Records to review",
  icon: ListChecks,
});
const retrieval: NavItem = {
  href: "/dashboard/admin/retrieval",
  label: "Passage matching",
  icon: SearchCheck,
};
const report = (role: RoleKey): NavItem => ({
  href: `/dashboard/${role}/report`,
  label: "Audit report",
  icon: FileText,
});

/** Every signed-in person can update their own profile from the menu. */
export const profileNav = (role: RoleKey): NavItem => ({
  href: `/dashboard/${role}/profile`,
  label: "Update profile",
  icon: UserPen,
});

export const ROLES: Record<RoleKey, RoleConfig> = {
  landowner: {
    label: "Landowner or project holder",
    question: "Why is the credit lower than the estimate for WT1P3SP1?",
    nav: [overview("landowner"), map, twin, assistant],
  },
  auditor: {
    label: "Verifier or auditor",
    question: "How reliable is the bound at Mirsharai?",
    nav: [
      overview("auditor"),
      readings("auditor"),
      auditLog("auditor"),
      review("auditor"),
      report("auditor"),
      twin,
      estimates,
      map,
      assistant,
    ],
  },
  registry: {
    label: "Registry officer",
    question: "Is the ledger intact? Verify it.",
    nav: [
      overview("registry"),
      { href: "/ledger", label: "Ledger", icon: ScrollText },
      auditLog("registry"),
      review("registry"),
      report("registry"),
      estimates,
      assistant,
    ],
  },
  regulator: {
    label: "Regulator",
    question: "How reliable is the bound at Mirsharai?",
    nav: [
      overview("regulator"),
      auditLog("regulator"),
      review("regulator"),
      report("regulator"),
      estimates,
      { href: "/analytics", label: "Analytics", icon: LayoutDashboard },
      { href: "/simulator", label: "Simulator", icon: FlaskConical },
      { href: "/emissions", label: "Emissions", icon: Factory },
      map,
      assistant,
    ],
  },
  buyer: {
    label: "Buyer or stakeholder",
    question: "Convert 10 tonnes of carbon to CO2",
    nav: [overview("buyer"), map, estimates, assistant],
  },
  admin: {
    label: "Administrator",
    question: "Is the ledger intact? Verify it.",
    nav: [
      overview("admin"),
      readings("admin"),
      auditLog("admin"),
      review("admin"),
      retrieval,
      assistant,
    ],
  },
};

export const isRole = (value: string): value is RoleKey =>
  (ROLE_KEYS as readonly string[]).includes(value);
