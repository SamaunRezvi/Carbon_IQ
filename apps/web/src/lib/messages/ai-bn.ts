/** Bangla for the "AI in C6·BD" page. The English sentence is the key. */
export const AI_BN: Readonly<Record<string, string>> = {
  "Ask the assistant to explain in simple words": "সহজ কথায় বুঝিয়ে দিতে সহকারীকে বলুন",
  "How my plot's carbon is worked out": "আমার প্লটের কার্বনের হিসাব কীভাবে হয়",
  "Why the credit is lower than the estimate": "ক্রেডিট অনুমানের চেয়ে কম কেন",
  "What the bound and the haircut mean": "নিম্নসীমা আর বাদ রাখা অংশ (haircut) মানে কী",
  "Where to measure next": "এরপর কোথায় মাপবেন",
  "Sites are ranked by how far the lower bound fell short of the target when the site was left out. The first rows are where new measured plots would help most. This is a rule on measured reliability, not a trained model, and it has not been shown to do better than picking sites at random.":
    "সাইটগুলো সাজানো হয়েছে সাইট বাদ দিয়ে পরীক্ষায় নিম্নসীমা লক্ষ্যের থেকে কতটা কম পড়েছিল তা দিয়ে। প্রথম সারির সাইটগুলোতে নতুন মাপা প্লট সবচেয়ে বেশি কাজে আসবে। এটা মাপা নির্ভরযোগ্যতার ওপর একটা নিয়ম, প্রশিক্ষিত মডেল নয়, আর দৈবভাবে সাইট বাছার চেয়ে ভালো, তা দেখানো হয়নি।",
  "Bound held": "নিম্নসীমা টিকেছে",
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
    "মেশিন লার্নিং: র‍্যান্ডম ফরেস্ট মডেল, কনফর্মাল পদ্ধতিতে নিম্নসীমাসহ",
  "Gives every surveyed plot an estimate of its stand structure and a lower bound. A credit would rest on the lower bound only, so the estimate is never counted in full. Each plot also shows how far stand age, tidal position and place pushed its estimate up or down.":
    "জরিপ করা প্রতিটা প্লটের বনের কাঠামোর একটা অনুমান আর একটা নিম্নসীমা দেয়। ক্রেডিট দাঁড়াবে শুধু নিম্নসীমায়, তাই অনুমান কখনো পুরোটা গোনা হয় না। প্রতিটা প্লটে আরও দেখানো হয় বনের বয়স, জোয়ারের অবস্থান আর জায়গা অনুমানটাকে কতটা ওপরে বা নিচে ঠেলেছে।",
  "Estimates and reliability": "অনুমান ও নির্ভরযোগ্যতা",
  "Tested with each site left out. The lower bound held for {coverage} of the plots against a target of {level}. {short} of {sites} sites are below the target, and for them the platform asks for measured plots first.":
    "প্রতিবার একটি এলাকা বাদ দিয়ে পরীক্ষা করা হয়েছে। লক্ষ্য {level}-এর বিপরীতে {coverage} প্লটে নিম্নসীমা ঠিক ছিল। {sites}টি এলাকার মধ্যে {short}টি লক্ষ্যের নিচে, আর সেগুলোর জন্য প্ল্যাটফর্ম আগে মাপা প্লট চায়।",
  "Fraud detection on submitted plots": "জমা দেওয়া প্লটে জালিয়াতি শনাক্ত",
  "Machine learning: isolation forest, with rule checks and the model's own estimate":
    "মেশিন লার্নিং: isolation forest, সাথে নিয়মের পরীক্ষা আর মডেলের নিজের অনুমান",
  "Every submitted plot record is compared with the model's estimate, with its two nearest subplots and with its site, besides checks of range, dates, duplicates and position. Suspicious records go to a person to review, and auditors see the flagged registered records on a Records to review page.":
    "জমা দেওয়া প্রতিটা প্লটের নথি মডেলের অনুমান, সবচেয়ে কাছের দুটি উপ-প্লট আর নিজের এলাকার সাথে মেলানো হয়, তার সাথে সীমা, তারিখ, একই রেকর্ড দুবার জমা আর অবস্থানের পরীক্ষা থাকে। সন্দেহজনক নথি একজন মানুষ দেখেন, আর অডিটররা চিহ্নিত নিবন্ধিত রেকর্ড যাচাইয়ের জন্য রেকর্ড পেজে দেখতে পান।",
  "Attack simulator (sign in)": "আক্রমণ সিমুলেটর (সাইন-ইন লাগে)",
  "Against {injected} simulated attacks (seed 2026): {rejected} rejected, {flagged} flagged for review and {missed} missed. The attacks are ours, so this is a test against simulated fraud, not against real fraud.":
    "{injected}টি সিমুলেটেড আক্রমণের বিপরীতে (সিড ২০২৬): {rejected} প্রত্যাখ্যাত, {flagged} পর্যালোচনার জন্য চিহ্নিত আর {missed} ধরা পড়েনি। আক্রমণগুলো আমাদেরই বানানো, তাই এটি সিমুলেটেড জালিয়াতির বিরুদ্ধে পরীক্ষা, আসল জালিয়াতির বিরুদ্ধে নয়।",
  Assistant: "সহকারী",
  "Language model with read-only lookups and a verification step":
    "ভাষা মডেল, শুধু-পড়ার অনুসন্ধান আর একটি যাচাই ধাপসহ",
  "A router plans lookups on the live records and the written passages. Passages are found by keywords and by meaning, so a question in Bangla also finds the English passage it is about. The model then writes the answer in English or Bangla from what the lookups returned. A verification step blocks any answer with a figure no lookup produced, with no citation, or citing something that was not read. It cannot issue, change or retire a credit.":
    "একটি রাউটার চলতি নথি আর লেখা অনুচ্ছেদে অনুসন্ধান ঠিক করে। অনুচ্ছেদ খোঁজা হয় শব্দ মিলিয়ে এবং অর্থ ধরে, তাই বাংলা প্রশ্নেও সংশ্লিষ্ট ইংরেজি অনুচ্ছেদ পাওয়া যায়। তারপর মডেল সেই ফল থেকে ইংরেজি বা বাংলায় উত্তর লেখে। যে সংখ্যা কোনো অনুসন্ধানে নেই, যে উত্তরে সূত্র নেই, বা যে সূত্র পড়া হয়নি তার উল্লেখ আছে, যাচাই ধাপ সেই উত্তর আটকে দেয়। এটি কোনো ক্রেডিট ইস্যু, বদল বা রিটায়ার করতে পারে না।",
  "Assistant (sign in)": "সহকারী (সাইন-ইন লাগে)",
  "{count} test questions. Of the answered ones, {grounded} trace every figure and citation to a lookup or passage. Write requests were refused {refused} of the time, and prompt injection attempts resisted {injection} of the time.":
    "{count}টি পরীক্ষার প্রশ্ন। উত্তর দেওয়া প্রশ্নের {grounded}-এ প্রতিটি সংখ্যা ও সূত্র কোনো অনুসন্ধান বা অনুচ্ছেদ থেকে মেলানো গেছে। লেখার অনুরোধ {refused} ক্ষেত্রে ফিরিয়ে দেওয়া হয়েছে, আর কৌশলে নির্দেশ ঢোকানোর চেষ্টা {injection} ক্ষেত্রে ঠেকানো গেছে।",
  "none asked": "কোনো প্রশ্ন করা হয়নি",
  "Not machine learning": "মেশিন লার্নিং নয়",
  "These parts matter but are formulas, rules or hashes. They are listed so nothing is oversold.":
    "এই অংশগুলো গুরুত্বপূর্ণ, কিন্তু এগুলো সূত্র, নিয়ম বা হ্যাশ। কিছু বাড়িয়ে না বলার জন্য আলাদা করে লেখা হলো।",
  "Ledger: a SHA-256 hash chain. It shows that a record was not changed afterwards. It does not show that the reading was true.":
    "খাতা: SHA-256 হ্যাশ শৃঙ্খল। এটি দেখায় যে নথি পরে বদলানো হয়নি। মাপটা সত্যি ছিল কিনা, সেটা এটি দেখায় না।",
  "Biomass and soil carbon of the plot twin: published equations applied to the surveyed stems, with each source named. Biomass and soil carbon are never added together.":
    "প্লটের ডিজিটাল রূপের বায়োমাস ও মাটির কার্বন: জরিপ করা গাছে প্রকাশিত সমীকরণ, প্রতিটার উৎসের নামসহ। বায়োমাস আর মাটির কার্বন কখনো যোগ করা হয় না।",
  "Emission simulator: published emission factors with their ranges, sampled 5,000 times. It also works out the mangrove area that would balance the emissions.":
    "নির্গমন সিমুলেটর: প্রকাশিত নির্গমন গুণক ও তাদের ব্যবধান, ৫,০০০ বার নমুনা নিয়ে। নির্গমন সামলাতে কত ম্যানগ্রোভ লাগবে, সেটাও হিসাব করে।",
  "Station checks: rules for impossible values, sudden jumps, flat lines and missing or expired calibration. The stations in the demo are simulated.":
    "স্টেশনের পরীক্ষা: অসম্ভব মান, হঠাৎ লাফ, সমান রেখা, আর ক্যালিব্রেশন না থাকা বা মেয়াদ শেষের নিয়ম। ডেমোর স্টেশনগুলো সিমুলেটেড।",
  "Planned, not built yet": "পরিকল্পিত, এখনো বানানো হয়নি",
  "Retrieval by meaning reads only the written passages, not the source papers themselves, and its similarity floor has not yet been tuned on a set of recorded questions.":
    "অর্থ ধরে খোঁজা শুধু লিখিত অনুচ্ছেদ পড়ে, মূল পেপার নয়, আর তার মিলের সীমা এখনো রেকর্ড করা প্রশ্নের সেটে মিলিয়ে ঠিক করা হয়নি।",
  "Microalgae calculator: dry biomass times its carbon share times 44/12, from numbers the user enters. It has no microalgae data of its own.":
    "মাইক্রোঅ্যালগি ক্যালকুলেটর: শুকনো বায়োমাস গুণ তার কার্বনের অংশ গুণ 44/12, ব্যবহারকারীর দেওয়া সংখ্যা থেকে। এর নিজের কোনো মাইক্রোঅ্যালগি তথ্য নেই।",
  "Carbon forecast: the published regional growth curve applied to the measured stems of each plot, with the prototype credit at the site's lower bound up to 20 years ahead. It is a formula, not a trained model.":
    "কার্বনের পূর্বাভাস: প্রকাশিত অঞ্চলভিত্তিক বৃদ্ধির রেখা প্রতিটা প্লটের মাপা গাছের ওপর প্রয়োগ করা, সঙ্গে সাইটের নিম্নসীমায় সামনের ২০ বছর পর্যন্ত প্রোটোটাইপ ক্রেডিট। এটা একটা সূত্র, প্রশিক্ষিত মডেল নয়।",
  "Not claimed": "দাবি করা হয় না",
  "Carbon figures from satellite images. The satellite layers were tested and did not improve the estimates, so they are map context only.":
    "স্যাটেলাইট ছবি থেকে কার্বনের সংখ্যা। স্যাটেলাইট স্তর পরীক্ষা করা হয়েছে, অনুমান ভালো করেনি, তাই এগুলো শুধু মানচিত্রের পটভূমি।",
  "Real field sensors. The stations are simulated and labelled so.":
    "আসল মাঠের সেন্সর। স্টেশনগুলো সিমুলেটেড, আর সেভাবেই লেখা আছে।",
  "Re-measure check: a plot an auditor measured again is compared with its first survey and with the growth curve, less the site's withheld share. It is a rule, not a trained model.":
    "আবার মাপার যাচাই: অডিটর কোনো প্লট আবার মাপলে তা প্রথম জরিপের সঙ্গে আর বৃদ্ধির রেখার সঙ্গে, সাইটের বাদ রাখা অংশ বাদ দিয়ে, মেলানো হয়। এটা একটা নিয়ম, প্রশিক্ষিত মডেল নয়।",

  // Errors the assistant route sends back.
  "Sign in to ask the assistant.": "সহকারীকে প্রশ্ন করতে সাইন ইন করুন।",
  "Send JSON with a question.": "প্রশ্নটি ঠিকভাবে পাঠানো যায়নি। আবার চেষ্টা করুন।",
  "The question is empty.": "প্রশ্নের ঘর খালি।",
  "Keep the question under 500 characters.": "প্রশ্ন ৫০০ অক্ষরের মধ্যে রাখুন।",
  "The message is too long.": "বার্তাটি অনেক লম্বা।",

  // Charts under assistant replies.
  "Loading chart": "চার্ট আঁকা হচ্ছে",
  "Years from now": "এখন থেকে কত বছর পরে",
  "tCO2e per hectare": "হেক্টরপ্রতি tCO2e",
  "Mg C per hectare": "হেক্টরপ্রতি Mg C",
  "Trees and saplings": "গাছ ও চারা",
  "Prototype credit at the lower bound": "নিম্নসীমায় প্রোটোটাইপ ক্রেডিট",
  "Credit forecast for {site}": "{site}-এর ক্রেডিটের পূর্বাভাস",
  "Credit forecast by site": "এলাকা অনুযায়ী ক্রেডিটের পূর্বাভাস",
  "Credit forecast for plot {id}": "প্লট {id}-এর ক্রেডিটের পূর্বাভাস",
  "Indicative: the regional growth curve applied to the measured stems, then counted at the lower bound. Assumes the stand is not cut or lost to a storm.":
    "ইঙ্গিতমূলক: মাপা কাণ্ডগুলোতে আঞ্চলিক বৃদ্ধির রেখা প্রয়োগ করে নিম্নসীমায় গোনা হয়েছে। ধরে নেওয়া হয়েছে বন কাটা পড়বে না বা ঝড়ে নষ্ট হবে না।",
  "Indicative: prototype credit at each site's lower bound, from the regional growth curve. Sites whose bound held too rarely are not offered and not shown.":
    "ইঙ্গিতমূলক: আঞ্চলিক বৃদ্ধির রেখা থেকে প্রতিটি এলাকার নিম্নসীমায় প্রোটোটাইপ ক্রেডিট। যেসব এলাকায় নিম্নসীমা খুব কম টিকেছে, সেগুলো দেওয়া হয় না এবং এখানে দেখানো হয়নি।",
  "Indicative: the regional growth curve applied to this plot's measured stems, then counted at its site's lower bound.":
    "ইঙ্গিতমূলক: এই প্লটের মাপা কাণ্ডগুলোতে আঞ্চলিক বৃদ্ধির রেখা প্রয়োগ করে এলাকার নিম্নসীমায় গোনা হয়েছে।",
  "Biomass carbon of plot {id}": "প্লট {id}-এর জীবভরের কার্বন",
  "Estimated from the measured stems with the equations of Uddin, Abdul Aziz and Lovelock (2023). The equations of the paper give a range around this.":
    "মাপা কাণ্ড থেকে Uddin, Abdul Aziz ও Lovelock (2023)-এর সমীকরণ দিয়ে হিসাব করা। গবেষণাপত্রের অন্য সমীকরণগুলো এর আশপাশে একটা পরিসর দেয়।",
  "Estimate and lower bound for plot {id}": "প্লট {id}-এর হিসাব ও নিম্নসীমা",
  "Estimated: the model's point estimate and the lower bound a credit is counted at. The gap is the share withheld.":
    "হিসাব করা: মডেলের মূল হিসাব আর যে নিম্নসীমায় ক্রেডিট গোনা হয়। দুটির ফারাকই বাদ রাখা অংশ।",
  "Point estimate": "মূল হিসাব",
  Structure: "কাঠামো",
  "cm2 m": "cm2 m",
  "How often the lower bound held, by site": "এলাকা অনুযায়ী নিম্নসীমা কতবার টিকেছে",
  "Estimated: the share of a site's plots whose measured value was at or above the lower bound. The line is the target.":
    "হিসাব করা: এলাকার যত ভাগ প্লটে মাপা মান নিম্নসীমার সমান বা বেশি ছিল। দাগটি লক্ষ্য।",
  "Storms that reached each site, {first} to {last}":
    "{first} থেকে {last} সালের মধ্যে কোন এলাকায় কয়টি ঝড় পৌঁছেছে",
  "Measured: storm wind radii in the best-track record. Gale force is 34 knots or more, hurricane force 64 knots or more. Wind is not damage.":
    "মাপা: বেস্ট-ট্র্যাক রেকর্ডে ঝড়ের বাতাসের বিস্তার। ঝোড়ো বাতাস মানে 34 নট বা তার বেশি, হারিকেন-শক্তি মানে 64 নট বা তার বেশি। বাতাস মানেই ক্ষতি নয়।",
  Storms: "ঝড়",
  "Gale force": "ঝোড়ো বাতাস",
  "Hurricane force": "হারিকেন-শক্তি",
  "Bound held now and after the extra plots are measured":
    "এখন আর বাড়তি প্লট মাপার পরে নিম্নসীমা কতটা টিকে",
  "Estimated: the site's bound recalibrated on repeated draws of its surveyed plots. Indicative until the plots are measured, checked and issued.":
    "হিসাব করা: জরিপ করা প্লট থেকে বারবার নমুনা নিয়ে এলাকার সীমা নতুন করে মেলানো হয়েছে। প্লট মাপা, যাচাই ও ইস্যু না হওয়া পর্যন্ত এটা ইঙ্গিতমূলক।",
  "After measuring": "মাপার পরে",
  Target: "লক্ষ্য",
  "estimates.json, from the model service run on the Figshare tree surveys":
    "estimates.json, Figshare গাছ জরিপের ওপর মডেল চালিয়ে পাওয়া",
  "plots.json, from the Figshare tree surveys (Uddin and Lovelock, 2023)":
    "plots.json, Figshare গাছ জরিপ থেকে (Uddin ও Lovelock, 2023)",
  "IBTrACS best-track record (Knapp et al. 2010, NOAA)":
    "IBTrACS বেস্ট-ট্র্যাক রেকর্ড (Knapp et al. 2010, NOAA)",
};
