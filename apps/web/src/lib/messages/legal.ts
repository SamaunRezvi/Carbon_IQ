import type { Locale } from "@/lib/i18n";

export interface LegalSection {
  readonly title: string;
  readonly body: readonly string[];
}

export interface LegalDoc {
  readonly title: string;
  readonly lead: string;
  readonly updated: string;
  readonly sections: readonly LegalSection[];
}

export const LEGAL_UPDATED = "2026-12-14";

const PRIVACY_EN: LegalDoc = {
  title: "Privacy policy",
  lead: "This page says what C6·71 keeps about you, why, and what you can ask us to do. It is written in plain words.",
  updated: "Last updated: 14 December 2026",
  sections: [
    {
      title: "Who runs this site",
      body: [
        "C6·71 is a carbon platform for Bangladesh, run by its project team. The operating body has not been named yet. Contact details will be put on this page and in the site footer as soon as it is.",
        "Until then, ask the person or organisation that told you about the platform to pass your request to a platform administrator.",
      ],
    },
    {
      title: "What we get from Google",
      body: [
        "When you sign in with Google, Google tells us your name, your email address and a number that identifies your Google account. We ask for nothing more.",
        "We never see your Google password. We do not read your mail, contacts, files or calendar.",
      ],
    },
    {
      title: "What we keep",
      body: [
        "Your name, email address and the Google account number, so that the same person is recognised each time.",
        "The role or roles on your account, and any request for a role that you send, with the note you write.",
        "Your sign-in sessions. Only a scrambled form of the session code is stored, never the code itself.",
        "A record of important actions, such as signing in, a role being approved, or a unit changing state. It says who did what and when.",
        "What you enter in your workspace, such as project names and consent records. A consent record can hold the names of other people and how a benefit is shared. Enter only what you have the right to share.",
      ],
    },
    {
      title: "Why we keep it",
      body: [
        "To let you sign in, to decide who may do what, and to keep a record of each credit that can be checked later. We do not use it for advertising and we do not sell it.",
      ],
    },
    {
      title: "Cookies",
      body: [
        "A sign-in cookie while you are signed in. It lasts at most 14 days and ends when you sign out.",
        "A short cookie during the Google sign-in step, which lasts 10 minutes.",
        "A cookie that remembers your language choice for one year.",
        "No advertising or tracking cookies.",
      ],
    },
    {
      title: "Who can see it",
      body: [
        "Administrators of the platform can see names, email addresses, roles and role requests. People who hold a role see the records their work needs, for example an auditor sees the units to be checked.",
        "Consent details of a plot are shown only to signed-in accounts that hold a role.",
        "The site runs on Vercel and its database runs on Neon. They store the data for us, under their own terms. Google receives the sign-in request itself.",
      ],
    },
    {
      title: "How long we keep it",
      body: [
        "Your account stays until an administrator turns it off or removes it. A sign-in session ends after 14 days or when you sign out.",
        "The record of actions is kept on purpose in a form that cannot be edited or deleted, because a credit needs a trail that nobody can change afterwards. It can contain names or email addresses that were part of an action.",
      ],
    },
    {
      title: "Your choices",
      body: [
        "You can ask to see the data held about you, to have it corrected, or to have your account removed. Removing an account does not remove what the record of actions already holds.",
        "You can stop Google sharing with this site at any time at myaccount.google.com/permissions.",
      ],
    },
    {
      title: "Changes",
      body: ["If this page changes, the date at the top changes with it."],
    },
  ],
};

const PRIVACY_BN: LegalDoc = {
  title: "গোপনীয়তা নীতি",
  lead: "এই পাতায় লেখা আছে C6·71 আপনার সম্পর্কে কী কী জমা রাখে, কেন রাখে, আর আপনি আমাদের কাছে কী চাইতে পারেন। সহজ ভাষায় লেখা।",
  updated: "সর্বশেষ হালনাগাদ: ১৪ ডিসেম্বর ২০২৬",
  sections: [
    {
      title: "এই সাইট কে চালায়",
      body: [
        "C6·71 বাংলাদেশের জন্য একটি কার্বন প্ল্যাটফর্ম, যা এর প্রকল্প দল চালায়। পরিচালনাকারী সংস্থার নাম এখনও ঠিক হয়নি। ঠিক হলেই যোগাযোগের তথ্য এই পাতায় ও সাইটের নিচে দেওয়া হবে।",
        "তার আগে, যিনি বা যে সংস্থা আপনাকে প্ল্যাটফর্মটির কথা জানিয়েছে, তাদের মাধ্যমে আপনার অনুরোধ একজন অ্যাডমিনের কাছে পৌঁছে দিন।",
      ],
    },
    {
      title: "গুগল থেকে আমরা কী পাই",
      body: [
        "গুগল দিয়ে সাইন ইন করলে গুগল আমাদের আপনার নাম, ইমেইল ঠিকানা এবং আপনার গুগল অ্যাকাউন্টের একটি পরিচয় নম্বর জানায়। এর বেশি আমরা চাই না।",
        "আপনার গুগল পাসওয়ার্ড আমরা কখনও দেখি না। আপনার মেইল, যোগাযোগের তালিকা, ফাইল বা ক্যালেন্ডারও আমরা পড়ি না।",
      ],
    },
    {
      title: "আমরা কী জমা রাখি",
      body: [
        "আপনার নাম, ইমেইল ঠিকানা ও গুগল অ্যাকাউন্টের নম্বর, যাতে প্রতিবার একই মানুষকে চেনা যায়।",
        "আপনার অ্যাকাউন্টের ভূমিকা (এক বা একাধিক), এবং ভূমিকার জন্য আপনি যে অনুরোধ পাঠান ও তাতে যে নোট লেখেন।",
        "আপনার সাইন ইনের সেশন। সেশন কোডের শুধু একটি ঘুরিয়ে-রাখা রূপ জমা থাকে, আসল কোড নয়।",
        "গুরুত্বপূর্ণ কাজের নথি, যেমন সাইন ইন, ভূমিকা অনুমোদন, বা ইউনিটের অবস্থা বদল। তাতে লেখা থাকে কে কী করেছেন ও কখন।",
        "আপনার কাজের জায়গায় আপনি যা লেখেন, যেমন প্রকল্পের নাম ও সম্মতির তথ্য। সম্মতির তথ্যে অন্য মানুষের নাম ও লাভের ভাগ থাকতে পারে। যা জানানোর অধিকার আপনার আছে, শুধু তাই লিখুন।",
      ],
    },
    {
      title: "কেন রাখি",
      body: [
        "আপনাকে সাইন ইন করতে দিতে, কে কী করতে পারবেন তা ঠিক করতে, আর প্রতিটি ক্রেডিটের এমন একটি নথি রাখতে যা পরে যাচাই করা যায়। আমরা এটি বিজ্ঞাপনের কাজে লাগাই না এবং বিক্রি করি না।",
      ],
    },
    {
      title: "কুকি",
      body: [
        "সাইন ইন থাকা অবস্থায় একটি সাইন ইনের কুকি। সর্বোচ্চ ১৪ দিন থাকে, সাইন আউট করলে শেষ হয়।",
        "গুগলে সাইন ইনের ধাপে একটি ছোট কুকি, যা ১০ মিনিট থাকে।",
        "আপনার ভাষার পছন্দ মনে রাখার একটি কুকি, যা এক বছর থাকে।",
        "বিজ্ঞাপন বা নজরদারির কোনো কুকি নেই।",
      ],
    },
    {
      title: "কে দেখতে পারে",
      body: [
        "প্ল্যাটফর্মের অ্যাডমিনরা নাম, ইমেইল, ভূমিকা ও ভূমিকার অনুরোধ দেখতে পারেন। যাঁদের কোনো ভূমিকা আছে তাঁরা কাজের জন্য যতটুকু লাগে ততটুকু দেখেন, যেমন নিরীক্ষক দেখেন যাচাইয়ের অপেক্ষায় থাকা ইউনিট।",
        "কোনো প্লটের সম্মতির বিবরণ শুধু সেই সাইন ইন করা অ্যাকাউন্ট দেখতে পারে যার কোনো ভূমিকা আছে।",
        "সাইটটি Vercel-এ চলে এবং ডেটাবেস Neon-এ থাকে। তারা নিজেদের শর্ত অনুযায়ী আমাদের হয়ে তথ্য রাখে। গুগল শুধু সাইন ইনের অনুরোধটি পায়।",
      ],
    },
    {
      title: "কতদিন রাখি",
      body: [
        "কোনো অ্যাডমিন বন্ধ বা মুছে না দেওয়া পর্যন্ত আপনার অ্যাকাউন্ট থাকে। সাইন ইনের সেশন ১৪ দিন পরে বা সাইন আউট করলে শেষ হয়।",
        "কাজের নথি ইচ্ছা করেই এমনভাবে রাখা হয় যা বদলানো বা মোছা যায় না, কারণ ক্রেডিটের এমন একটি ধারা দরকার যা পরে কেউ বদলাতে পারে না। কোনো কাজের অংশ হিসেবে থাকা নাম বা ইমেইল তাতে থাকতে পারে।",
      ],
    },
    {
      title: "আপনার পছন্দ",
      body: [
        "আপনার সম্পর্কে যা জমা আছে তা দেখতে, ঠিক করতে, বা আপনার অ্যাকাউন্ট মুছে দিতে বলতে পারেন। অ্যাকাউন্ট মুছলেও কাজের নথিতে যা আগে থেকেই আছে তা মুছবে না।",
        "যেকোনো সময় myaccount.google.com/permissions থেকে এই সাইটের সঙ্গে গুগলের তথ্য ভাগ করা বন্ধ করতে পারেন।",
      ],
    },
    {
      title: "বদল হলে",
      body: ["এই পাতা বদলালে উপরের তারিখও বদলে যাবে।"],
    },
  ],
};

const TERMS_EN: LegalDoc = {
  title: "Terms of service",
  lead: "These are the rules for using C6·71. They are short and written in plain words. By signing in you agree to them.",
  updated: "Last updated: 14 December 2026",
  sections: [
    {
      title: "What this site is",
      body: [
        "C6·71 is a platform that gathers evidence about carbon in Bangladesh and tracks the steps a carbon credit would go through. Every figure says how it was obtained: Measured, Estimated, Simulated, Drawn, Entered or Indicative.",
        "A unit on this site records a proposal and the checks made on it. It is not yet a carbon credit recognised by any national or international scheme. Nothing here is an offer to sell, or advice to buy.",
      ],
    },
    {
      title: "Your account",
      body: [
        "You sign in with your Google account. Keep it safe, because what is done from your account is taken to be done by you.",
        "Landowners and buyers ask for their role after the first sign-in, and an administrator checks the request. Auditors, registry officers and regulators are added by an administrator. An administrator may refuse a request, change a role or turn an account off.",
        "Duties are kept apart on purpose: the person who proposes a unit is not the one who verifies it, and the one who verifies it is not the one who issues it.",
      ],
    },
    {
      title: "What you enter",
      body: [
        "What you enter must be true and must be yours to share. Record consent only if it was really given, and enter the names of other people only if you may.",
        "Information that is false or misleading can be marked or removed, and the account behind it can be turned off.",
      ],
    },
    {
      title: "How to use the site",
      body: [
        "Do not try to get into other people's accounts or data, to break or overload the site, or to read it by automated means beyond ordinary use.",
        "The public pages, such as the map, the plots and the figures, can be read without signing in.",
      ],
    },
    {
      title: "About the figures",
      body: [
        "Estimates carry uncertainty, and a credit is counted at its lower bound on purpose. The figures are provided as they are, without a promise that they are right for your purpose. Check the evidence behind a figure before you rely on it.",
      ],
    },
    {
      title: "Changes and ending",
      body: [
        "We may change or stop parts of the site, and we will update this page when the rules change. You may stop using the site at any time.",
        "How we handle your information is described in the privacy policy.",
      ],
    },
  ],
};

const TERMS_BN: LegalDoc = {
  title: "ব্যবহারের শর্ত",
  lead: "C6·71 ব্যবহারের নিয়ম এখানে সহজ ভাষায় সংক্ষেপে লেখা আছে। সাইন ইন করলে আপনি এগুলো মেনে নিচ্ছেন।",
  updated: "সর্বশেষ হালনাগাদ: ১৪ ডিসেম্বর ২০২৬",
  sections: [
    {
      title: "এই সাইট কী",
      body: [
        "C6·71 একটি প্ল্যাটফর্ম, যেখানে বাংলাদেশের কার্বন নিয়ে প্রমাণ জড়ো করা হয় এবং একটি কার্বন ক্রেডিটকে যেসব ধাপ পার হতে হয় সেগুলোর হিসাব রাখা হয়। প্রতিটি সংখ্যায় লেখা থাকে সেটি কীভাবে পাওয়া: মাপা, অনুমান, সিমুলেশন, আঁকা, হাতে লেখা বা ইঙ্গিতমাত্র।",
        "এই সাইটের একটি ইউনিট মানে একটি আবেদন এবং তার ওপর হওয়া যাচাইয়ের নথি। এটি এখনও কোনো জাতীয় বা আন্তর্জাতিক ব্যবস্থায় স্বীকৃত কার্বন ক্রেডিট নয়। এখানে কিছুই বিক্রির প্রস্তাব নয়, কেনার পরামর্শও নয়।",
      ],
    },
    {
      title: "আপনার অ্যাকাউন্ট",
      body: [
        "আপনি আপনার গুগল অ্যাকাউন্ট দিয়ে সাইন ইন করেন। এটি নিরাপদ রাখুন, কারণ আপনার অ্যাকাউন্ট থেকে যা করা হয় তা আপনিই করেছেন বলে ধরা হয়।",
        "জমির মালিক ও ক্রেতা প্রথমবার সাইন ইনের পর নিজের ভূমিকা চান, আর একজন অ্যাডমিন সেই অনুরোধ যাচাই করেন। নিরীক্ষক, রেজিস্ট্রি অফিসার ও রেগুলেটরকে অ্যাডমিন যুক্ত করেন। অ্যাডমিন কোনো অনুরোধ নাকচ, ভূমিকা বদল বা অ্যাকাউন্ট বন্ধ করতে পারেন।",
        "কাজগুলো ইচ্ছা করেই আলাদা রাখা হয়েছে: যিনি ইউনিটের আবেদন করেন তিনি সেটি যাচাই করেন না, আর যিনি যাচাই করেন তিনি সেটি ইস্যু করেন না।",
      ],
    },
    {
      title: "আপনি যা লেখেন",
      body: [
        "আপনি যা লেখেন তা সত্য হতে হবে এবং তা জানানোর অধিকার আপনার থাকতে হবে। সম্মতি সত্যিই দেওয়া হলে তবেই লিখুন, আর অন্য মানুষের নাম লিখুন শুধু তখনই যখন আপনার অনুমতি আছে।",
        "মিথ্যা বা বিভ্রান্তিকর তথ্য চিহ্নিত বা সরানো হতে পারে, এবং সেই অ্যাকাউন্ট বন্ধ করা হতে পারে।",
      ],
    },
    {
      title: "সাইট কীভাবে ব্যবহার করবেন",
      body: [
        "অন্যের অ্যাকাউন্ট বা তথ্যে ঢোকার, সাইট নষ্ট বা অতিরিক্ত চাপে ফেলার, বা স্বাভাবিক ব্যবহারের বাইরে স্বয়ংক্রিয়ভাবে তথ্য টেনে নেওয়ার চেষ্টা করবেন না।",
        "মানচিত্র, প্লট ও সংখ্যার মতো সবার জন্য খোলা পাতাগুলো সাইন ইন ছাড়াই পড়া যায়।",
      ],
    },
    {
      title: "সংখ্যাগুলো সম্পর্কে",
      body: [
        "অনুমানে অনিশ্চয়তা থাকে, আর ক্রেডিট ইচ্ছা করেই তার নিচের সীমায় গোনা হয়। সংখ্যাগুলো যেমন আছে তেমন দেওয়া হয়, আপনার কাজের জন্য সঠিক হওয়ার প্রতিশ্রুতি ছাড়া। কোনো সংখ্যার ওপর ভরসা করার আগে তার পেছনের প্রমাণ দেখে নিন।",
      ],
    },
    {
      title: "বদল ও শেষ করা",
      body: [
        "আমরা সাইটের কোনো অংশ বদলাতে বা বন্ধ করতে পারি, আর নিয়ম বদলালে এই পাতা হালনাগাদ করব। আপনি যেকোনো সময় সাইট ব্যবহার বন্ধ করতে পারেন।",
        "আপনার তথ্য আমরা কীভাবে সামলাই তা গোপনীয়তা নীতিতে লেখা আছে।",
      ],
    },
  ],
};

export const legalDoc = (kind: "privacy" | "terms", locale: Locale): LegalDoc =>
  kind === "privacy"
    ? locale === "bn"
      ? PRIVACY_BN
      : PRIVACY_EN
    : locale === "bn"
      ? TERMS_BN
      : TERMS_EN;
