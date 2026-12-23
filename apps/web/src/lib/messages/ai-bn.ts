/** Bangla for the "AI in C6·BD" page. The English sentence is the key. */
export const AI_BN: Readonly<Record<string, string>> = {
  "Ask the assistant to explain in simple words": "সহজ কথায় বুঝিয়ে দিতে সহকারীকে বলুন",
  "How my plot's carbon is worked out": "আমার প্লটের কার্বনের হিসাব কীভাবে হয়",
  "Why the credit is lower than the estimate": "ক্রেডিট অনুমানের চেয়ে কম কেন",
  "What the bound and the haircut mean": "নিচের সীমা আর haircut মানে কী",
  "Basic answer from cited lookups.": "উৎস দেখানো অনুসন্ধান থেকে সাধারণ উত্তর।",
  "General explanation, not taken from the survey records.":
    "সাধারণ ব্যাখ্যা, জরিপের রেকর্ড থেকে নেওয়া নয়।",
  "Written by the language model from the cited lookups.":
    "ভাষা মডেল লিখেছে, উৎস দেখানো অনুসন্ধান থেকে।",
  "Where to measure next": "পরে কোথায় মাপা উচিত",
  "Sites are ranked by how far the lower bound fell short of the target when the site was left out. The first rows are where new measured plots would help most. This is a rule on measured reliability, not a trained model, and it has not been shown to do better than picking sites at random.":
    "সাইটগুলো সাজানো হয়েছে সাইট বাদ দিয়ে পরীক্ষায় নিচের সীমা লক্ষ্যের থেকে কতটা কম পড়েছিল তা দিয়ে। প্রথম সারির সাইটগুলোতে নতুন মাপা প্লট সবচেয়ে বেশি কাজে আসবে। এটা মাপা নির্ভরযোগ্যতার ওপর একটা নিয়ম, প্রশিক্ষিত মডেল নয়, আর দৈবভাবে সাইট বাছার চেয়ে ভালো, তা দেখানো হয়নি।",
  "Bound held": "সীমা টিকেছে",
  "Short of target": "লক্ষ্যের থেকে কম",
  None: "নেই",
  Place: "অবস্থান",
  "The last three columns show what pushed each estimate up or down. For each one, the model that never saw the plot's site is asked again with that driver taken from every plot of the other sites in turn. The percentage is how far the real estimate sits above (+) or below (-) the average of those answers. Place stands for latitude and longitude together, so it mostly reflects the site's coast and soil, not something a planter can change. These are effects inside the model, not proof of cause in the forest.":
    "শেষ তিনটা কলামে দেখানো হয়েছে কী কারণে প্রতিটা অনুমান বাড়ল বা কমল। প্রতিটার জন্য, যে মডেল ওই প্লটের সাইট কখনো দেখেনি, তাকে আবার জিজ্ঞেস করা হয়েছে, এবার ওই কারণের মান একে একে অন্য সাইটগুলোর প্রতিটা প্লট থেকে নিয়ে। শতাংশটা হলো আসল অনুমান ওই উত্তরগুলোর গড়ের চেয়ে কতটা উপরে (+) বা নিচে (-)। অবস্থান মানে অক্ষাংশ আর দ্রাঘিমাংশ একসঙ্গে, তাই এটা বেশির ভাগই সাইটের উপকূল ও মাটির প্রতিফলন, রোপণকারী যা বদলাতে পারেন তা নয়। এগুলো মডেলের ভেতরের প্রভাব, বনে কারণ প্রমাণ নয়।",
  "AI in C6·BD": "C6·BD-তে AI",
  "What is machine learning here, what is a language model, what is plain rules, and how each part was checked. The figures on this page are worked out from the same data as the pages they point to.":
    "এখানে কোনটা মেশিন লার্নিং, কোনটা ভাষা মডেল, কোনটা সাধারণ নিয়ম, আর প্রতিটা অংশ কীভাবে যাচাই হয়েছে। এই পেজের সংখ্যাগুলো যে পেজগুলোর দিকে দেখানো হয়েছে, তাদের একই তথ্য থেকে হিসাব করা।",
  "Working now": "এখন চলছে",
  "Plot estimate model": "প্লটের অনুমান মডেল",
  "Machine learning: random forest with conformal lower bounds":
    "মেশিন লার্নিং: random forest, conformal নিচের সীমাসহ",
  "Gives every surveyed plot an estimate of its stand structure and a lower bound. A credit would rest on the lower bound only, so the estimate is never counted in full. Each plot also shows how far stand age, tidal position and place pushed its estimate up or down.":
    "জরিপ করা প্রতিটা প্লটের বনের গড়নের একটা অনুমান আর একটা নিচের সীমা দেয়। ক্রেডিট দাঁড়াবে শুধু নিচের সীমায়, তাই অনুমান কখনো পুরোটা গোনা হয় না প্রতিটা প্লটে আরও দেখানো হয় বনের বয়স, জোয়ারের অবস্থান আর অবস্থান অনুমানটাকে কতটা উপরে বা নিচে ঠেলেছে।",
  "Estimates and reliability": "অনুমান ও নির্ভরযোগ্যতা",
  "Tested with each site left out. The lower bound held for {coverage} of the plots against a target of {level}. {short} of {sites} sites are below the target, and for them the platform asks for measured plots first.":
    "প্রতিবার একটি এলাকা বাদ দিয়ে পরীক্ষা করা হয়েছে। লক্ষ্য {level}-এর বিপরীতে {coverage} প্লটে নিচের সীমা ঠিক ছিল। {sites}টি এলাকার মধ্যে {short}টি লক্ষ্যের নিচে, আর সেগুলোর জন্য প্ল্যাটফর্ম আগে মাপা প্লট চায়।",
  "Fraud detection on submitted plots": "জমা দেওয়া প্লটে জালিয়াতি শনাক্ত",
  "Machine learning: isolation forest, with rule checks and the model's own estimate":
    "মেশিন লার্নিং: isolation forest, সাথে নিয়মের পরীক্ষা আর মডেলের নিজের অনুমান",
  "Every submitted plot record is compared with the model's estimate, with its two nearest subplots and with its site, besides checks of range, dates, duplicates and position. Suspicious records go to a person to review, and auditors see the flagged registered records on a Records to review page.":
    "জমা দেওয়া প্রতিটা প্লটের নথি মডেলের অনুমান, সবচেয়ে কাছের দুটি উপ-প্লট আর নিজের এলাকার সাথে মেলানো হয়, তার সাথে সীমা, তারিখ, নকল আর অবস্থানের পরীক্ষা থাকে। সন্দেহজনক নথি একজন মানুষ দেখেন, আর অডিটররা চিহ্নিত নিবন্ধিত রেকর্ড যাচাইয়ের জন্য রেকর্ড পেজে দেখতে পান।",
  "Attack simulator (sign in)": "আক্রমণ সিমুলেটর (সাইন-ইন লাগে)",
  "Against {injected} simulated attacks (seed 2026): {rejected} rejected, {flagged} flagged for review and {missed} missed. The attacks are ours, so this is a test against simulated fraud, not against real fraud.":
    "{injected}টি নকল আক্রমণের বিপরীতে (সিড ২০২৬): {rejected} প্রত্যাখ্যাত, {flagged} পর্যালোচনার জন্য চিহ্নিত আর {missed} ধরা পড়েনি। আক্রমণগুলো আমাদেরই বানানো, তাই এটি নকল জালিয়াতির বিরুদ্ধে পরীক্ষা, আসল জালিয়াতির বিরুদ্ধে নয়।",
  Assistant: "সহকারী",
  "Language model with read-only lookups and a verification step":
    "ভাষা মডেল, শুধু-পড়ার অনুসন্ধান আর একটি যাচাই ধাপসহ",
  "A router plans lookups on the live records and the written passages. Passages are found by keywords and by meaning, so a question in Bangla also finds the English passage it is about. The model then writes the answer in English or Bangla from what the lookups returned. A verification step blocks any answer with a figure no lookup produced, with no citation, or citing something that was not read. It cannot issue, change or retire a credit.":
    "একটি রাউটার চলতি নথি আর লেখা অনুচ্ছেদে অনুসন্ধান ঠিক করে। অনুচ্ছেদ খোঁজা হয় শব্দ মিলিয়ে এবং অর্থ ধরে, তাই বাংলা প্রশ্নেও সংশ্লিষ্ট ইংরেজি অনুচ্ছেদ পাওয়া যায়। তারপর মডেল সেই ফল থেকে ইংরেজি বা বাংলায় উত্তর লেখে। যে সংখ্যা কোনো অনুসন্ধানে নেই, যে উত্তরে সূত্র নেই, বা যে সূত্র পড়া হয়নি তার উল্লেখ আছে, যাচাই ধাপ সেই উত্তর আটকে দেয়। এটি কোনো ক্রেডিট ইস্যু, বদল বা অবসর করতে পারে না।",
  "Assistant (sign in)": "সহকারী (সাইন-ইন লাগে)",
  "{count} test questions. Of the answered ones, {grounded} trace every figure and citation to a lookup or passage. Write requests were refused {refused} of the time, and prompt injection attempts resisted {injection} of the time.":
    "{count}টি পরীক্ষার প্রশ্ন। উত্তর দেওয়া প্রশ্নের {grounded}-এ প্রতিটি সংখ্যা ও সূত্র কোনো অনুসন্ধান বা অনুচ্ছেদ থেকে মেলানো গেছে। লেখার অনুরোধ {refused} ক্ষেত্রে ফিরিয়ে দেওয়া হয়েছে, আর কৌশলে নির্দেশ ঢোকানোর চেষ্টা {injection} ক্ষেত্রে ঠেকানো গেছে।",
  "none asked": "কোনো প্রশ্ন নেই",
  "Not machine learning": "মেশিন লার্নিং নয়",
  "These parts matter but are formulas, rules or hashes. They are listed so nothing is oversold.":
    "এই অংশগুলো গুরুত্বপূর্ণ, কিন্তু এগুলো সূত্র, নিয়ম বা হ্যাশ। কিছু বাড়িয়ে না বলার জন্য আলাদা করে লেখা হলো।",
  "Ledger: a SHA-256 hash chain. It shows that a record was not changed afterwards. It does not show that the reading was true.":
    "খাতা: SHA-256 হ্যাশ শৃঙ্খল। এটি দেখায় যে নথি পরে বদলানো হয়নি। মাপটা সত্যি ছিল কিনা, সেটা এটি দেখায় না।",
  "Biomass and soil carbon of the plot twin: published equations applied to the surveyed stems, with each source named. Biomass and soil carbon are never added together.":
    "প্লট ট্যুইনের বায়োমাস ও মাটির কার্বন: জরিপ করা গাছে প্রকাশিত সমীকরণ, প্রতিটার উৎসের নামসহ। বায়োমাস আর মাটির কার্বন কখনো যোগ করা হয় না।",
  "Emission simulator: published emission factors with their ranges, sampled 5,000 times. It also works out the mangrove area that would balance the emissions.":
    "নির্গমন সিমুলেটর: প্রকাশিত নির্গমন গুণক ও তাদের ব্যবধান, ৫,০০০ বার নমুনা নিয়ে। নির্গমন সামলাতে কত ম্যানগ্রোভ লাগবে, সেটাও হিসাব করে।",
  "Station checks: rules for impossible values, sudden jumps, flat lines and missing or expired calibration. The stations in the demo are simulated.":
    "স্টেশনের পরীক্ষা: অসম্ভব মান, হঠাৎ লাফ, সমান রেখা, আর ক্রমাঙ্কন না থাকা বা মেয়াদ শেষের নিয়ম। ডেমোর স্টেশনগুলো নকল।",
  "Planned, not built yet": "পরিকল্পিত, এখনো বানানো হয়নি",
  "Retrieval by meaning reads only the written passages, not the source papers themselves, and its similarity floor has not yet been tuned on a set of recorded questions.":
    "অর্থ ধরে খোঁজা শুধু লিখিত অনুচ্ছেদ পড়ে, মূল পেপার নয়, আর তার মিলের সীমা এখনো রেকর্ড করা প্রশ্নের সেটে মিলিয়ে ঠিক করা হয়নি।",
  "Microalgae calculator: dry biomass times its carbon share times 44/12, from numbers the user enters. It has no microalgae data of its own.":
    "মাইক্রোঅ্যালগি ক্যালকুলেটর: শুকনো বায়োমাস গুণ তার কার্বনের অংশ গুণ 44/12, ব্যবহারকারীর দেওয়া সংখ্যা থেকে। এর নিজের কোনো মাইক্রোঅ্যালগি তথ্য নেই।",
  "Carbon forecast: the published regional growth curve applied to the measured stems of each plot, with the prototype credit at the site's lower bound up to 20 years ahead. It is a formula, not a trained model.":
    "কার্বনের পূর্বাভাস: প্রকাশিত অঞ্চলভিত্তিক বৃদ্ধির রেখা প্রতিটা প্লটের মাপা গাছের ওপর প্রয়োগ করা, সঙ্গে সাইটের নিচের সীমায় সামনের ২০ বছর পর্যন্ত প্রোটোটাইপ ক্রেডিট। এটা একটা সূত্র, প্রশিক্ষিত মডেল নয়।",
  "Not claimed": "দাবি করা হয় না",
  "Carbon figures from satellite images. The satellite layers were tested and did not improve the estimates, so they are map context only.":
    "স্যাটেলাইট ছবি থেকে কার্বনের সংখ্যা। স্যাটেলাইট স্তর পরীক্ষা করা হয়েছে, অনুমান ভালো করেনি, তাই এগুলো শুধু মানচিত্রের পটভূমি।",
  "Real field sensors. The stations are simulated and labelled so.":
    "আসল মাঠের সেন্সর। স্টেশনগুলো নকল, আর সেভাবেই লেখা আছে।",
  "Re-measure check: a plot an auditor measured again is compared with its first survey and with the growth curve, less the site's withheld share. It is a rule, not a trained model.":
    "আবার মাপার যাচাই: অডিটর কোনো প্লট আবার মাপলে তা প্রথম জরিপের সঙ্গে আর বৃদ্ধির রেখার সঙ্গে, সাইটের বাদ রাখা অংশ বাদ দিয়ে, মেলানো হয়। এটা একটা নিয়ম, প্রশিক্ষিত মডেল নয়।",
};
