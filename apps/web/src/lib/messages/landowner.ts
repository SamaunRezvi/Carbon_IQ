import type { UnitStatus } from "@carbon-iq/core";
import { bangla } from "./workspace";
import type { Locale } from "@/lib/i18n";

/** Words for the landowner workspace, in plain Bangla and English. */
const EN = {
  title: "Landowner workspace",
  lead: "Here you register your land as a project, record who agrees to it, and ask for carbon credits. Each step is checked by someone else before anything is issued.",
  signInTitle: "Sign in first",
  signInBody: "Your projects and credits are private to you. Sign in with Google to see them.",
  signInButton: "Sign in",
  noRoleTitle: "Your account does not have this role yet",
  noRoleBody: "Ask for it on your account page. An administrator will check and switch it on.",
  noRoleButton: "Go to my account",

  stepsTitle: "Your steps",
  stepsNote: "Do them in this order. A tick means the step is done.",
  step1: "Register your project",
  step1Done: "Your project is registered.",
  step2: "Record consent",
  step2Done: "Consent is recorded for every plot.",
  step3: "Ask for credits",
  step3Done: "You have asked for credits.",
  step4: "Wait for the checks",
  step4Hint: "An auditor, then the registry, then the regulator. You do not need to do anything.",
  done: "Done",
  todo: "To do",

  nextTitle: "What happens next",
  nextStart: "Start with step 1: choose the plots you manage and give the project a name.",
  nextConsent:
    "Record consent for each plot, from everyone who has a claim to the land. Then you can ask for credits.",
  nextAsk: "Ask for credits for a plot that has consent recorded.",
  nextWait:
    "Your request is being checked. You do not need to do anything now. This page shows the progress.",
  nextFailed:
    "A check did not pass for one of your units. Open the unit to see why, fix it, then press run the check again.",
  nextIssued: "Some of your credits are issued. You can see them in the list of your units.",

  statProjects: "Projects",
  statReview: "Units being checked",
  statIssued: "Units issued",

  projectsTitle: "My projects",
  projectsNote: "Each plot shows whether consent is recorded and its unit, if there is one.",
  noProjectTitle: "No project yet",
  noProjectBody: "Register your first project below. Choose the plots it covers.",
  colProject: "Project",
  colSite: "Area",
  colPlots: "Plots, consent and unit",
  colLedger: "Record book",
  consent: "consent",
  consentWord: {
    none: "not recorded",
    pending: "waiting",
    granted: "given",
    withdrawn: "withdrawn",
  } as Readonly<Record<string, string>>,

  regTitle: "Step 1. Register a project",
  regNote:
    "Choose the plots your project covers. All plots must be in one area, and a plot can be in only one project.",
  regName: "Project name",
  regNameHint: "A name you will recognise, for example: Our village mangrove plots.",
  regPlots: "Plots",
  regPlotsHint: "Hold Ctrl (or Cmd on a Mac) to choose several. On a phone, touch each one.",
  regSubmit: "Register project",
  regNoPlots: "There are no free plots to choose from right now.",

  consTitle: "Step 2. Record consent and benefit share",
  consNote:
    "Add one record for each person or group with a claim to the land. Keep the signed paper yourself. Only a fingerprint of the text is saved, so nobody can change it later without it showing.",
  consFirst: "Register a project first (step 1). Then you can record consent here.",
  consPlot: "Project and plot",
  consParty: "Name of the person or group",
  consClaim: "Their claim to the land",
  claimOwner: "Owner",
  claimCoOwner: "Co-owner",
  claimTenant: "Tenant",
  claimCommunity: "Community",
  consStatus: "Do they agree?",
  statusGranted: "Yes, they agree",
  statusPending: "Not yet decided",
  statusWithdrawn: "They took back their agreement",
  consWhere: "Where the signed paper is kept",
  consWhereHint: "For example: in my house, or at the union office.",
  consText: "Text of the signed agreement (optional)",
  consShare: "Who gets what share of the benefit",
  consShareHint: "One line for each. For example: Village committee: 40%",
  consSubmit: "Save consent",

  askTitle: "Step 3. Ask for credits",
  askNote:
    "Pick a plot. The amount is always the safe lower figure for that plot, never more. A first check runs at once.",
  askFirst: "Register a project first (step 1). Then you can ask for credits here.",
  askPlot: "Project and plot",
  askNone: "Every plot of your projects already has a unit.",
  askSubmit: "Ask for credits",
  recheckLabel: "Unit whose first check did not pass",
  recheckSubmit: "Run the check again",

  unitsTitle: "My units",
  indexNote:
    "Index means a relative measure, not tonnes of CO2. A unit can only be counted in tonnes once an approved carbon method is loaded.",
  yearsWord: "y",
  unitsEmpty: "Ask for credits for a plot of your project and it will appear here.",
  noUnitsTitle: "No units yet",
  colUnit: "Unit",
  colPlot: "Plot",
  colState: "Where it is",
  colQuantity: "Quantity",
  colUpdated: "Updated",
  mainBook: "Main record book",
  sandboxBook: "Practice book",

  provideTitle: "What you provide",
  provideNote:
    "Three things, each checked by a different person: the plot boundary, written consent from everyone with a claim to the land, and how the benefit is shared.",
  mapLink: "See surveyed plots on the map",

  pageSigned: "Surveyed",
  noPlotChoice: "Choose a plot",
  working: "Saving",

  projectRegistered: "Project registered:",
  consentSaved: "Consent saved.",
  unitAskedPassed: "was created and passed the first check. It now goes to an auditor.",
  unitAskedFailed:
    "was created, but the first check did not pass. Open the unit to see why, then run the check again.",
  unit: "Unit",
  recheckPassed: "The check passed. The unit now goes to an auditor.",
  recheckFailed: "The check did not pass yet. Open the unit to see why.",

  noDatabase: "No database is connected to this site yet.",
  unknownWorkspace: "This workspace does not exist.",
  notAllowed:
    "Your account does not have this role, so nothing was changed. See your account page to ask for it.",
  serverFailed: "The server could not finish this, and nothing was saved. Please try again.",
  noPermission: "Your account is not allowed to do this.",
  fallback: "This could not be done, and nothing was saved.",
};

const BN: typeof EN = {
  title: "জমির মালিকের কাজের জায়গা",
  lead: "এখানে আপনি আপনার জমিকে একটি প্রকল্প হিসেবে নথিভুক্ত করবেন, কারা রাজি তা লিখে রাখবেন এবং কার্বন ক্রেডিটের জন্য আবেদন করবেন। কিছু ইস্যু হওয়ার আগে প্রতিটি ধাপ অন্য একজন যাচাই করেন।",
  signInTitle: "আগে সাইন ইন করুন",
  signInBody: "আপনার প্রকল্প ও ক্রেডিট শুধু আপনিই দেখতে পাবেন। দেখতে গুগল দিয়ে সাইন ইন করুন।",
  signInButton: "সাইন ইন",
  noRoleTitle: "আপনার অ্যাকাউন্টে এখনও এই ভূমিকা নেই",
  noRoleBody: "আপনার অ্যাকাউন্টের পাতা থেকে চেয়ে নিন। একজন অ্যাডমিন যাচাই করে চালু করে দেবেন।",
  noRoleButton: "আমার অ্যাকাউন্টে যান",

  stepsTitle: "আপনার ধাপগুলো",
  stepsNote: "এই ক্রমে করুন। টিক চিহ্ন মানে ধাপটি শেষ।",
  step1: "প্রকল্প নথিভুক্ত করুন",
  step1Done: "আপনার প্রকল্প নথিভুক্ত হয়েছে।",
  step2: "সম্মতি লিখে রাখুন",
  step2Done: "প্রতিটি প্লটের সম্মতি লেখা আছে।",
  step3: "ক্রেডিটের জন্য আবেদন করুন",
  step3Done: "আপনি ক্রেডিটের জন্য আবেদন করেছেন।",
  step4: "যাচাইয়ের জন্য অপেক্ষা করুন",
  step4Hint: "প্রথমে নিরীক্ষক, তারপর রেজিস্ট্রি, তারপর রেগুলেটর। আপনাকে কিছু করতে হবে না।",
  done: "শেষ",
  todo: "বাকি",

  nextTitle: "এরপর কী হবে",
  nextStart:
    "১ নম্বর ধাপ দিয়ে শুরু করুন: আপনি যে প্লটগুলো দেখাশোনা করেন সেগুলো বেছে প্রকল্পের একটি নাম দিন।",
  nextConsent:
    "জমিতে যাঁদের দাবি আছে তাঁদের প্রত্যেকের সম্মতি প্রতিটি প্লটের জন্য লিখে রাখুন। তারপর ক্রেডিটের জন্য আবেদন করা যাবে।",
  nextAsk: "যে প্লটের সম্মতি লেখা আছে তার জন্য ক্রেডিটের আবেদন করুন।",
  nextWait: "আপনার আবেদন যাচাই হচ্ছে। এখন আপনাকে কিছু করতে হবে না। এই পাতায় অগ্রগতি দেখতে পাবেন।",
  nextFailed:
    "আপনার একটি ইউনিটের যাচাই পাস করেনি। ইউনিটটি খুলে কারণ দেখুন, ঠিক করুন, তারপর আবার যাচাই করুন বোতামটি চাপুন।",
  nextIssued: "আপনার কিছু ক্রেডিট ইস্যু হয়েছে। নিচে আপনার ইউনিটের তালিকায় দেখুন।",

  statProjects: "প্রকল্প",
  statReview: "যাচাই চলছে",
  statIssued: "ইস্যু হয়েছে",

  projectsTitle: "আমার প্রকল্প",
  projectsNote: "প্রতিটি প্লটের সম্মতি লেখা আছে কি না এবং তার ইউনিট (থাকলে) এখানে দেখা যায়।",
  noProjectTitle: "এখনও কোনো প্রকল্প নেই",
  noProjectBody: "নিচে আপনার প্রথম প্রকল্প নথিভুক্ত করুন। কোন কোন প্লট থাকবে তা বেছে নিন।",
  colProject: "প্রকল্প",
  colSite: "এলাকা",
  colPlots: "প্লট, সম্মতি ও ইউনিট",
  colLedger: "খাতা",
  consent: "সম্মতি",
  consentWord: {
    none: "লেখা হয়নি",
    pending: "অপেক্ষায়",
    granted: "দেওয়া হয়েছে",
    withdrawn: "ফিরিয়ে নেওয়া",
  },

  regTitle: "ধাপ ১। প্রকল্প নথিভুক্ত করুন",
  regNote:
    "আপনার প্রকল্পে কোন কোন প্লট থাকবে তা বেছে নিন। সব প্লট একই এলাকার হতে হবে, আর একটি প্লট শুধু একটি প্রকল্পে থাকতে পারে।",
  regName: "প্রকল্পের নাম",
  regNameHint: "যে নাম আপনি চিনবেন, যেমন: আমাদের গ্রামের ম্যানগ্রোভ প্লট।",
  regPlots: "প্লট",
  regPlotsHint: "একসঙ্গে কয়েকটি বাছতে Ctrl (ম্যাকে Cmd) চেপে ধরুন। ফোনে প্রতিটিতে আলাদা করে ছুঁয়ে দিন।",
  regSubmit: "প্রকল্প নথিভুক্ত করুন",
  regNoPlots: "এখন বেছে নেওয়ার মতো কোনো ফাঁকা প্লট নেই।",

  consTitle: "ধাপ ২। সম্মতি ও লাভের ভাগ লিখে রাখুন",
  consNote:
    "জমিতে যে ব্যক্তি বা দলের দাবি আছে, প্রত্যেকের জন্য একটি করে লিখুন। সই করা কাগজ আপনার কাছেই থাকবে। লেখাটির শুধু একটি ছাপ জমা থাকে, তাই পরে কেউ বদলালে ধরা পড়বে।",
  consFirst: "আগে প্রকল্প নথিভুক্ত করুন (ধাপ ১)। তারপর এখানে সম্মতি লিখতে পারবেন।",
  consPlot: "প্রকল্প ও প্লট",
  consParty: "ব্যক্তি বা দলের নাম",
  consClaim: "জমিতে তাঁদের দাবি",
  claimOwner: "মালিক",
  claimCoOwner: "যৌথ মালিক",
  claimTenant: "বর্গাচাষি বা ভাড়াটিয়া",
  claimCommunity: "গ্রামবাসী বা সমাজ",
  consStatus: "তাঁরা কি রাজি?",
  statusGranted: "হ্যাঁ, রাজি",
  statusPending: "এখনও ঠিক করেননি",
  statusWithdrawn: "রাজি থাকা ফিরিয়ে নিয়েছেন",
  consWhere: "সই করা কাগজ কোথায় রাখা আছে",
  consWhereHint: "যেমন: আমার বাড়িতে, বা ইউনিয়ন অফিসে।",
  consText: "সই করা চুক্তির লেখা (ইচ্ছা হলে)",
  consShare: "লাভের কে কত ভাগ পাবেন",
  consShareHint: "প্রতিজনের জন্য এক লাইন। যেমন: গ্রাম কমিটি: ৪০%",
  consSubmit: "সম্মতি সংরক্ষণ করুন",

  askTitle: "ধাপ ৩। ক্রেডিটের জন্য আবেদন করুন",
  askNote:
    "একটি প্লট বেছে নিন। পরিমাণ সবসময় ওই প্লটের নিরাপদ কম হিসাব, তার বেশি কখনও নয়। আবেদনের সঙ্গে সঙ্গে প্রথম যাচাই চলে।",
  askFirst: "আগে প্রকল্প নথিভুক্ত করুন (ধাপ ১)। তারপর এখানে আবেদন করতে পারবেন।",
  askPlot: "প্রকল্প ও প্লট",
  askNone: "আপনার প্রকল্পের প্রতিটি প্লটের জন্য ইতিমধ্যে একটি ইউনিট আছে।",
  askSubmit: "ক্রেডিটের জন্য আবেদন",
  recheckLabel: "যে ইউনিটের প্রথম যাচাই পাস করেনি",
  recheckSubmit: "আবার যাচাই করুন",

  unitsTitle: "আমার ইউনিট",
  indexNote:
    "ইনডেক্স মানে একটি আপেক্ষিক মাপ, কার্বনের টন নয়। অনুমোদিত কার্বন পদ্ধতি যুক্ত হলেই কেবল ইউনিট টনে গোনা যাবে।",
  yearsWord: "বছর",
  unitsEmpty: "আপনার প্রকল্পের একটি প্লটের জন্য আবেদন করলে ইউনিট এখানে দেখা যাবে।",
  noUnitsTitle: "এখনও কোনো ইউনিট নেই",
  colUnit: "ইউনিট",
  colPlot: "প্লট",
  colState: "এখন কোথায়",
  colQuantity: "পরিমাণ",
  colUpdated: "হালনাগাদ",
  mainBook: "মূল খাতা",
  sandboxBook: "অনুশীলনের খাতা",

  provideTitle: "আপনাকে যা দিতে হবে",
  provideNote:
    "তিনটি জিনিস, প্রতিটি আলাদা একজন যাচাই করেন: প্লটের সীমানা, জমিতে যাঁদের দাবি আছে তাঁদের সবার লিখিত সম্মতি, আর লাভ কীভাবে ভাগ হবে।",
  mapLink: "মানচিত্রে জরিপ করা প্লট দেখুন",

  pageSigned: "জরিপ করা",
  noPlotChoice: "একটি প্লট বেছে নিন",
  working: "সংরক্ষণ হচ্ছে",

  projectRegistered: "প্রকল্প নথিভুক্ত হয়েছে:",
  consentSaved: "সম্মতি সংরক্ষণ হয়েছে।",
  unitAskedPassed: "তৈরি হয়েছে এবং প্রথম যাচাইয়ে পাস করেছে। এখন এটি নিরীক্ষকের কাছে যাবে।",
  unitAskedFailed:
    "তৈরি হয়েছে, কিন্তু প্রথম যাচাইয়ে পাস করেনি। ইউনিটটি খুলে কারণ দেখুন, তারপর আবার যাচাই করুন।",
  unit: "ইউনিট",
  recheckPassed: "যাচাইয়ে পাস করেছে। এখন ইউনিটটি নিরীক্ষকের কাছে যাবে।",
  recheckFailed: "যাচাইয়ে এখনও পাস করেনি। ইউনিটটি খুলে কারণ দেখুন।",

  noDatabase: "এই সাইটে এখনও কোনো ডেটাবেস যুক্ত নেই।",
  unknownWorkspace: "এই কাজের জায়গাটি নেই।",
  notAllowed:
    "আপনার অ্যাকাউন্টে এই ভূমিকা নেই, তাই কিছু বদলানো হয়নি। ভূমিকা চাইতে আপনার অ্যাকাউন্টের পাতায় যান।",
  serverFailed: "সার্ভার কাজটি শেষ করতে পারেনি এবং কিছু সংরক্ষণ হয়নি। আবার চেষ্টা করুন।",
  noPermission: "এই কাজ করার অনুমতি আপনার অ্যাকাউন্টে নেই।",
  fallback: "কাজটি করা যায়নি এবং কিছু সংরক্ষণ হয়নি।",
};

export const landownerText = (locale: Locale): typeof EN => (locale === "bn" ? BN : EN);

const STATE_EN: Readonly<Record<UnitStatus, string>> = {
  proposed: "Asked for",
  validated: "First check passed",
  verified: "Auditor approved",
  issued: "Issued",
  authorized: "Authorized for transfer abroad",
  retired: "Used up",
  rejected: "Turned down",
};

const STATE_BN: Readonly<Record<UnitStatus, string>> = {
  proposed: "আবেদন করা হয়েছে",
  validated: "প্রথম যাচাই পাস",
  verified: "নিরীক্ষক অনুমোদন করেছেন",
  issued: "ইস্যু হয়েছে",
  authorized: "বিদেশে হস্তান্তরের অনুমতি পেয়েছে",
  retired: "ব্যবহার হয়ে গেছে",
  rejected: "বাতিল হয়েছে",
};

/** The plain name of a unit's state for the person who owns it. */
export const stateName = (locale: Locale, state: UnitStatus): string =>
  (locale === "bn" ? STATE_BN : STATE_EN)[state];

/** Known database messages in Bangla. The English text is what the domain code throws. */
const KNOWN_BN: readonly (readonly [
  RegExp | string,
  string | ((m: RegExpMatchArray) => string),
])[] = [
  ["Write a price above zero.", "শূন্যের বেশি একটি দাম লিখুন।"],
  ["This unit has no asking price. Make an offer.", "এই ইউনিটে চাওয়া দাম নেই। নিজের দাম বলুন।"],
  [
    "Agree a price first. Take the asking price or make an offer.",
    "আগে দাম ঠিক করুন। চাওয়া দামে নিন, বা নিজের দাম বলুন।",
  ],
  ["No such offer.", "এই প্রস্তাব খুঁজে পাওয়া যায়নি।"],
  ["This offer is no longer waiting for you.", "এই প্রস্তাবের উত্তর দেওয়ার সময় আর নেই।"],
  ["This price is no longer waiting for you.", "এই দামের উত্তর দেওয়ার সময় আর নেই।"],
  ["Only the buyer can answer this.", "শুধু ক্রেতা এর উত্তর দিতে পারেন।"],
  ["Write the price you ask, in taka.", "আপনি কত টাকা চান তা লিখুন।"],
  ["This plot has no carbon figure to offer yet.", "এই প্লটের এখনও বিক্রির মতো কার্বনের হিসাব নেই।"],
  ["Write the amount you paid.", "কত টাকা দিয়েছেন তা লিখুন।"],
  ["Choose taka or dollars.", "টাকা না ডলার, বেছে নিন।"],
  [
    "Write the payment number or where you sent the money.",
    "পেমেন্টের নম্বর বা টাকা কোথায় পাঠিয়েছেন তা লিখুন।",
  ],
  ["This unit is not for sale right now.", "এই ইউনিট এখন বিক্রির জন্য খোলা নেই।"],
  ["Someone else is already buying this unit.", "অন্য একজন এই ইউনিট কিনছেন। একটু পরে দেখুন।"],
  ["Only the owner of this land can answer.", "শুধু এই জমির মালিক উত্তর দিতে পারেন।"],
  ["This purchase was already answered.", "এই কেনার উত্তর আগেই দেওয়া হয়েছে।"],
  ["No such purchase.", "এই কেনা খুঁজে পাওয়া যায়নি।"],
  ["Type the word RESET to confirm.", "নিশ্চিত করতে RESET শব্দটি লিখুন।"],
  ["No such field check.", "এই মাঠ যাচাই খুঁজে পাওয়া যায়নি।"],
  ["Give the project a name.", "প্রকল্পের একটি নাম দিন।"],
  ["Choose at least one plot.", "অন্তত একটি প্লট বেছে নিন।"],
  ["All plots of a project must be at one site.", "একটি প্রকল্পের সব প্লট একই এলাকার হতে হবে।"],
  [/^Plot (.+) is already in a project\.$/, (m) => `প্লট ${m[1] ?? ""} আগেই একটি প্রকল্পে আছে।`],
  ["Name the party who consents.", "যিনি বা যাঁরা সম্মতি দিচ্ছেন তাঁদের নাম লিখুন।"],
  ["Say where the signed record is kept.", "সই করা কাগজ কোথায় রাখা আছে তা লিখুন।"],
  [
    "Write each share on its own line as a name, a colon and a percentage, for example: Village committee: 40%. Each share must be more than 0% and at most 100%.",
    "প্রতিটি ভাগ আলাদা লাইনে লিখুন: নাম, কোলন, তারপর শতাংশ। যেমন: গ্রাম কমিটি: ৪০%। প্রতিটি ভাগ ০%-এর বেশি এবং সর্বোচ্চ ১০০% হতে হবে।",
  ],
  ["Benefit shares add up to more than the whole.", "লাভের ভাগ মিলিয়ে ১০০%-এর বেশি হয়ে গেছে।"],
  ["That plot is not in this project.", "এই প্লটটি এই প্রকল্পের মধ্যে নেই।"],
  [
    "Only a unit waiting for validation can be revalidated.",
    "শুধু যে ইউনিট প্রথম যাচাইয়ের অপেক্ষায় আছে সেটিই আবার যাচাই করা যায়।",
  ],
  ["Only the project holder can do this.", "শুধু প্রকল্পের মালিক এটা করতে পারেন।"],
  ["No role grants this.", "এই কাজের অনুমতি আপনার অ্যাকাউন্টে নেই।"],
  [
    "A test identity cannot change the main ledger.",
    "পরীক্ষার পরিচয় দিয়ে মূল খাতায় কিছু বদলানো যায় না।",
  ],
  [
    "The site has no calibrated bound.",
    "এই এলাকার জন্য নিরাপদ কম হিসাব এখনও তৈরি হয়নি, তাই আবেদন করা যাচ্ছে না।",
  ],
];

const KNOWN_EN: readonly (readonly [string, string])[] = [
  ["No role grants this.", "Your account is not allowed to do this."],
  [
    "The site has no calibrated bound.",
    "The safe lower figure for this area has not been made yet, so you cannot ask for credits here.",
  ],
];

const BY_CODE_BN: Readonly<Record<string, string>> = {
  MISSING_CONSENT: "এই প্লটের সবার সম্মতি এখনও লেখা হয়নি। আগে সম্মতি লিখে রাখুন।",
  DUPLICATE_UNIT: "এই প্লটের জন্য আগেই একটি ইউনিট আছে।",
  PLOT_ALREADY_CREDITED: "এই প্লট আগেই একটি প্রকল্পে আছে।",
  FORBIDDEN: "এই কাজের অনুমতি আপনার অ্যাকাউন্টে নেই।",
};

/**
 * A plain sentence for a rule that was broken. Known messages are translated; any other one
 * keeps the original English sentence, with a short Bangla line in front of it for Bangla users.
 */
export function plainError(locale: Locale, code: string, message: string): string {
  if (locale === "bn") {
    for (const [pattern, text] of KNOWN_BN) {
      if (typeof pattern === "string") {
        if (message === pattern) return text as string;
      } else {
        const m = pattern.exec(message);
        if (m !== null) return (text as (m: RegExpMatchArray) => string)(m);
      }
    }
    const known = bangla(message);
    if (known !== undefined) return known;
    const byCode = BY_CODE_BN[code];
    if (byCode !== undefined) return byCode;
    return `${BN.fallback} (${message})`;
  }
  return KNOWN_EN.find(([from]) => from === message)?.[1] ?? message;
}
