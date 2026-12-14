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
    `Step 2: unit ${p.code ?? ""} is ready for the auditor to check. Open the Auditor page.`,
  "unit.verified": (p) =>
    `Step 2 done: unit ${p.code ?? ""} was approved by the auditor. Step 3: the registry can now issue it.`,
  "unit.to_authorize": (p) => `Unit ${p.code ?? ""} was issued and waits for authorisation.`,
  "unit.issued": (p) =>
    `Step 3 done: unit ${p.code ?? ""} was issued and is now on offer to buyers.`,
  "loop.submitted": (p) =>
    `Step 1 done: plot ${p.plot ?? ""} was put forward as unit ${p.code ?? ""}. Step 2: the auditor can check it now.`,
  "sale.listed": (p) =>
    `Step 4: unit ${p.code ?? ""} from plot ${p.plot ?? ""} is for sale. A buyer can claim it now.`,
  "sale.paid": (p) =>
    `Step 5: ${p.buyer ?? "A buyer"} says they paid for unit ${p.code ?? ""}. Check your money and answer Yes or No.`,
  "sale.confirmed": (p) =>
    p.buyer === undefined
      ? `Done: the owner confirmed your payment for unit ${p.code ?? ""}. The unit is yours.`
      : `Done: unit ${p.code ?? ""} was sold to ${p.buyer}. The loop is complete.`,
  "sale.declined": (p) =>
    `The owner did not receive the payment for unit ${p.code ?? ""}. The unit is for sale again.`,
  "unit.authorized": (p) => `Unit ${p.code ?? ""} was authorised for transfer.`,
  "unit.retired": (p) => `Unit ${p.code ?? ""} was retired for ${p.beneficiary ?? ""}.`,
  "unit.rejected": (p) => `Unit ${p.code ?? ""} was rejected. Reason: ${p.reason ?? ""}`,
  "haggle.offer": (p) =>
    `Step 4: ${p.buyer ?? "A buyer"} offers ${p.price ?? ""} ${p.currency ?? ""} for unit ${p.code ?? ""}. Accept, give your own price, or say no within 5 minutes.`,
  "haggle.counter": (p) =>
    `The landowner asks ${p.price ?? ""} ${p.currency ?? ""} for unit ${p.code ?? ""}. Take it or close the talk within 5 minutes.`,
  "haggle.agreed": (p) =>
    p.side === "seller"
      ? `Price agreed: ${p.price ?? ""} ${p.currency ?? ""} for unit ${p.code ?? ""}. ${p.buyer ?? "The buyer"} will pay now.`
      : `Price agreed: ${p.price ?? ""} ${p.currency ?? ""} for unit ${p.code ?? ""}. Pay the landowner and write the payment number within 5 minutes.`,
  "haggle.refused": (p) =>
    p.by === "buyer"
      ? `The buyer did not take the price for unit ${p.code ?? ""}. The unit is for sale again.`
      : `The landowner said no to your offer for unit ${p.code ?? ""}. The unit is for sale again.`,
  "haggle.expired": (p) =>
    `Nobody answered in time, so the talk about unit ${p.code ?? ""} is closed. The unit is for sale again.`,
  "alert.critical": (p) => `A station raised a critical alert: ${p.message ?? ""}`,
};

const BN: Readonly<Record<string, (p: Params, l: Locale) => string>> = {
  "access.requested": (p, l) =>
    `${p.name ?? ""} ${roleIn(l, p.role)} হিসেবে যোগ দিতে চেয়েছেন। অনুরোধটি দেখুন।`,
  "access.approved": (p, l) =>
    `আপনার অনুরোধ গ্রহণ করা হয়েছে। এখন আপনি ${roleIn(l, p.role)} হিসেবে কাজ করতে পারবেন।`,
  "access.rejected": (p, l) =>
    `${roleIn(l, p.role)} হিসেবে যোগ দেওয়ার অনুরোধ গ্রহণ করা হয়নি। কারণ: ${p.reason ?? ""}`,
  "unit.to_verify": (p) => `ধাপ ২: ইউনিট ${p.code ?? ""} যাচাইয়ের জন্য প্রস্তুত। অডিটর পাতা খুলুন।`,
  "unit.verified": (p) =>
    `ধাপ ২ শেষ: অডিটর ইউনিট ${p.code ?? ""} অনুমোদন করেছেন। ধাপ ৩: এখন রেজিস্ট্রি ইস্যু করতে পারবে।`,
  "unit.to_authorize": (p) => `ইউনিট ${p.code ?? ""} ইস্যু হয়েছে, অনুমোদনের অপেক্ষায় আছে।`,
  "unit.issued": (p) => `ধাপ ৩ শেষ: ইউনিট ${p.code ?? ""} ইস্যু হয়েছে এবং এখন ক্রেতাদের জন্য খোলা।`,
  "loop.submitted": (p) =>
    `ধাপ ১ শেষ: প্লট ${p.plot ?? ""} ইউনিট ${p.code ?? ""} হিসেবে জমা হয়েছে। ধাপ ২: এখন অডিটর যাচাই করতে পারবেন।`,
  "sale.listed": (p) =>
    `ধাপ ৪: প্লট ${p.plot ?? ""}-এর ইউনিট ${p.code ?? ""} বিক্রির জন্য আছে। ক্রেতা এখন নিতে পারবেন।`,
  "sale.paid": (p) =>
    `ধাপ ৫: ${p.buyer ?? "একজন ক্রেতা"} ইউনিট ${p.code ?? ""}-এর টাকা দিয়েছেন বলেছেন। টাকা পেয়েছেন কিনা দেখে হ্যাঁ বা না বলুন।`,
  "sale.confirmed": (p) =>
    p.buyer === undefined
      ? `শেষ: মালিক আপনার টাকা পাওয়া নিশ্চিত করেছেন। ইউনিট ${p.code ?? ""} এখন আপনার।`
      : `শেষ: ইউনিট ${p.code ?? ""} ${p.buyer}-এর কাছে বিক্রি হয়েছে। চক্র সম্পূর্ণ।`,
  "sale.declined": (p) =>
    `মালিক ইউনিট ${p.code ?? ""}-এর টাকা পাননি। ইউনিটটি আবার বিক্রির জন্য খোলা।`,
  "unit.authorized": (p) => `ইউনিট ${p.code ?? ""} হস্তান্তরের জন্য অনুমোদিত হয়েছে।`,
  "unit.retired": (p) => `ইউনিট ${p.code ?? ""} ${p.beneficiary ?? ""}-এর জন্য অবসরে গেছে।`,
  "unit.rejected": (p) => `ইউনিট ${p.code ?? ""} বাতিল হয়েছে। কারণ: ${p.reason ?? ""}`,
  "haggle.offer": (p) =>
    `ধাপ ৪: ${p.buyer ?? "একজন ক্রেতা"} ইউনিট ${p.code ?? ""}-এর জন্য ${p.price ?? ""} ${p.currency ?? ""} দাম বলেছেন। ৫ মিনিটের মধ্যে মেনে নিন, নিজের দাম বলুন, বা না বলুন।`,
  "haggle.counter": (p) =>
    `মালিক ইউনিট ${p.code ?? ""}-এর জন্য ${p.price ?? ""} ${p.currency ?? ""} চেয়েছেন। ৫ মিনিটের মধ্যে মেনে নিন বা আলোচনা বন্ধ করুন।`,
  "haggle.agreed": (p) =>
    p.side === "seller"
      ? `দাম ঠিক হয়েছে: ইউনিট ${p.code ?? ""}, ${p.price ?? ""} ${p.currency ?? ""}। ${p.buyer ?? "ক্রেতা"} এখন টাকা দেবেন।`
      : `দাম ঠিক হয়েছে: ইউনিট ${p.code ?? ""}, ${p.price ?? ""} ${p.currency ?? ""}। ৫ মিনিটের মধ্যে মালিককে টাকা দিয়ে পেমেন্ট নম্বর লিখুন।`,
  "haggle.refused": (p) =>
    p.by === "buyer"
      ? `ক্রেতা ইউনিট ${p.code ?? ""}-এর দাম নেননি। ইউনিটটি আবার বিক্রির জন্য খোলা।`
      : `মালিক ইউনিট ${p.code ?? ""}-এর জন্য আপনার দামে রাজি হননি। ইউনিটটি আবার বিক্রির জন্য খোলা।`,
  "haggle.expired": (p) =>
    `সময়মতো কেউ উত্তর দেননি, তাই ইউনিট ${p.code ?? ""}-এর আলোচনা বন্ধ হয়েছে। ইউনিটটি আবার বিক্রির জন্য খোলা।`,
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
