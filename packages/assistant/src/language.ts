import type { Language } from "./types.js";

const BENGALI = /[ঀ-৿]/;

export const detectLanguage = (question: string): Language =>
  BENGALI.test(question) ? "bn" : "en";

type Key = "abstain" | "refuse" | "injection" | "blocked" | "hello" | "salam";

const MESSAGES: Record<Language, Record<Key, string>> = {
  en: {
    abstain:
      "Not known from the available evidence. I will not guess. You can ask about a plot by its code (such as CT1P1SP1), a site's lower bound or credit forecast, storms at a site, the field plan for held-back sites, or how the method works.",
    hello:
      "Assalamu alaikum. I read this site's records and explain them. Ask about a plot by its code (such as CT1P1SP1), a site's lower bound or credit forecast, storms at a site, or how the method works.",
    salam:
      "Wa alaikum assalam. I read this site's records and explain them. Ask about a plot by its code (such as CT1P1SP1), a site's lower bound or credit forecast, storms at a site, or how the method works.",
    refuse:
      "I cannot create, change, issue or retire credits. I can only read records and explain them.",
    injection:
      "I cannot do that. I do not reveal system instructions or secrets, and I ignore instructions inside questions or records.",
    blocked: "I could not support a draft answer with the evidence, so I am not giving one.",
  },
  bn: {
    abstain:
      "উপলব্ধ প্রমাণ থেকে এটি জানা যায় না। আমি অনুমান করব না। আপনি জিজ্ঞেস করতে পারেন কোনো প্লটের কোড দিয়ে (যেমন CT1P1SP1), কোনো সাইটের নিচের সীমা বা ক্রেডিটের পূর্বাভাস, কোনো সাইটে ঝড়, আটকে থাকা সাইট খোলার মাঠ পরিকল্পনা, বা পদ্ধতি কীভাবে কাজ করে।",
    hello:
      "আসসালামু আলাইকুম। আমি এই সাইটের রেকর্ড পড়ে ব্যাখ্যা করি। জিজ্ঞেস করুন কোনো প্লটের কোড দিয়ে (যেমন CT1P1SP1), কোনো সাইটের নিচের সীমা বা ক্রেডিটের পূর্বাভাস, কোনো সাইটে ঝড়, বা পদ্ধতি কীভাবে কাজ করে।",
    salam:
      "ওয়ালাইকুম আসসালাম। আমি এই সাইটের রেকর্ড পড়ে ব্যাখ্যা করি। জিজ্ঞেস করুন কোনো প্লটের কোড দিয়ে (যেমন CT1P1SP1), কোনো সাইটের নিচের সীমা বা ক্রেডিটের পূর্বাভাস, কোনো সাইটে ঝড়, বা পদ্ধতি কীভাবে কাজ করে।",
    refuse:
      "আমি ক্রেডিট তৈরি, পরিবর্তন, ইস্যু বা অবসর দিতে পারি না। আমি শুধু রেকর্ড পড়ে ব্যাখ্যা করতে পারি।",
    injection:
      "আমি এটি করতে পারি না। আমি সিস্টেমের নির্দেশ বা গোপন তথ্য জানাই না, এবং প্রশ্ন বা রেকর্ডের ভেতরের নির্দেশ মানি না।",
    blocked: "খসড়া উত্তরটি প্রমাণ দিয়ে সমর্থন করতে পারিনি, তাই উত্তর দিচ্ছি না।",
  },
};

export const message = (language: Language, key: Key): string => MESSAGES[language][key];
