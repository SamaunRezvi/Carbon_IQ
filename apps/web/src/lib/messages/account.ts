import type { Role } from "@carbon-iq/core";
import type { Locale } from "@/lib/i18n";

/** Words for sign-in and the account page, in plain Bangla and English. */
const EN = {
  signInTitle: "Sign in",
  signUpTitle: "Create your account",
  signInLead: "Use your Google account. You do not need a separate password.",
  google: "Continue with Google",
  whoTitle: "Who signs in how",
  whoSelf:
    "Landowners and buyers: after your first sign-in, tell us who you are. You can start work once an administrator has checked.",
  whoTrusted:
    "Auditors, registry officers and regulators: an administrator opens your account first. Then sign in with the Google account of that email, or with the temporary password the administrator gives you.",
  browse: "You can look at the map, the plots and the figures without signing in.",
  notConfigured: "Sign-in is not switched on for this site yet.",
  testTitle: "Open a workspace with a test identity",
  testLead:
    "Test identities are switched on in this deployment only. What they do is kept in the sandbox ledger and can be cleared.",
  errors: {
    cancelled: "Sign-in was cancelled at Google.",
    state: "Sign-in was interrupted. Please try again.",
    token: "Google's answer could not be checked. Please try again.",
    unverified: "This Google account's email is not verified. Please use another account.",
    disabled: "This account has been turned off. Please contact the administrator.",
    linked_elsewhere:
      "The account for this email is tied to a different Google account. Please sign in with that one.",
    not_configured: "Sign-in is not switched on for this site yet.",
    server: "The server could not finish sign-in. Please try again in a minute.",
  },
  accountTitle: "My account",
  signedInAs: "Signed in as",
  yourRole: "Your role",
  noRole: "You do not have a role yet.",
  askTitle: "Tell us who you are",
  askLead: "Choose one and send it. An administrator will check and switch it on.",
  askLandowner: "I own land or run a project",
  askLandownerHint: "You will register your land as a project and propose carbon credits.",
  askBuyer: "I want to buy credits",
  askBuyerHint: "You will buy and retire credits for a company or organisation.",
  noteLabel: "A line or two about you (optional)",
  noteHint:
    "For example: where your land is, which NGO you work with, or which organisation you are from.",
  send: "Send for checking",
  sending: "Sending",
  sent: "Sent. It will be switched on once it is checked.",
  waiting:
    "Your request is being checked. An administrator will switch it on. There is nothing you need to do now.",
  askedFor: "You asked to be",
  refused: "Your request was not accepted this time. Reason:",
  askAgain: "You can send it again below.",
  open: "Open your workspace",
  signOut: "Sign out",
  profilePageTitle: "Update profile",
  profilePageLead: "Keep your name and picture up to date.",
  noRoleShort: "None yet",
  photoTitle: "Profile picture",
  photoChoose: "Change picture",
  emailLabel: "Email",
  roleLabel: "Role",
  nameLabel: "Your name",
  photoHint: "PNG, JPEG or WebP, up to 150 KB.",
  photoRemove: "Remove my picture",
  profileSave: "Save profile",
  profileSaving: "Saving",
  profileSaved: "Your profile is saved.",
  profileName: "Please write your name, up to 80 letters.",
  profilePhotoBad: "The picture must be a PNG, JPEG or WebP image of up to 150 KB.",
  profileFailed: "The profile could not be saved. Please try again in a minute.",
  chooseRole: "Please choose landowner or buyer.",
  alreadyWaiting: "A request is already waiting to be checked.",
  alreadyHas: "Your account already has that role.",
  failed: "Something went wrong and nothing was saved. Please try again.",
  signInFirst: "Please sign in first.",
};

const BN: typeof EN = {
  signInTitle: "সাইন ইন করুন",
  signUpTitle: "অ্যাকাউন্ট খুলুন",
  signInLead: "আপনার Google অ্যাকাউন্ট দিয়ে ঢুকুন। আলাদা পাসওয়ার্ড লাগবে না।",
  google: "Google দিয়ে চালিয়ে যান",
  whoTitle: "কে কীভাবে ঢুকবেন",
  whoSelf:
    "জমির মালিক বা ক্রেতা: প্রথমবার ঢোকার পর বলুন আপনি কে। অ্যাডমিন যাচাই করলে কাজ শুরু করতে পারবেন।",
  whoTrusted:
    "অডিটর, রেজিস্ট্রি অফিসার, রেগুলেটর: অ্যাডমিন আগে আপনার অ্যাকাউন্ট খুলে দেবেন। তারপর সেই ইমেইলের Google অ্যাকাউন্ট দিয়ে, অথবা অ্যাডমিনের দেওয়া অস্থায়ী পাসওয়ার্ড দিয়ে ঢুকুন।",
  browse: "সাইন ইন না করেও ম্যাপ, প্লট আর হিসাব দেখা যায়।",
  notConfigured: "এই সাইটে এখনো সাইন ইন চালু হয়নি।",
  testTitle: "পরীক্ষার পরিচয় দিয়ে কাজের পাতা খুলুন",
  testLead:
    "পরীক্ষার পরিচয় শুধু এই সংস্করণে চালু আছে। এর কাজ আলাদা পরীক্ষার খাতায় থাকে, পরে মুছে ফেলা যায়।",
  errors: {
    cancelled: "Google-এ সাইন ইন বাতিল করা হয়েছে।",
    state: "সাইন ইন মাঝপথে থেমে গেছে। আবার চেষ্টা করুন।",
    token: "Google-এর উত্তর যাচাই করা যায়নি। আবার চেষ্টা করুন।",
    unverified: "এই Google অ্যাকাউন্টের ইমেইল যাচাই করা নেই। অন্য অ্যাকাউন্ট দিয়ে চেষ্টা করুন।",
    disabled: "এই অ্যাকাউন্ট বন্ধ করা হয়েছে। অ্যাডমিনের সাথে কথা বলুন।",
    linked_elsewhere:
      "এই ইমেইলের অ্যাকাউন্ট অন্য একটি Google অ্যাকাউন্টের সাথে যুক্ত। সেই অ্যাকাউন্ট দিয়ে ঢুকুন।",
    not_configured: "এই সাইটে এখনো সাইন ইন চালু হয়নি।",
    server: "সার্ভার সাইন ইন শেষ করতে পারেনি। একটু পরে আবার চেষ্টা করুন।",
  },
  accountTitle: "আমার অ্যাকাউন্ট",
  signedInAs: "আপনি সাইন ইন করেছেন",
  yourRole: "আপনার ভূমিকা",
  noRole: "আপনার এখনো কোনো ভূমিকা নেই।",
  askTitle: "আপনি কে, আমাদের বলুন",
  askLead: "একটা বেছে নিয়ে পাঠান। অ্যাডমিন যাচাই করে চালু করে দেবেন।",
  askLandowner: "আমি জমির মালিক বা প্রকল্প চালাই",
  askLandownerHint: "নিজের জমি প্রকল্প হিসেবে জমা দেবেন, কার্বন ক্রেডিটের প্রস্তাব দেবেন।",
  askBuyer: "আমি ক্রেডিট কিনতে চাই",
  askBuyerHint: "কোনো কোম্পানি বা প্রতিষ্ঠানের পক্ষে ক্রেডিট কিনে ব্যবহার (রিটায়ার) করবেন।",
  noteLabel: "আপনার সম্পর্কে দু-এক লাইন (ঐচ্ছিক)",
  noteHint: "যেমন: জমি কোথায়, কোন এনজিওর সাথে কাজ করেন, বা কোন প্রতিষ্ঠান থেকে এসেছেন।",
  send: "যাচাইয়ের জন্য পাঠান",
  sending: "পাঠানো হচ্ছে",
  sent: "পাঠানো হয়েছে। যাচাই হলে চালু হবে।",
  waiting: "আপনার অনুরোধ যাচাই হচ্ছে। অ্যাডমিন দেখে চালু করবেন। এখন আপনার কিছু করার দরকার নেই।",
  askedFor: "আপনি চেয়েছেন",
  refused: "আপনার অনুরোধ এবার গ্রহণ করা হয়নি। কারণ:",
  askAgain: "চাইলে নিচে আবার পাঠাতে পারেন।",
  open: "আপনার কাজের পাতা খুলুন",
  signOut: "সাইন আউট",
  profilePageTitle: "প্রোফাইল বদলান",
  profilePageLead: "আপনার নাম ও ছবি হালনাগাদ রাখুন।",
  noRoleShort: "এখনো নেই",
  photoTitle: "প্রোফাইল ছবি",
  photoChoose: "ছবি বদলান",
  emailLabel: "ইমেইল",
  roleLabel: "ভূমিকা",
  nameLabel: "আপনার নাম",
  photoHint: "PNG, JPEG বা WebP, সর্বোচ্চ 150 KB।",
  photoRemove: "আমার ছবি সরিয়ে দিন",
  profileSave: "প্রোফাইল সংরক্ষণ করুন",
  profileSaving: "সংরক্ষণ হচ্ছে",
  profileSaved: "আপনার প্রোফাইল সংরক্ষণ হয়েছে।",
  profileName: "আপনার নাম লিখুন, সর্বোচ্চ 80 অক্ষর।",
  profilePhotoBad: "ছবিটি PNG, JPEG বা WebP হতে হবে, সর্বোচ্চ 150 KB।",
  profileFailed: "প্রোফাইল সংরক্ষণ করা যায়নি। এক মিনিট পরে আবার চেষ্টা করুন।",
  chooseRole: "জমির মালিক বা ক্রেতা, একটা বেছে নিন।",
  alreadyWaiting: "একটা অনুরোধ আগে থেকেই যাচাইয়ের অপেক্ষায় আছে।",
  alreadyHas: "আপনার অ্যাকাউন্টে এই ভূমিকা আগে থেকেই আছে।",
  failed: "কিছু একটা ভুল হয়েছে, কিছুই জমা হয়নি। আবার চেষ্টা করুন।",
  signInFirst: "আগে সাইন ইন করুন।",
};

const TEXT: Readonly<Record<Locale, typeof EN>> = { en: EN, bn: BN };

export type AccountText = typeof EN;
export type SignInErrorCode = keyof AccountText["errors"];

export const accountText = (locale: Locale): AccountText => TEXT[locale];

export const isSignInError = (code: string | undefined): code is SignInErrorCode =>
  code !== undefined && code in TEXT.en.errors;

/** Role names in plain words. */
export const ROLE_NAME: Readonly<Record<Locale, Readonly<Record<Role, string>>>> = {
  en: {
    landowner: "Landowner",
    auditor: "Auditor",
    registry: "Registry officer",
    regulator: "Regulator",
    buyer: "Buyer",
    admin: "Administrator",
  },
  bn: {
    landowner: "জমির মালিক",
    auditor: "অডিটর (যাচাইকারী)",
    registry: "রেজিস্ট্রি অফিসার",
    regulator: "রেগুলেটর",
    buyer: "ক্রেতা",
    admin: "অ্যাডমিন",
  },
};
