import type { Locale } from "@/lib/i18n";
import { ROLE_NAME } from "@/lib/messages/account";
import { isRole } from "@/lib/site-roles";

type Params = Readonly<Record<string, string>>;

const roleIn = (locale: Locale, value: string | undefined): string =>
  value !== undefined && isRole(value) ? ROLE_NAME[locale][value] : (value ?? "");

const EN: Readonly<Record<string, (p: Params, l: Locale) => string>> = {
  "access.requested": (p, l) =>
    `${p.name ?? ""} asked to join as ${roleIn(l, p.role)}. Please check the request.`,
  "access.approved": (p, l) =>
    `Your request was accepted. You can now work as ${roleIn(l, p.role)}.`,
  "access.rejected": (p, l) =>
    `Your request to join as ${roleIn(l, p.role)} was not accepted. Reason: ${p.reason ?? ""}`,
  "unit.to_verify": (p) =>
    `Unit ${p.code ?? ""} passed the automatic checks and needs a field check.`,
  "unit.verified": (p) => `Unit ${p.code ?? ""} was verified.`,
  "unit.to_authorize": (p) => `Unit ${p.code ?? ""} was issued and waits for authorisation.`,
  "unit.issued": (p) => `Unit ${p.code ?? ""} was issued.`,
  "unit.authorized": (p) => `Unit ${p.code ?? ""} was authorised for transfer.`,
  "unit.retired": (p) => `Unit ${p.code ?? ""} was retired for ${p.beneficiary ?? ""}.`,
  "unit.rejected": (p) => `Unit ${p.code ?? ""} was rejected. Reason: ${p.reason ?? ""}`,
  "alert.critical": (p) => `A station raised a critical alert: ${p.message ?? ""}`,
};

const BN: Readonly<Record<string, (p: Params, l: Locale) => string>> = {
  "access.requested": (p, l) =>
    `${p.name ?? ""} ${roleIn(l, p.role)} হিসেবে যোগ দিতে চেয়েছেন। অনুরোধটি দেখুন।`,
  "access.approved": (p, l) =>
    `আপনার অনুরোধ গ্রহণ করা হয়েছে। এখন আপনি ${roleIn(l, p.role)} হিসেবে কাজ করতে পারবেন।`,
  "access.rejected": (p, l) =>
    `${roleIn(l, p.role)} হিসেবে যোগ দেওয়ার অনুরোধ গ্রহণ করা হয়নি। কারণ: ${p.reason ?? ""}`,
  "unit.to_verify": (p) => `ইউনিট ${p.code ?? ""} স্বয়ংক্রিয় যাচাই পার হয়েছে, এখন মাঠ যাচাই দরকার।`,
  "unit.verified": (p) => `ইউনিট ${p.code ?? ""} যাচাই হয়েছে।`,
  "unit.to_authorize": (p) => `ইউনিট ${p.code ?? ""} ইস্যু হয়েছে, অনুমোদনের অপেক্ষায় আছে।`,
  "unit.issued": (p) => `ইউনিট ${p.code ?? ""} ইস্যু হয়েছে।`,
  "unit.authorized": (p) => `ইউনিট ${p.code ?? ""} হস্তান্তরের জন্য অনুমোদিত হয়েছে।`,
  "unit.retired": (p) => `ইউনিট ${p.code ?? ""} ${p.beneficiary ?? ""}-এর জন্য অবসরে গেছে।`,
  "unit.rejected": (p) => `ইউনিট ${p.code ?? ""} বাতিল হয়েছে। কারণ: ${p.reason ?? ""}`,
  "alert.critical": (p) => `একটি স্টেশন জরুরি সতর্কতা দিয়েছে: ${p.message ?? ""}`,
};

export function noticeText(locale: Locale, kind: string, params: Params): string {
  const make = (locale === "bn" ? BN : EN)[kind];
  return make === undefined ? kind : make(params, locale);
}

const WORDS_EN = {
  title: "Notifications",
  empty: "Nothing new.",
  markAll: "Mark all as read",
  unread: "unread",
};
const WORDS_BN: typeof WORDS_EN = {
  title: "বিজ্ঞপ্তি",
  empty: "নতুন কিছু নেই।",
  markAll: "সব পড়া হয়েছে",
  unread: "না-পড়া",
};
export const bellWords = (locale: Locale): typeof WORDS_EN =>
  locale === "bn" ? WORDS_BN : WORDS_EN;
