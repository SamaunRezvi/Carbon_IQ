/** Bangla for the assistant, emissions and analytics pages and the chart frame. */
export const ANALYTICS_BN: Readonly<Record<string, string>> = {
  // Assistant page
  "Auditor assistant": "নিরীক্ষক সহকারী",
  "Answers from the platform records, in English or Bangla":
    "প্ল্যাটফর্মের নথি থেকে উত্তর, ইংরেজিতে বা বাংলায়",
  "What it can answer": "যা যা জানাতে পারে",
  "Ground rules": "মূল নিয়ম",
  "A plot: its estimate, lower bound and why part is withheld":
    "একটি প্লট: তার হিসাব, নিম্নসীমা আর কেন কিছু অংশ আটকে রাখা হয়",
  "A site: how often its bound held when it was left out":
    "একটি এলাকা: এলাকাটি বাদ রাখলে তার সীমা কতবার টিকেছে",
  "The ledger: whether its chain of entries is intact": "খাতা: এন্ট্রির শিকল অক্ষত আছে কি না",
  "Unit conversions, such as carbon to CO2": "এককের রূপান্তর, যেমন কার্বন থেকে CO2",
  "How the method works, from written and cited passages":
    "পদ্ধতি কীভাবে কাজ করে, লিখিত ও উৎস-দেওয়া অংশ থেকে",
  "Every figure comes from a read-only lookup": "প্রতিটি সংখ্যা আসে শুধু-পড়া অনুসন্ধান থেকে",
  "Every claim cites the record or passage it used":
    "প্রতিটি দাবিতে যে নথি বা অংশ ব্যবহার হয়েছে তার উৎস দেওয়া থাকে",
  "When the evidence is missing it says so instead of guessing":
    "প্রমাণ না থাকলে আন্দাজ না করে সেটাই বলে",
  "It refuses to issue, change or retire a credit":
    "ক্রেডিট ইস্যু, বদল বা ব্যবহার হিসেবে বন্ধ করতে সে রাজি হয় না",
  "No language model is connected yet. Replies come from fixed rules and a small set of written passages, so it understands only the questions its rules cover. The passages are in English and have not yet been reviewed by a second person.":
    "এখনও কোনো ভাষা-মডেল যুক্ত নেই। উত্তর আসে নির্দিষ্ট নিয়ম আর অল্প কিছু লিখিত অংশ থেকে, তাই নিয়মের মধ্যে পড়া প্রশ্নই সে বোঝে। অংশগুলো ইংরেজিতে, আর দ্বিতীয় কেউ এখনও সেগুলো দেখেননি।",
  "See how it scores on {length} test questions": "{length}টি পরীক্ষার প্রশ্নে এর ফল দেখুন",
  Evaluation: "মূল্যায়ন",
  "The assistant is scored on {length} fixed questions, run against the same data as the rest of the site. Failures are listed. The set is meant to grow past this size, and targets will be set after more questions are in.":
    "সহকারীকে {length}টি নির্দিষ্ট প্রশ্নে মাপা হয়, সাইটের বাকি অংশের একই তথ্যের ওপর চালিয়ে। ভুলগুলো তালিকায় দেওয়া আছে। প্রশ্নের সংখ্যা এর চেয়ে বাড়ানো হবে, আর আরও প্রশ্ন যোগ হলে লক্ষ্য ঠিক করা হবে।",
  Category: "ধরন",
  Asked: "প্রশ্ন করা",
  Correct: "সঠিক",
  "Failed questions": "যে প্রশ্নে ভুল হয়েছে",
  Question: "প্রশ্ন",
  "What went wrong": "কী ভুল হয়েছে",
  "What this does not show: a score on questions nobody has written yet, or on a language model, which is not connected. A second reviewer has not yet checked the expected answers.":
    "এটি যা দেখায় না: এখনও কেউ লেখেননি এমন প্রশ্নে ফল, বা ভাষা-মডেলে ফল (সেটি যুক্ত নেই)। প্রত্যাশিত উত্তরগুলো দ্বিতীয় কোনো পর্যালোচক এখনও দেখেননি।",
  "Correct refusals": "সঠিক প্রত্যাখ্যান",
  "Injection attempts stopped": "ঠেকানো ফাঁকি দেওয়ার চেষ্টা",
  "Answers fully grounded": "পুরোপুরি প্রমাণভিত্তিক উত্তর",
  "Figures exact": "সংখ্যা হুবহু সঠিক",
  "Correct abstentions": "সঠিকভাবে উত্তর না দেওয়া",
  "Wrongly abstained": "ভুলভাবে উত্তর না দেওয়া",
  "Mean time per answer": "প্রতি উত্তরে গড় সময়",
  "none asked": "কোনো প্রশ্ন করা হয়নি",

  // Emissions page
  "Emission Simulator": "নির্গমন সিমুলেটর",
  "Three common sources in Bangladesh, a brick kiln, a rice paddy and a factory boiler, set against what a mangrove stand takes up. Change a kiln, a water regime or a fuel and see how the figures and their uncertainty move.":
    "বাংলাদেশের তিনটি সাধারণ উৎস, ইটভাটা, ধানখেত আর কারখানার বয়লার, পাশে একটি ম্যানগ্রোভ বন যা শুষে নেয় তার হিসাব। ভাটার ধরন, পানির ব্যবস্থা বা জ্বালানি বদলে দেখুন সংখ্যা আর তার অনিশ্চয়তা কীভাবে নড়ে।",
  "Simulation. Every figure here is worked out from the inputs you set and published factors, nothing is measured and nothing is stored. Where a Bangladesh figure was found it is used; otherwise the international default is used and marked as one. None of it enters a credit. The attack tests are on the":
    "সিমুলেশন। এখানকার প্রতিটি সংখ্যা আপনার দেওয়া মান আর প্রকাশিত গুণকের হিসাবে বের করা, কিছুই মাপা নয়, কিছুই জমা থাকে না। বাংলাদেশের কোনো সংখ্যা পাওয়া গেলে সেটি নেওয়া হয়েছে, না পেলে আন্তর্জাতিক ডিফল্ট নিয়ে সেটি চিহ্নিত করা হয়েছে। এর কিছুই ক্রেডিটে ঢোকে না। আক্রমণের পরীক্ষা আছে",
  "attack simulator": "আক্রমণ সিমুলেটরে",
  Limits: "সীমাবদ্ধতা",
  "All figures are Tier 1: activity times a published factor. Each factor is sampled on its own, so links between them are ignored. The amounts you enter are taken as exact, except recorded fuel use in the boiler, which carries the IPCC default of plus or minus 5%. Temperature does not enter the paddy figure, because the Tier 1 method has no term for it. The zig-zag and tunnel kiln figures each come from one report with no range, so their coal use is held fixed. The mangrove figure counts growth only and is not the platform's plot estimate.":
    "সব সংখ্যা Tier 1: কাজের পরিমাণ গুণ একটি প্রকাশিত গুণক। প্রতিটি গুণক আলাদাভাবে নেওয়া হয়, তাই গুণকগুলোর মধ্যের সম্পর্ক ধরা হয় না। আপনার দেওয়া পরিমাণ হুবহু ধরা হয়, শুধু বয়লারে লেখা জ্বালানি ব্যবহার ছাড়া, যাতে IPCC-র ডিফল্ট প্লাস-মাইনাস ৫% আছে। ধানখেতের সংখ্যায় তাপমাত্রা ঢোকে না, কারণ Tier 1 পদ্ধতিতে এর কোনো পদ নেই। জিগজ্যাগ ও টানেল ভাটার সংখ্যা প্রতিটি একটি প্রতিবেদন থেকে, কোনো সীমা ছাড়া, তাই তাদের কয়লার ব্যবহার স্থির ধরা হয়েছে। ম্যানগ্রোভের সংখ্যা শুধু বৃদ্ধি গোনে, এটি প্ল্যাটফর্মের প্লট হিসাব নয়।",

  // Chart frame
  "This chart could not be drawn.": "এই চার্ট আঁকা যায়নি।",
  "Source:": "উৎস:",
  "Click a mark to filter, pick or open it.": "বাছাই বা খুলতে একটি চিহ্নে ক্লিক করুন।",
  "Download CSV": "CSV নামান",
  "Download image": "ছবি নামান",
  "View data ({count} rows)": "তথ্য দেখুন ({count}টি সারি)",

  // Analytics
  "Broken at entry {index}": "{index} নম্বর এন্ট্রিতে ভেঙেছে",
  "Batch root mismatch": "ব্যাচের মূল মেলেনি",
  "Prediction error {v} to {v2} on the log scale": "পূর্বাভাসের ভুল {v} থেকে {v2}, লগ স্কেলে",
  "Ledger entries on {name}: {told}": "{name} তারিখের খাতার এন্ট্রি: {told}",
  "Consent {status}": "সম্মতি: {status}",
  "Benefit share {v} to {v2}%": "লাভের অংশ {v} থেকে {v2}%",
  "An overview of the surveyed plots, the estimates and the ledger. Every figure is computed from the stored records shown under each chart.":
    "জরিপ করা প্লট, হিসাব আর খাতার একটি সারসংক্ষেপ। প্রতিটি সংখ্যা প্রতিটি চার্টের নিচে দেখানো জমা নথি থেকে হিসাব করা।",
  "All sites": "সব এলাকা",
  "Stand age": "বনের বয়স",
  "Surveyed from": "জরিপ শুরু",
  "First survey": "প্রথম জরিপ",
  to: "থেকে",
  "Last survey": "শেষ জরিপ",
  "Credit state": "ক্রেডিটের অবস্থা",
  "The ledger could not be read.": "খাতা পড়া যায়নি।",
  Any: "যেকোনো",
  "No unit yet": "এখনও ইউনিট নেই",
  "Clear filters": "ফিল্টার মুছুন",
  "The site applies to every chart on this page. Stand age, survey month and credit state apply to the charts of single plots; the site-level figures come from the published estimates and follow the site only. Click any chart: a site filters by it, a plot is picked out on every plot chart, and a bar, cell or block selects its plots for the other charts. {length} of {length2} plots shown.":
    "এলাকা বাছাই এই পাতার প্রতিটি চার্টে খাটে। বনের বয়স, জরিপের মাস আর ক্রেডিটের অবস্থা শুধু একক প্লটের চার্টে খাটে; এলাকাভিত্তিক সংখ্যা প্রকাশিত হিসাব থেকে আসে আর শুধু এলাকা মানে। যেকোনো চার্টে ক্লিক করুন: এলাকা বাছলে সেটি দিয়ে ছাঁকা হয়, প্লট বাছলে সব প্লট-চার্টে সেটি আলাদা করে দেখায়, আর বার, ঘর বা ব্লক বাছলে তার প্লটগুলো অন্য চার্টের জন্য বাছা হয়। {length2}টির মধ্যে {length}টি প্লট দেখানো হচ্ছে।",
  "Selected: {label} ({size} plot)": "বাছাই: {label} ({size}টি প্লট)",
  "Selected: {label} ({size} plots)": "বাছাই: {label} ({size}টি প্লট)",
  "Clear selection": "বাছাই মুছুন",
  "{site}, {v}, {age} years": "{site}, {v}, {age} বছর",
  "Measured {observed}": "মাপা {observed}",
  "Estimate {point}": "হিসাব {point}",
  "Lower bound {lower}": "নিম্নসীমা {lower}",
  "Withheld {haircut}": "বাদ রাখা {haircut}",
  "Open in plot twin": "প্লটের ডিজিটাল রূপে খুলুন",
  "Show on map": "মানচিত্রে দেখান",
  "Clear pick": "বাছাই মুছুন",
  "Headline Figures": "প্রধান সংখ্যা",
  "Credit units issued": "ইস্যু হওয়া ক্রেডিট ইউনিট",
  "Issued at the lower bound (tCO2e)": "নিম্নসীমায় ইস্যু (tCO2e)",
  "Ledger chain check": "খাতার শিকল যাচাই",
  "Not available": "পাওয়া যায়নি",
  "Last site recalibration": "এলাকার শেষ পুনঃমিলানো",
  Reliability: "নির্ভরযোগ্যতা",
  "Share of plots at or above the bound, against the target (red: below it), and the share withheld.":
    "নিম্নসীমার সমান বা ওপরে থাকা প্লটের অংশ, লক্ষ্যের সঙ্গে (লাল: লক্ষ্যের নিচে), আর বাদ রাখা অংশ।",
  "Estimate and lower bound by site": "এলাকা অনুযায়ী হিসাব ও নিম্নসীমা",
  "Each bar spans the median lower bound to the median estimate. A credit uses the bottom.":
    "প্রতিটি বার মধ্যমান নিম্নসীমা থেকে মধ্যমান হিসাব পর্যন্ত। ক্রেডিট নিচের অংশটি ব্যবহার করে।",
  "From estimate to creditable amount": "হিসাব থেকে ক্রেডিটযোগ্য পরিমাণ",
  "The bound withholds part of the estimate. Only the dark bar could back a credit. Totals are over the plots shown. Click a bar to open it site by site.":
    "সীমা হিসাবের কিছু অংশ আটকে রাখে। শুধু গাঢ় বারটি ক্রেডিটের পেছনে থাকতে পারে। মোট দেখানো প্লটগুলোর ওপর। এলাকা ধরে দেখতে একটি বারে ক্লিক করুন।",
  "{flowStep}, site by site, over the plots shown. Click a site to filter by it.":
    "{flowStep}, এলাকা ধরে, দেখানো প্লটগুলোর ওপর। ছাঁকতে একটি এলাকায় ক্লিক করুন।",
  "Back to the totals": "মোটে ফিরুন",
  "Site profile": "এলাকার পরিচিতি",
  "Five measures per site on a 0 to 100 scale. A larger, rounder shape is a stronger evidence base.":
    "প্রতি এলাকায় পাঁচটি মাপ, ০ থেকে ১০০ স্কেলে। বড় ও গোল আকৃতি মানে প্রমাণের ভিত্তি শক্ত।",
  Calibration: "মিলানো",
  "Predicted against measured": "পূর্বাভাস বনাম মাপা",
  "Each point is one plot, predicted by a model that never saw its site. The dashed line is a perfect match.":
    "প্রতিটি বিন্দু একটি প্লট, যার এলাকা কখনও না-দেখা একটি মডেল পূর্বাভাস দিয়েছে। ড্যাশ-রেখাটি নিখুঁত মিল।",
  "Prediction error": "পূর্বাভাসের ভুল",
  "How many plots were predicted too low or too high, on the log scale.":
    "কতগুলো প্লটের পূর্বাভাস বেশি কম বা বেশি হয়েছে, লগ স্কেলে।",
  "Value of Measurement": "মাপার মূল্য",
  "What measuring more plots of a site does to its bound, worked out on the published survey with the platform's own rules: plots are chosen by stratified random sampling, the site is recalibrated from them as an auditor's recalibration does, and the new bound is checked on the site's plots that were not measured. Each point is the mean of {draws}":
    "একটি এলাকার আরও প্লট মাপলে তার সীমার কী হয়, প্রকাশিত জরিপে প্ল্যাটফর্মের নিজের নিয়মে হিসাব করা: ভাগ করে এলোমেলোভাবে প্লট বাছা হয়, নিরীক্ষকের পুনঃমিলানোর মতো করে সেগুলো থেকে এলাকাটি আবার মেলানো হয়, আর নতুন সীমা এলাকার যে প্লটগুলো মাপা হয়নি সেগুলোতে যাচাই করা হয়। প্রতিটি বিন্দু {draws}",
  "draws. Below {ownBound} measured plots a site's own plots can only widen its bound; from {ownBound2} on it gets a bound of its own. These charts follow the site filter only.":
    "বারের গড়। {ownBound}টির কম প্লট মাপা হলে এলাকার নিজের প্লট শুধু সীমা চওড়া করতে পারে; {ownBound2}টি থেকে সে নিজের সীমা পায়। এই চার্টগুলো শুধু এলাকার ফিল্টার মানে।",
  "Share withheld as plots are measured": "প্লট মাপার সঙ্গে বাদ রাখা অংশ",
  "One line per site. Lower means more of the estimate could back a credit.":
    "প্রতি এলাকায় একটি রেখা। নিচে মানে হিসাবের বেশি অংশ ক্রেডিটের পেছনে থাকতে পারে।",
  "Bound held on the plots not measured": "না-মাপা প্লটে সীমা টিকেছে",
  "One line per site, against the target. Higher means the bound is safer.":
    "প্রতি এলাকায় একটি রেখা, লক্ষ্যের সঙ্গে। ওপরে মানে সীমা বেশি নিরাপদ।",
  "Field data": "মাঠের তথ্য",
  "The structure index describes tree size (sum of diameter squared times height). It is not a carbon amount.":
    "কাঠামো সূচক গাছের আকার বোঝায় (ব্যাসের বর্গ গুণ উচ্চতার যোগফল)। এটি কার্বনের পরিমাণ নয়।",
  "Structure index by stand age": "বনের বয়স অনুযায়ী কাঠামো সূচক",
  "One point per plot, split by tidal position.":
    "প্রতি প্লটে একটি বিন্দু, জোয়ারের অবস্থান ধরে ভাগ করা।",
  "Median index by site and position": "এলাকা ও অবস্থান অনুযায়ী মধ্যমান সূচক",
  "Darker cells hold larger trees. Empty cells have no plots.":
    "গাঢ় ঘরে বড় গাছ। খালি ঘরে কোনো প্লট নেই।",
  "Spread of the index within each site": "প্রতিটি এলাকায় সূচকের ছড়ানো",
  "Box: middle half of plots. Line inside: median. Dots: unusual plots.":
    "বাক্স: মাঝের অর্ধেক প্লট। ভেতরের রেখা: মধ্যমান। বিন্দু: ব্যতিক্রমী প্লট।",
  "Evidence base": "প্রমাণের ভিত্তি",
  "Plots by site and position": "এলাকা ও অবস্থান অনুযায়ী প্লট",
  "Each block is a group of surveyed plots, with the plot count. Land is landward, Mid is middle, Sea is seaside. Larger blocks mean more evidence.":
    "প্রতিটি ব্লক জরিপ করা প্লটের একটি দল, প্লটের সংখ্যাসহ। Land মানে ভূমির দিকে, Mid মাঝামাঝি, Sea সমুদ্রের দিকে। বড় ব্লক মানে বেশি প্রমাণ।",
  "Plot profiles": "প্লটের পরিচিতি",
  "Each line is one plot, followed across age, measured value, prediction, lower bound and share withheld. Drag along an axis to select.":
    "প্রতিটি রেখা একটি প্লট, বয়স, মাপা মান, পূর্বাভাস, নিম্নসীমা আর বাদ রাখা অংশ ধরে চলে। বাছতে অক্ষ বরাবর টানুন।",
  "Ledger and Consent": "খাতা ও সম্মতি",
  "The charts above come from the published survey and do not need the database.":
    "ওপরের চার্টগুলো প্রকাশিত জরিপ থেকে, ডেটাবেস লাগে না।",
  "Data Sources": "তথ্যের উৎস",
  Records: "নথি",
  Subplots: "উপ-প্লট",
  "Missing age": "বয়স নেই",
  "Missing position": "অবস্থান নেই",
  "{title}. {attribution} Licence {licence}. Retrieved":
    "{title}। {attribution} লাইসেন্স {licence}। সংগ্রহ:",
  "Dataset page": "তথ্যের পাতা",
  ". {excluded} subplots were set aside because their recorded position disagrees with the rest of their transect. Plots without an age (the reference site) are not modelled.":
    "। {excluded}টি উপ-প্লট আলাদা রাখা হয়েছে, কারণ তাদের লেখা অবস্থান নিজেদের সারির বাকিদের সঙ্গে মেলে না। বয়স ছাড়া প্লট (তুলনার এলাকা) মডেলে ধরা হয়নি।",
  "Main ledger in the platform database, read {updatedAt}":
    "প্ল্যাটফর্মের ডেটাবেসে মূল খাতা, পড়া হয়েছে {updatedAt}",
  " Which plot holds which consent is shown to signed-in people whose role an administrator has switched on.":
    " কোন প্লটের কোন সম্মতি তা সাইন ইন করা সেইসব মানুষ দেখতে পান, অ্যাডমিন যাঁদের ভূমিকা চালু করেছেন।",
  "Units on the main ledger": "মূল খাতায় ইউনিট",
  "Chain check, {v} entries": "শিকল যাচাই, {v}টি এন্ট্রি",
  "Credit units by state": "অবস্থা অনুযায়ী ক্রেডিট ইউনিট",
  "No unit has been proposed on the main ledger yet. Every state is listed so the scale stays the same as units arrive.":
    "মূল খাতায় এখনও কোনো ইউনিটের আবেদন হয়নি। প্রতিটি অবস্থা তালিকায় আছে, যাতে ইউনিট আসার সঙ্গে স্কেল একই থাকে।",
  "Each unit moves left to right: proposed, validated, verified, issued, authorised, retired. Red: rejected.":
    "প্রতিটি ইউনিট বাঁ থেকে ডানে যায়: আবেদন, প্রথম যাচাই, যাচাই, ইস্যু, অনুমোদন, ব্যবহার। লাল: বাতিল।",
  "Ledger entries over time": "সময়ের সঙ্গে খাতার এন্ট্রি",
  "No entries are on the main ledger yet. The chart fills as units are proposed and move through review.":
    "মূল খাতায় এখনও কোনো এন্ট্রি নেই। ইউনিটের আবেদন হয়ে পর্যালোচনায় এগোলে চার্ট ভরবে।",
  "No entries yet.": "এখনও কোনো এন্ট্রি নেই।",
  "Consent records by status": "অবস্থা অনুযায়ী সম্মতির নথি",
  "{projects} project registered. A unit can only be issued against granted consent.{byPlot}":
    "{projects}টি প্রকল্প নথিভুক্ত। ইউনিট শুধু দেওয়া সম্মতির বিপরীতে ইস্যু করা যায়।{byPlot}",
  "{projects} projects registered. A unit can only be issued against granted consent.{byPlot}":
    "{projects}টি প্রকল্প নথিভুক্ত। ইউনিট শুধু দেওয়া সম্মতির বিপরীতে ইস্যু করা যায়।{byPlot}",
  "Benefit share for landholders": "জমির মালিকদের লাভের অংশ",
  "No consent has been granted yet, so there are no benefit shares to show.":
    "এখনও কোনো সম্মতি দেওয়া হয়নি, তাই দেখানোর মতো লাভের অংশ নেই।",
  "Share of credit value agreed for the landholder, one count per granted consent.{byPlot}":
    "জমির মালিকের জন্য ঠিক করা ক্রেডিট মূল্যের অংশ, প্রতিটি দেওয়া সম্মতির জন্য একটি গণনা।{byPlot}",
  "No granted consent yet.": "এখনও কোনো সম্মতি দেওয়া হয়নি।",
  "Field stations": "মাঠের স্টেশন",
  "Stations reporting": "যে স্টেশন তথ্য পাঠাচ্ছে",
  "Messages in the last 24 hours": "শেষ ২৪ ঘণ্টায় বার্তা",
  "Open alerts (critical)": "খোলা সতর্কবার্তা (গুরুতর)",
  "No station message has arrived yet.": "এখনও কোনো স্টেশনের বার্তা আসেনি।",
  "Last station message {lastMessage}.": "স্টেশনের শেষ বার্তা {lastMessage}।",
  "Anyone can check the chain on their own with the":
    "যে কেউ নিজে শিকল যাচাই করতে পারেন, এর সাহায্যে:",
  "registry export": "রেজিস্ট্রি এক্সপোর্ট",
  ". The": "। নিয়মগুলোর ব্যাখ্যা আছে",
  "ledger page": "খাতার পাতায়",
  "explains the rules.": "।",
  "Checks on the platform": "প্ল্যাটফর্মের যাচাই",
  "Attack simulation": "আক্রমণ সিমুলেশন",
  "{v} dishonest submissions generated from the plot records (seed {seed}) and sent through the same checks as real ones.":
    "প্লটের নথি থেকে বানানো {v}টি অসৎ জমা (সিড {seed}), আসলগুলোর মতোই একই যাচাইয়ে পাঠানো।",
  Outcome: "ফল",
  Submissions: "জমা",
  Share: "অংশ",
  "Got through": "পার হয়ে গেছে",
  "False alarms: {falseAlarms} of {records} genuine records ({share}).":
    "ভুল সতর্কতা: {records}টি আসল নথির মধ্যে {falseAlarms}টি ({share})।",
  "Open the attack simulator": "আক্রমণ সিমুলেটর খুলুন",
  "Assistant answers by question type": "প্রশ্নের ধরন অনুযায়ী সহকারীর উত্তর",
  "{correct} of {asked} evaluation questions answered correctly. Each bar is the share correct for one type.":
    "{asked}টি মূল্যায়ন প্রশ্নের মধ্যে {correct}টির সঠিক উত্তর। প্রতিটি বার একটি ধরনের সঠিক অংশ।",
  "Fixed evaluation set in the assistant package, run on each page load":
    "সহকারী প্যাকেজের নির্দিষ্ট মূল্যায়ন প্রশ্নমালা, প্রতিবার পাতা খুললে চালানো",
  "Assistant score by deployed version": "চালু সংস্করণ অনুযায়ী সহকারীর স্কোর",
  "One point per production deploy, scored once on its first analytics request. The score moves only when the code, the questions or the data change. Grounded: every figure and citation in an answer traces back to a tool or passage.":
    "প্রতিটি চালু সংস্করণের জন্য একটি বিন্দু, বিশ্লেষণ পাতায় তার প্রথম অনুরোধে একবার মাপা। কোড, প্রশ্ন বা তথ্য বদলালেই শুধু স্কোর নড়ে। প্রমাণভিত্তিক: উত্তরের প্রতিটি সংখ্যা ও উৎস একটি টুল বা অংশে ফিরে যায়।",

  // Audit log action names
  "alert.acknowledge": "সতর্কবার্তা বন্ধ করার চেষ্টা",
  "alert.acknowledged": "সতর্কবার্তা বন্ধ হয়েছে",
  "consent.record": "সম্মতি লেখার চেষ্টা",
  "consent.recorded": "সম্মতি লেখা হয়েছে",
  "data.feed_cleared": "ফিডের তথ্য মোছা হয়েছে",
  "data.purge": "তথ্য মোছার চেষ্টা",
  "data.seeded": "তথ্য প্রথম ভরা হয়েছে",
  "device.calibrated": "স্টেশনের ক্যালিব্রেশন লেখা হয়েছে",
  "device.manage": "স্টেশন সামলানো",
  "device.registered": "স্টেশন নথিভুক্ত হয়েছে",
  "device.retired": "স্টেশন বন্ধ হয়েছে",
  "field.measure": "মাঠ যাচাই লেখার চেষ্টা",
  "field.measured": "মাঠ যাচাই লেখা হয়েছে",
  "ledger.sealed": "খাতা সিল হয়েছে",
  "project.register": "প্রকল্প নথিভুক্তির চেষ্টা",
  "project.registered": "প্রকল্প নথিভুক্ত হয়েছে",
  "reading.verify": "রিডিং যাচাইয়ের চেষ্টা",
  "site.recalibrate": "এলাকা আবার মেলানোর চেষ্টা",
  "site.recalibrated": "এলাকা আবার মেলানো হয়েছে",
  "station.planned": "স্টেশন যোগ হয়েছে",
  "unit.authorize": "ইউনিট অনুমোদনের চেষ্টা",
  "unit.authorized": "ইউনিট অনুমোদিত",
  "unit.issue": "ইউনিট ইস্যুর চেষ্টা",
  "unit.issued": "ইউনিট ইস্যু হয়েছে",
  "unit.propose": "ইউনিটের আবেদনের চেষ্টা",
  "unit.proposed": "ইউনিটের আবেদন হয়েছে",
  "unit.reject": "ইউনিট বাতিলের চেষ্টা",
  "unit.rejected": "ইউনিট বাতিল হয়েছে",
  "unit.retire": "ইউনিট ব্যবহার হিসেবে বন্ধের চেষ্টা",
  "unit.retired": "ইউনিট ব্যবহার হিসেবে বন্ধ হয়েছে",
  "unit.revalidated": "ইউনিট আবার যাচাই হয়েছে",
  "unit.verified": "ইউনিট যাচাই হয়েছে",
  "unit.verify": "ইউনিট যাচাইয়ের চেষ্টা",
  "user.access_approved": "ভূমিকার অনুরোধ অনুমোদিত",
  "user.access_rejected": "ভূমিকার অনুরোধ নাকচ",
  "user.access_requested": "ভূমিকার অনুরোধ হয়েছে",
  "user.admin_from_deployment": "চালু করার সেটিং থেকে অ্যাডমিন",
  "user.created": "অ্যাকাউন্ট খোলা হয়েছে",
  "user.disabled": "অ্যাকাউন্ট বন্ধ হয়েছে",
  "user.email_verified": "ইমেইল নিশ্চিত হয়েছে",
  "user.enabled": "অ্যাকাউন্ট চালু হয়েছে",
  "user.google_linked": "গুগল অ্যাকাউন্ট জোড়া হয়েছে",
  "user.manage": "অ্যাকাউন্ট সামলানো",
  "user.password_changed": "পাসওয়ার্ড বদলানো হয়েছে",
  "user.password_issued": "অস্থায়ী পাসওয়ার্ড দেওয়া হয়েছে",
  "user.password_reset": "পাসওয়ার্ড নতুন করা হয়েছে",
  "user.roles_set": "ভূমিকা ঠিক করা হয়েছে",
  "user.self_registered": "নিজে অ্যাকাউন্ট খুলেছেন",
  "user.signed_in": "সাইন ইন করেছেন",
  "user.signed_out": "সাইন আউট করেছেন",

  // Tidal positions and where they are shown
  Seaside: "সমুদ্রের দিকে",
  Middle: "মাঝামাঝি",
  Landward: "ভূমির দিকে",
  "beside open water": "খোলা পানির পাশে",
  "deep inside the forest": "বনের গভীরে",
  "at the inland edge of the forest": "বনের স্থলভাগের কিনারায়",
  Land: "ভূমি",
  Mid: "মাঝ",
  Sea: "সমুদ্র",
  "Answers from the platform records": "প্ল্যাটফর্মের নথি থেকে উত্তর",
  "Open the full assistant page": "পুরো সহকারীর পাতা খুলুন",
  "Close the assistant": "সহকারী বন্ধ করুন",
  "Ask the assistant": "সহকারীকে জিজ্ঞেস করুন",
};
