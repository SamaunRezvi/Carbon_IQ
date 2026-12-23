import type { Locale } from "@/lib/i18n";
import type { RoleKey } from "@/lib/site-roles";
import { bangla } from "./workspace";

/** Words of the workspace frame: the top bar and the side menu. */
const BN_ROLE: Readonly<Record<RoleKey, string>> = {
  landowner: "জমির মালিক বা প্রকল্পধারী",
  auditor: "নিরীক্ষক বা যাচাইকারী",
  registry: "রেজিস্ট্রি অফিসার",
  regulator: "রেগুলেটর",
  buyer: "ক্রেতা বা অংশীজন",
  admin: "অ্যাডমিন",
};

const BN_NAV: Readonly<Record<string, string>> = {
  Overview: "সারসংক্ষেপ",
  "Update profile": "প্রোফাইল বদলান",
  "Plot twin": "প্লটের ডিজিটাল রূপ",
  Map: "মানচিত্র",
  Estimates: "হিসাব",
  Assistant: "সহকারী",
  "Stations and readings": "স্টেশন ও রিডিং",
  "Audit log": "কাজের নথি",
  "Audit report": "যাচাইয়ের প্রতিবেদন",
  Ledger: "খাতা",
  Analytics: "বিশ্লেষণ",
  Simulator: "সিমুলেটর",
  Emissions: "নির্গমন",
};

const EN = {
  workspace: "workspace",
  signedIn: "Signed in",
  testIdentity: "Test identity",
  readOnly: "Read only",
  viewingAs: "Viewing as",
  actingAs: "Acting as",
  switchRole: "Switch role",
  signIn: "Sign in",
  myAccount: "Account and password",
  dashboard: "Dashboard",
  updateProfile: "Update profile",
  signOut: "Sign out",
  home: "Back to home",
  openMenu: "Open workspace navigation",
  menu: "Workspace navigation",
  menuLabel: "Workspace",
};

const BN: typeof EN = {
  workspace: "কাজের জায়গা",
  signedIn: "সাইন ইন করা",
  testIdentity: "পরীক্ষার পরিচয়",
  readOnly: "শুধু দেখা যাবে",
  viewingAs: "দেখছেন হিসেবে",
  actingAs: "কাজ করছেন হিসেবে",
  switchRole: "ভূমিকা বদলান",
  signIn: "সাইন ইন",
  myAccount: "অ্যাকাউন্ট ও পাসওয়ার্ড",
  dashboard: "ড্যাশবোর্ড",
  updateProfile: "প্রোফাইল বদলান",
  signOut: "সাইন আউট",
  home: "হোমে ফিরুন",
  openMenu: "মেনু খুলুন",
  menu: "কাজের জায়গার মেনু",
  menuLabel: "কাজের জায়গা",
};

export const shellText = (locale: Locale): typeof EN => (locale === "bn" ? BN : EN);

export const roleName = (locale: Locale, key: RoleKey, english: string): string =>
  locale === "bn" ? BN_ROLE[key] : english;

export const navName = (locale: Locale, english: string): string =>
  locale === "bn" ? (BN_NAV[english] ?? bangla(english) ?? english) : english;
