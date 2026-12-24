/** Bangla for the twin, map, emissions, simulator and chat panels. */
export const TWIN_BN: Readonly<Record<string, string>> = {
  "No production deploy has been scored yet. The first one is stored when this page is opened on it.":
    "এখনও কোনো চালু সংস্করণের স্কোর মাপা হয়নি। সংস্করণটিতে এই পাতা প্রথম খুললে স্কোর জমা হবে।",
  "{message} The score by deployed version is kept in the database, so it is not shown.":
    "{message} সংস্করণ অনুযায়ী স্কোর ডেটাবেসে রাখা হয়, তাই এটি দেখানো যাচ্ছে না।",
  "The full question list and every miss are on the": "প্রশ্নের পুরো তালিকা আর প্রতিটি ভুল আছে",
  "assistant page": "সহকারীর পাতায়",
  "Emission Simulation": "নির্গমনের সিমুলেশন",
  "Emissions by source against the mangrove removal":
    "উৎস অনুযায়ী নির্গমন, ম্যানগ্রোভের শুষে নেওয়ার তুলনায়",
  "Change the inputs and read every factor and its source on the":
    "ইনপুট বদলান, আর প্রতিটি গুণক ও তার উৎস দেখুন",
  "None published, held fixed": "কোনো সীমা প্রকাশিত নেই, স্থির ধরা হয়েছে",
  "{lower} to {upper} (95% interval)": "{lower} থেকে {upper} (৯৫% ব্যবধান)",
  "{lower} to {upper} (across sources)": "{lower} থেকে {upper} (বিভিন্ন উৎস জুড়ে)",
  "{point} t CO2e a year at the published values, 95% interval":
    "প্রকাশিত মানে বছরে {point} t CO2e, ৯৫% ব্যবধান",
  Factor: "গুণক",
  Value: "মান",
  Range: "সীমা",
  Source: "উৎস",
  "International default": "আন্তর্জাতিক ডিফল্ট",
  "Bangladesh figure": "বাংলাদেশের সংখ্যা",
  Inputs: "ইনপুট",
  "Back to the starting inputs": "শুরুর ইনপুটে ফিরুন",
  "The starting inputs describe no real kiln, farm, factory or forest. Two come from sources: bricks fired by a typical zig-zag kiln in a year ({KILN_BRICKS_WH}) and the default South Asian rice season of {value} days ({lower} to {upper}, 2019 Refinement, {v}).":
    "শুরুর ইনপুট কোনো আসল ভাটা, খামার, কারখানা বা বনকে বোঝায় না। দুটি সংখ্যা উৎস থেকে নেওয়া: একটি সাধারণ জিগজ্যাগ ভাটায় এক বছরে পোড়ানো ইট ({KILN_BRICKS_WH}) আর দক্ষিণ এশিয়ার ডিফল্ট ধান মৌসুম {value} দিন ({lower} থেকে {upper}, ২০১৯ রিফাইনমেন্ট, {v})।",
  "Brick kiln": "ইটভাটা",
  Kiln: "ভাটা",
  "Bricks fired in a year": "এক বছরে পোড়ানো ইট",
  "A typical {v} fires": "একটি সাধারণ {v} পোড়ায়",
  "{v} bricks a year.": "বছরে {v}টি ইট।",
  "Use that": "এটি নিন",
  ". Keep the number to compare kilns on the same output.":
    "। একই উৎপাদনে ভাটাগুলোর তুলনা করতে সংখ্যাটি একই রাখুন।",
  "Rice paddy": "ধানখেত",
  Hectares: "হেক্টর",
  "Days in the field": "খেতে থাকার দিন",
  "Water while the crop grows": "ফসল বাড়ার সময় পানি",
  "Water before planting": "রোপণের আগে পানি",
  "Organic matter added": "যোগ করা জৈব পদার্থ",
  "Tonnes per hectare": "প্রতি হেক্টরে টন",
  "Factory boiler": "কারখানার বয়লার",
  Fuel: "জ্বালানি",
  "Fuel energy burned in a year (GJ, net calorific value)":
    "এক বছরে পোড়ানো জ্বালানির শক্তি (GJ, নিট তাপমান)",
  "Mangrove sink": "ম্যানগ্রোভের শোষণ",
  Climate: "জলবায়ু",
  "Planted or regrowing, so the soil is still gaining carbon":
    "রোপণ করা বা আবার গজাচ্ছে, তাই মাটি এখনও কার্বন জমাচ্ছে",
  "The platform's own plots cannot feed this yet: their estimates are a tree-size index, and turning them into carbon waits for cited allometric equations.":
    "প্ল্যাটফর্মের নিজের প্লট এতে এখনও দেওয়া যায় না: সেগুলোর হিসাব গাছের আকারের সূচক, আর কার্বনে রূপান্তরের জন্য উৎস-দেওয়া অ্যালোমেট্রিক সমীকরণের অপেক্ষা।",
  "Brick Kiln in 3D": "ত্রিমাত্রিক ইটভাটা",
  "Rice Paddy in 3D": "ত্রিমাত্রিক ধানখেত",
  "Factory Boiler in 3D": "ত্রিমাত্রিক কারখানার বয়লার",
  "Emitted (t CO2e a year)": "নির্গত (বছরে t CO2e)",
  "Removed (t CO2e a year)": "শুষে নেওয়া (বছরে t CO2e)",
  "Net (t CO2e a year)": "নিট (বছরে t CO2e)",
  "Mangrove needed to balance the emissions": "নির্গমন সামলাতে যে ম্যানগ্রোভ লাগবে",
  "To take up the {emitted} t CO2e a year that the kiln, paddy and boiler give off, about {point} hectares of mangrove would be needed, between {least} and {most} when every factor is taken at its low or high end.":
    "ইটভাটা, ধানক্ষেত আর বয়লার বছরে যে {emitted} t CO2e ছাড়ে, তা শুষে নিতে প্রায় {point} হেক্টর ম্যানগ্রোভ লাগবে। প্রতিটি গুণক সবচেয়ে কম বা বেশি ধরলে {least} থেকে {most} হেক্টর।",
  "One hectare takes up {per} t CO2e a year, 95% interval {between}.":
    "এক হেক্টর বছরে {per} t CO2e শুষে নেয়, ৯৫% ব্যবধান {between}।",
  "The {entered} hectares you entered cover {share}% of the emissions.":
    "আপনার দেওয়া {entered} হেক্টর নির্গমনের {share}% সামলায়।",
  "This uses the same published growth, root, carbon and soil factors as the mangrove figure above. It is a yearly balance on paper: it is not a credit, and the platform does not check that such land exists or is planted.":
    "ওপরের ম্যানগ্রোভের হিসাবে যে প্রকাশিত বৃদ্ধি, মূল, কার্বন আর মাটির গুণক ব্যবহার হয়েছে, এখানেও সেগুলোই। এটি কাগজে বছরের ভারসাম্য: ক্রেডিট নয়, আর এমন জমি আছে বা লাগানো হয়েছে কিনা প্ল্যাটফর্ম যাচাই করে না।",
  "95% intervals: emitted {emissions}, removed": "৯৫% ব্যবধান: নির্গত {emissions}, শুষে নেওয়া",
  "{removals}, net {net}. A negative net means the mangrove takes up more than the three sources give off.":
    "{removals}, নিট {net}। নিট ঋণাত্মক মানে ম্যানগ্রোভ তিন উৎসের নির্গমনের চেয়ে বেশি শুষে নেয়।",
  "Against the starting inputs the net": "শুরুর ইনপুটের তুলনায় নিট",
  by: "বদলেছে",
  "{change} t CO2e a year at the published values. This change cannot be verified by the platform: it measures mangrove plots, not kilns, fields or boilers.":
    "প্রকাশিত মানে বছরে {change} t CO2e। প্ল্যাটফর্ম এই বদল যাচাই করতে পারে না: সে ম্যানগ্রোভ প্লট মাপে, ভাটা, খেত বা বয়লার নয়।",
  "Diamond: the figure at the published factor values. Box: the 95% interval from sampling every factor. Removal is drawn left of zero.":
    "হীরা: প্রকাশিত গুণকের মানে সংখ্যা। বাক্স: প্রতিটি গুণক থেকে নমুনা নিয়ে পাওয়া ৯৫% ব্যবধান। শুষে নেওয়া অংশ শূন্যের বাঁ দিকে আঁকা।",
  "Method, Factors and Sources": "পদ্ধতি, গুণক ও উৎস",
  "Detection by attack type": "আক্রমণের ধরন অনুযায়ী শনাক্তকরণ",
  "Share of attacks caught, and caught or flagged. A small shape means attacks get through.":
    "ধরা পড়া এবং ধরা বা চিহ্নিত হওয়া আক্রমণের অংশ। ছোট আকৃতি মানে আক্রমণ পার হয়ে যাচ্ছে।",
  "Where each attack ended up": "প্রতিটি আক্রমণ শেষে কোথায় গেল",
  "Every submission follows a band to its outcome.": "প্রতিটি জমা একটি ধারা ধরে তার ফলাফলে পৌঁছায়।",
  "Which layer caught what": "কোন স্তর কী ধরল",
  "Share of each attack's submissions that a layer fired on. A submission can trigger several layers.":
    "প্রতিটি আক্রমণের জমার যে অংশে একটি স্তর সাড়া দিয়েছে। একটি জমা একাধিক স্তরকে সাড়া দেওয়াতে পারে।",
  "Detection against tampering size": "বদলের আকার অনুযায়ী শনাক্তকরণ",
  "The dashed line is the share of genuine records that were flagged anyway.":
    "ড্যাশ-রেখা হল আসল নথির সেই অংশ, যা তবুও চিহ্নিত হয়েছিল।",
  "Detection against coordinate shift": "স্থানাঙ্ক সরানোর বিপরীতে শনাক্তকরণ",
  "Small moves look like normal variation between neighbouring plots.":
    "ছোট সরানো পাশের প্লটগুলোর মধ্যের স্বাভাবিক তফাতের মতো দেখায়।",
  "The server answered {status}.": "সার্ভার উত্তর দিয়েছে {status}।",
  "No connection to the server. Try again.": "সার্ভারের সঙ্গে যোগাযোগ হয়নি। আবার চেষ্টা করুন।",
  "Ask about a plot, a site, the ledger or the method":
    "একটি প্লট, এলাকা, খাতা বা পদ্ধতি সম্পর্কে জিজ্ঞেস করুন",
  "Every figure comes from a read-only lookup of the site's records. When the evidence is missing, it says so.":
    "প্রতিটি সংখ্যা আসে সাইটের রেকর্ড পড়ে। প্রমাণ না থাকলে সে তা বলে দেয়।",
  Searching: "খোঁজা হচ্ছে",
  "Ask in English or Bangla": "ইংরেজি বা বাংলায় জিজ্ঞেস করুন",
  "Start a new conversation": "নতুন কথোপকথন শুরু করুন",
  Send: "পাঠান",
  "Rule engine with cited lookups. A language model is not connected yet. It cannot issue, change or retire a credit.":
    "উৎস-দেওয়া অনুসন্ধানসহ নিয়মভিত্তিক ব্যবস্থা। ভাষা-মডেল এখনও যুক্ত নেই। এটি ক্রেডিট ইস্যু, বদল বা রিটায়ার করতে পারে না।",
  Lookup: "অনুসন্ধান",
  "Stack (height drawn)": "চিমনি (উচ্চতা আঁকা)",
  "Smoke: a picture, not a model": "ধোঁয়া: একটি ছবি, মডেল নয়",
  "Shell boiler (drawn)": "শেল বয়লার (আঁকা)",
  "Steam to the factory": "কারখানায় বাষ্প",
  Factory: "কারখানা",
  "Boiler on {v}, drawn in 3D": "{v} দিয়ে বয়লার, ত্রিমাত্রিক আঁকা",
  Labels: "লেবেল",
  "Close-up": "কাছে দেখুন",
  "Full view": "পুরো দৃশ্য",
  "Reset view": "দৃশ্য আগের অবস্থায়",
  "Drawn three-dimensional view of a factory boiler house burning {v}. Drag to turn it, scroll or pinch to zoom.":
    "{v} পোড়ানো একটি কারখানার বয়লার ঘরের আঁকা ত্রিমাত্রিক দৃশ্য। ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন।",
  "The 3D view could not start in this browser. The figures below do not depend on it.":
    "এই ব্রাউজারে ত্রিমাত্রিক দৃশ্য চালু হয়নি। নিচের সংখ্যাগুলো এর ওপর নির্ভর করে না।",
  "Building the boiler house": "বয়লার ঘর তৈরি হচ্ছে",
  "Drag to turn, scroll or pinch to zoom": "ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন",
  "No source at hand sizes a factory boiler in Bangladesh, so the boiler house, the boiler, the stack, the fuel store, the factory and the countryside are drawn. The fuel store shows the kind of fuel chosen, not how much is kept.":
    "বাংলাদেশে কারখানার বয়লারের আকারের কোনো উৎস হাতে নেই, তাই বয়লার ঘর, বয়লার, চিমনি, জ্বালানির ভাণ্ডার, কারখানা আর আশপাশের গ্রামাঞ্চল আঁকা। জ্বালানির ভাণ্ডার বাছাই করা জ্বালানির ধরন দেখায়, কতটা জমা আছে তা নয়।",
  "The energy entered is about {fuelPerYear} t of {v}": "দেওয়া শক্তি প্রায় {fuelPerYear} টন {v}",
  "a year, at the net calorific value of {value} GJ a tonne in the":
    "বছরে, প্রতি টনে {value} GJ নিট তাপমানে, এই সূত্রে:",
  "2006 IPCC Guidelines": "২০০৬ IPCC নির্দেশিকা",
  "The smoke is a picture, not a model. How much is drawn follows the boiler's simulated emission above; its shade is drawn the same for every fuel, because no source at hand gives one, so it does not show soot or particles. Carbon dioxide itself cannot be seen, and where the smoke goes is not worked out.":
    "ধোঁয়া একটি ছবি, মডেল নয়। কতটা আঁকা হয়েছে তা ওপরের বয়লারের সিমুলেটেড নির্গমন অনুসরণ করে; এর রং প্রতিটি জ্বালানিতে একই আঁকা, কারণ হাতে এমন কোনো উৎস নেই, তাই এটি কালি বা কণা দেখায় না। কার্বন ডাই-অক্সাইড নিজে দেখা যায় না, আর ধোঁয়া কোথায় যায় তা হিসাব করা হয়নি।",
  "Chimney (height drawn)": "চিমনি (উচ্চতা আঁকা)",
  "Chimney, {chimney}": "চিমনি, {chimney}",
  "Coal fed through holes in the top": "ওপরের ফুটো দিয়ে কয়লা দেওয়া হয়",
  "Induced-draught fan": "ইনডিউসড-ড্রাফট ফ্যান",
  "Roof, so it fires in the rains": "ছাদ, তাই বর্ষাতেও পোড়ানো যায়",
  "Kiln cars carry bricks through": "ভাটার গাড়ি ইট বয়ে নিয়ে যায়",
  "Green bricks drying in the sun": "রোদে শুকাচ্ছে কাঁচা ইট",
  "Fired bricks": "পোড়ানো ইট",
  Coal: "কয়লা",
  "{v}, drawn in 3D": "{v}, ত্রিমাত্রিক আঁকা",
  "Drawn three-dimensional view of a {v} in a brickfield. Drag to turn it, scroll or pinch to zoom.":
    "ইটভাটায় একটি {v}-এর আঁকা ত্রিমাত্রিক দৃশ্য। ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন।",
  "Building the kiln": "ভাটা তৈরি হচ্ছে",
  "No source at hand sizes a tunnel kiln in Bangladesh, so every size is drawn. ":
    "বাংলাদেশে টানেল ভাটার আকারের কোনো উৎস হাতে নেই, তাই সব মাপ আঁকা। ",
  "Sizes from": "আকার নেওয়া হয়েছে",
  "{name} {ft} ft ({m} m)": "{name} {ft} ফুট ({m} মি)",
  "{ft} ft ({m} m)": "{ft} ফুট ({m} মি)",
  "{name} drawn": "{name} আঁকা",
  length: "দৈর্ঘ্য",
  width: "প্রস্থ",
  chimney: "চিমনি",
  "section 3.1": "অনুচ্ছেদ 3.1",
  "section 3.2": "অনুচ্ছেদ 3.2",
  "section 3.3": "অনুচ্ছেদ 3.3",
  "section 3.1 and Annex B": "অনুচ্ছেদ 3.1 ও সংযুক্তি B",
  "; chimney, {section}": "; চিমনি, {section}",
  "1,000+ particles per cubic metre for fixed chimney kilns, 500+ for zig-zag, 150-200 for hybrid Hoffman and 100 for tunnel kilns":
    "স্থির চিমনির ভাটায় প্রতি ঘনমিটারে 1,000-এর বেশি কণা, জিগজ্যাগে 500-এর বেশি, হাইব্রিড হফম্যানে 150-200 আর টানেল ভাটায় 100",
  "World Bank (2011)": "বিশ্বব্যাংক (২০১১)",
  "The report sizes the gas-fired Hoffman kiln, 300 to 400 ft long, not the hybrid one, so the hall takes the middle of that range; it says the hybrid kiln needs no tall chimney (section 4.4). ":
    "প্রতিবেদনটি গ্যাসচালিত হফম্যান ভাটার আকার দেয়, ৩০০ থেকে ৪০০ ফুট লম্বা, হাইব্রিডটির নয়, তাই ঘরটি সেই সীমার মাঝামাঝি নেওয়া হয়েছে; এটি বলে হাইব্রিড ভাটায় উঁচু চিমনি লাগে না (অংশ ৪.৪)। ",
  "The roof, the yard and the countryside are drawn.": "ছাদ, উঠান আর আশপাশের গ্রামাঞ্চল আঁকা।",
  "Trench widths, wall heights, the stoking holes, the yard and the countryside are drawn.":
    "নালার প্রস্থ, দেয়ালের উচ্চতা, কয়লা দেওয়ার ফুটো, উঠান আর আশপাশের গ্রামাঞ্চল আঁকা।",
  "The smoke is a picture, not a model. How much is drawn follows the kiln's simulated emission above; how dark it is follows the particle figures in":
    "ধোঁয়া একটি ছবি, মডেল নয়। কতটা আঁকা হয়েছে তা ওপরের ভাটার সিমুলেটেড নির্গমন অনুসরণ করে; কতটা গাঢ় তা অনুসরণ করে কণার সংখ্যা, যা আছে",
  "the Brick Sector Roadmap": "ইট খাতের রোডম্যাপে",
  "({v}). Carbon dioxide itself cannot be seen, and where the smoke goes is not worked out.":
    "({v})। কার্বন ডাই-অক্সাইড নিজে দেখা যায় না, আর ধোঁয়া কোথায় যায় তা হিসাব করা হয়নি।",
  "Field drawn as {MAX_DRAWN_HA} ha": "খেত আঁকা হয়েছে {MAX_DRAWN_HA} হেক্টর হিসেবে",
  "Field, {hectares} ha": "খেত, {hectares} হেক্টর",
  "Dry and cracked": "শুকনো ও ফাটা",
  Drained: "পানি নেমে গেছে",
  "Standing water, {v} cm (drawn)": "জমা পানি, {v} সেমি (আঁকা)",
  "Bubbles: a picture of methane, not a model": "বুদবুদ: মিথেনের একটি ছবি, মডেল নয়",
  "Shallow tube well and pump": "অগভীর নলকূপ ও পাম্প",
  "Field water tube for wetting and drying": "ভেজা-শুকনো করার জন্য খেতের পানির নল",
  "Drawn three-dimensional view of a rice field, {v}, on day {day} of {season}. Drag to turn it, scroll or pinch to zoom.":
    "একটি ধানখেতের আঁকা ত্রিমাত্রিক দৃশ্য, {v}, {season} দিনের মৌসুমের {day} নম্বর দিনে। ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন।",
  "Planting the field": "খেত রোপণ হচ্ছে",
  Pause: "থামান",
  "Play the season": "মৌসুম চালান",
  "Day {day} of {season}": "{season} দিনের মৌসুমে দিন {day}",
  "Water follows the definition of this regime in the":
    "পানির ব্যবস্থা এই ধরনের সংজ্ঞা মেনে চলে, যা আছে",
  ": “{v}” The depths, the dates of drainage, how the plants grow, the neighbouring fields and the countryside are drawn.":
    ": “{v}” গভীরতা, পানি নামানোর তারিখ, গাছ কীভাবে বাড়ে, পাশের খেত আর গ্রামাঞ্চল আঁকা।",
  " Fields over {MAX_DRAWN_HA} ha are drawn as {MAX_DRAWN_HA2} ha.":
    " {MAX_DRAWN_HA} হেক্টরের বেশি খেত আঁকা হয় {MAX_DRAWN_HA2} হেক্টর হিসেবে।",
  "The bubbles are a picture, not a model: methane itself cannot be seen. How many are drawn follows the simulated methane per hectare and day above, against the IPCC baseline of a continuously flooded field with no organic matter added.":
    "বুদবুদগুলো একটি ছবি, মডেল নয়: মিথেন নিজে দেখা যায় না। কতগুলো আঁকা হয়েছে তা ওপরের প্রতি হেক্টরে প্রতিদিনের সিমুলেটেড মিথেন অনুসরণ করে, যার তুলনা হল জৈব পদার্থ ছাড়া সারাক্ষণ ডোবা খেতের IPCC মূল মান।",
  "Zoom in": "বড় করুন",
  "Zoom out": "ছোট করুন",
  "Flat view": "সমতল দৃশ্য",
  "Tilt to 3D": "ত্রিমাত্রিক কোণ",
  "Show all plots": "সব প্লট দেখান",
  "Leave full screen": "পূর্ণ পর্দা ছাড়ুন",
  "Full screen": "পূর্ণ পর্দা",
  "Map of surveyed plots": "জরিপ করা প্লটের মানচিত্র",
  "Search plots and sites": "প্লট ও এলাকা খুঁজুন",
  "Search a plot ID or site": "প্লটের আইডি বা এলাকা খুঁজুন",
  "Clear search": "খোঁজা মুছুন",
  "Show plot list": "প্লটের তালিকা দেখান",
  "Reset to north": "উত্তরমুখী করুন",
  "Switch to street map": "রাস্তার মানচিত্রে যান",
  "Switch to satellite": "স্যাটেলাইট ছবিতে যান",
  Satellite: "স্যাটেলাইট",
  "Surveyed plots": "জরিপ করা প্লট",
  "Hide the list": "তালিকা লুকান",
  Plantation: "রোপিত বন",
  "Reference (Sundarbans)": "তুলনার বন (সুন্দরবন)",
  "Position not recorded": "অবস্থান লেখা নেই",
  ", {trees} trees": ", {trees}টি গাছ",
  "Points are subplot locations from a published survey dataset (Uddin and Lovelock, Figshare, 2023, CC BY 4.0).":
    "বিন্দুগুলো একটি প্রকাশিত জরিপ তথ্যের উপ-প্লটের অবস্থান (Uddin ও Lovelock, Figshare, ২০২৩, CC BY 4.0)।",
  Stand: "বন",
  "Tidal position": "জোয়ারের অবস্থান",
  "Not recorded": "লেখা নেই",
  "{ageYears} years": "{ageYears} বছর",
  Surveyed: "জরিপ হয়েছে",
  "Trees measured": "মাপা গাছ",
  "Structure index": "কাঠামো সূচক",
  "Photo of the area, not this plot.": "এলাকার ছবি, এই প্লটের নয়।",
  "Back to the plot list": "প্লটের তালিকায় ফিরুন",
  "Open 3D twin": "ত্রিমাত্রিক রূপ খুলুন",
  "Open in OpenStreetMap": "OpenStreetMap-এ খুলুন",
  "Location (from the survey)": "অবস্থান (জরিপ থেকে)",
  "No estimate: stand age or tidal position was not recorded for this plot.":
    "হিসাব নেই: এই প্লটের বনের বয়স বা জোয়ারের অবস্থান লেখা হয়নি।",
  "Conservative share": "রক্ষণশীল অংশ",
  "The structure index describes tree size. It is not a carbon amount.":
    "কাঠামো সূচক গাছের আকার বোঝায়। এটি কার্বনের পরিমাণ নয়।",
  "Sign up": "অ্যাকাউন্ট খুলুন",
  "My account": "আমার অ্যাকাউন্ট",
  "Open navigation": "নেভিগেশন খুলুন",
  "Navigation menu": "নেভিগেশন মেনু",
  "({stems} measured in a {radius} m circle, {radius2} m²)":
    "({stems}টি গাছ {radius} মিটারের বৃত্তে মাপা, {radius2} মি²)",
  "Above ground": "মাটির ওপরে",
  Roots: "শিকড়",
  Carbon: "কার্বন",
  "Biomass in Mg ha-1, carbon in Mg C ha-1.": "জীবভর Mg ha-1 এককে, কার্বন Mg C ha-1 এককে।",
  "Biomass and carbon": "জীবভর ও কার্বন",
  "Trees and saplings of plot {plotId}, worked out with the equations the source paper used for these plots.":
    "প্লট {plotId}-এর গাছ ও চারা, মূল গবেষণাপত্র এই প্লটগুলোতে যে সমীকরণ ব্যবহার করেছে তা দিয়ে হিসাব করা।",
  "species, diameter, height": "প্রজাতি, ব্যাস, উচ্চতা",
  "biomass and carbon": "জীবভর ও কার্বন",
  "Biomass carbon, trees and saplings": "জীবভরের কার্বন, গাছ ও চারা",
  "Mg C ha-1": "Mg C ha-1",
  "Across the equations of the paper's Table S1 that fit these data:":
    "এই তথ্যের সঙ্গে খাপ খায় এমন গবেষণাপত্রের Table S1 সমীকরণগুলো জুড়ে:",
  "{v} to {v2} Mg C ha-1. That is how far the choice of equation moves the figure, not a confidence interval. The lower bound in Plot evidence is a different quantity, the structure index, and is the one a credit would use.":
    "{v} থেকে {v2} Mg C ha-1। সমীকরণ বাছাইয়ে সংখ্যা কতটা নড়ে এটি তা-ই, আস্থার ব্যবধান নয়। প্লটের প্রমাণ অংশের নিম্নসীমা ভিন্ন একটি পরিমাণ, কাঠামো সূচক, আর ক্রেডিট সেটিই ব্যবহার করবে।",
  Trees: "গাছ",
  Saplings: "চারা",
  Species: "প্রজাতি",
  Stems: "কাণ্ড",
  Equation: "সমীকরণ",
  "Carbon (kg C)": "কার্বন (kg C)",
  "Method and parameters": "পদ্ধতি ও প্যারামিটার",
  "Above ground,": "মাটির ওপরে,",
  "Sonneratia apetala": "Sonneratia apetala",
  ", fitted for {range}.": ", {range}-এর জন্য ফিট করা।",
  "Above ground, every other species: {name},": "মাটির ওপরে, অন্য সব প্রজাতি: {name},",
  "Roots: {name},": "শিকড়: {name},",
  "D is the stem diameter at breast height in cm, H the height in m, rho the wood density,":
    "D হল বুক-উচ্চতায় কাণ্ডের ব্যাস সেমিতে, H উচ্চতা মিটারে, rho কাঠের ঘনত্ব,",
  "{WOOD_DENSITY} g cm-3, the site average the paper used for every species. Biomass is in kg per stem.":
    "{WOOD_DENSITY} g cm-3, গবেষণাপত্র সব প্রজাতির জন্য যে এলাকার গড় ধরেছে। জীবভর প্রতি কাণ্ডে কেজিতে।",
  "Carbon is {stem} of above-ground and {root} of root biomass. Trees (diameter 10 cm and up) were measured in a {tree} m circle and saplings in a {sapling} m circle, so each is scaled to a hectare from its own circle.":
    "কার্বন ধরা হয়েছে মাটির ওপরের জীবভরের {stem} আর শিকড়ের জীবভরের {root}। গাছ (ব্যাস ১০ সেমি ও তার বেশি) মাপা হয়েছে {tree} মিটারের বৃত্তে আর চারা {sapling} মিটারের বৃত্তে, তাই প্রতিটি নিজ নিজ বৃত্ত থেকে হেক্টরে রূপান্তর করা।",
  "Check: with these equations the published files give plantation tree carbon of 35.9, 42.2 and 71.9 Mg C ha-1 for the East, Central and West coasts, against 33.4, 41.9 and 68.8 in the paper's Table 1, and sapling carbon of 15.7, 10.6 and 9.1 against 17.9, 10.9 and 8.":
    "যাচাই: এই সমীকরণে প্রকাশিত ফাইল থেকে রোপিত বনের গাছের কার্বন আসে পূর্ব, মধ্য ও পশ্চিম উপকূলে ৩৫.৯, ৪২.২ ও ৭১.৯ Mg C ha-1, গবেষণাপত্রের Table 1-এর ৩৩.৪, ৪১.৯ ও ৬৮.৮-এর বিপরীতে, আর চারার কার্বন ১৫.৭, ১০.৬ ও ৯.১, বিপরীতে ১৭.৯, ১০.৯ ও ৮।",
  "Second source: the same three equations, with the same units (D in cm, rho in g cm-3, biomass in kg), are used by the Bangladesh Forest Inventory (Forest Department and FAO): Estimation Procedures v4, Table 7, and its 2019 analysis R script. The Mahmood et al. (2019) abstract gives the same S. apetala equation, and Kauffman and Donato (2012), the protocol the paper followed, prints the Chave and Komiyama equations with the same coefficients and units (pages 22 and 26), the 0.39 root carbon default (page 26) and the 0.752 site average wood density (Table 5). The full texts of the three papers have not been read.":
    "দ্বিতীয় উৎস: একই তিনটি সমীকরণ, একই এককে (D সেমিতে, rho g cm-3-এ, জীবভর কেজিতে), বাংলাদেশ বন জরিপে (বন অধিদপ্তর ও FAO) ব্যবহৃত হয়: Estimation Procedures v4, Table 7, এবং এর ২০১৯ সালের বিশ্লেষণের R স্ক্রিপ্টে। Mahmood et al. (২০১৯)-এর সারাংশে একই S. apetala সমীকরণ আছে, আর Kauffman ও Donato (২০১২), যে নির্দেশিকা গবেষণাপত্র অনুসরণ করেছে, Chave ও Komiyama সমীকরণ একই সহগ ও এককে ছেপেছে (পৃষ্ঠা ২২ ও ২৬), শিকড়ের কার্বনের ০.৩৯ ডিফল্ট (পৃষ্ঠা ২৬) আর কাঠের ঘনত্বের ০.৭৫২ এলাকার গড় (Table 5)। তিনটি গবেষণাপত্রের পুরো লেখা পড়া হয়নি।",
  "Limits of this estimate": "এই হিসাবের সীমাবদ্ধতা",
  "The paper gives no prediction interval for the equations, so none is shown. The range above only compares the equations of Table S1 that fit the data; the Sundarbans equation is left out because it needs each species' own wood density.":
    "গবেষণাপত্র সমীকরণগুলোর কোনো পূর্বাভাস ব্যবধান দেয়নি, তাই কিছু দেখানো হয়নি। ওপরের সীমা শুধু তথ্যের সঙ্গে খাপ খাওয়া Table S1-এর সমীকরণগুলোর তুলনা; সুন্দরবনের সমীকরণ বাদ দেওয়া হয়েছে, কারণ তাতে প্রতিটি প্রজাতির নিজের কাঠের ঘনত্ব লাগে।",
  "One wood density for every species, as in the paper.":
    "গবেষণাপত্রের মতোই সব প্রজাতির জন্য একটি কাঠের ঘনত্ব।",
  "The Bangladesh Forest Inventory makes two other choices: each species' own wood density, and 0.50 carbon in roots instead of 0.39. Its figures are therefore not directly comparable with these.":
    "বাংলাদেশ বন জরিপ আরও দুটি ভিন্ন সিদ্ধান্ত নিয়েছে: প্রতিটি প্রজাতির নিজের কাঠের ঘনত্ব, আর শিকড়ে ০.৩৯-এর বদলে ০.৫০ কার্বন। তাই এর সংখ্যা এগুলোর সঙ্গে সরাসরি তুলনীয় নয়।",
  "No saplings are recorded under this plot's id in the published files, so its sapling carbon is shown as 0.":
    "প্রকাশিত ফাইলে এই প্লটের আইডিতে কোনো চারা লেখা নেই, তাই এর চারার কার্বন ০ দেখানো হয়েছে।",
  "Dead wood, litter and soil are not included; the soil layers are shown below. No biomass figure enters a credit.":
    "মরা কাঠ, পাতার স্তর আর মাটি ধরা হয়নি; মাটির স্তর নিচে দেখানো আছে। কোনো জীবভরের সংখ্যা ক্রেডিটে ঢোকে না।",
  "Measurements:": "মাপ:",
  ", {attribution} Equations and parameters:": ", {attribution} সমীকরণ ও প্যারামিটার:",
  "Cross-section": "প্রস্থচ্ছেদ",
  "A slice through plot {plotId}: the measured stems above ground, the soil layers of its core below, and roots drawn between.":
    "প্লট {plotId}-এর একটি ফালি: মাটির ওপরের মাপা কাণ্ড, নিচে তার নমুনার মাটির স্তর, আর মাঝে আঁকা শিকড়।",
  "stem height and diameter, bulk density": "কাণ্ডের উচ্চতা ও ব্যাস, ঘনত্ব",
  carbon: "কার্বন",
  "positions, crowns, roots": "অবস্থান, ডালপালা, শিকড়",
  "Above ground: stems, branches, leaves": "মাটির ওপরে: কাণ্ড, ডাল, পাতা",
  "Below ground: roots": "মাটির নিচে: শিকড়",
  "Soil organic carbon to 1 m": "১ মিটার পর্যন্ত মাটির জৈব কার্বন",
  "No soil core": "মাটির নমুনা নেই",
  "{soilKept} Mg C ha-1 over {soilKeptDepth} cm only":
    "শুধু {soilKeptDepth} সেমি জুড়ে {soilKept} Mg C ha-1",
  "No estimate": "হিসাব নেই",
  "The three pools are shown side by side and not added up: they come from different methods, and the soil figure is from one core near the subplot centre. Biomass carbon is worked out as under Biomass and carbon, soil carbon as under Soil layers.":
    "তিনটি ভাণ্ডার পাশাপাশি দেখানো হয়েছে, যোগ করা হয়নি: সেগুলো ভিন্ন পদ্ধতি থেকে আসে, আর মাটির সংখ্যা উপ-প্লটের কেন্দ্রের কাছের একটি নমুনা থেকে। জীবভরের কার্বন হিসাব করা হয়েছে জীবভর ও কার্বন অংশের মতো, মাটির কার্বন মাটির স্তর অংশের মতো।",
  "The cross-section needs WebGL, which this browser did not start. The figures above and the panels below hold the same data.":
    "প্রস্থচ্ছেদের জন্য WebGL লাগে, যা এই ব্রাউজারে চালু হয়নি। ওপরের সংখ্যা আর নিচের অংশগুলোতে একই তথ্য আছে।",
  "Soil layers in the section": "প্রস্থচ্ছেদে মাটির স্তর",
  "Above ground to scale in metres. Below ground drawn {BELOW_GROUND_E} times deeper than it is, so the 1 m of soil can be read; each layer is shaded by its bulk density on the scale of the soil column. Drag to turn, scroll or pinch to zoom.":
    "মাটির ওপরের অংশ মিটারে মাপ অনুযায়ী। মাটির নিচের অংশ আসলের চেয়ে {BELOW_GROUND_E} গুণ গভীর করে আঁকা, যাতে ১ মিটার মাটি পড়া যায়; প্রতিটি স্তর তার ঘনত্ব অনুযায়ী মাটির স্তম্ভের মাপে ছায়া দেওয়া। ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন।",
  "What is measured and what is drawn": "কী মাপা আর কী আঁকা",
  "Measured: each stem's height and diameter at breast height, and the bulk density of each soil layer kept from the core. Stems thinner than 6 cm are drawn 6 cm wide.":
    "মাপা: প্রতিটি কাণ্ডের বুক-উচ্চতার ব্যাস ও উচ্চতা, আর নমুনা থেকে রাখা প্রতিটি মাটির স্তরের ঘনত্ব। ৬ সেমির চেয়ে সরু কাণ্ড ৬ সেমি চওড়া করে আঁকা।",
  "Drawn: where the stems stand (the survey has no positions; trees are spread across the 10 m circle they were measured in and saplings across the 3 m circle), the crowns, and every root. Root shape, spread and depth are not measured; keora and baen are drawn with breathing roots, as those trees have.":
    "আঁকা: কাণ্ডগুলো কোথায় দাঁড়িয়ে আছে (জরিপে কোনো অবস্থান নেই; গাছ ছড়ানো হয়েছে যে ১০ মিটারের বৃত্তে মাপা হয়েছিল তার ভেতরে আর চারা ৩ মিটারের বৃত্তে), পাতার ছাউনি, আর প্রতিটি শিকড়। শিকড়ের আকার, ছড়ানো ও গভীরতা মাপা হয়নি; কেওড়া ও বাইন শ্বাসমূলসহ আঁকা, যেমন ওই গাছগুলোর থাকে।",
  "Estimated: the root carbon in the figure above comes from the stems' diameters with Komiyama et al. (2008), not from the drawn roots.":
    "হিসাব: ওপরের সংখ্যায় শিকড়ের কার্বন আসে Komiyama et al. (২০০৮) দিয়ে কাণ্ডের ব্যাস থেকে, আঁকা শিকড় থেকে নয়।",
  "Layers without a kept sample are pale and say so. No water level is recorded for the plots, so none is drawn.":
    "যে স্তরের নমুনা রাখা হয়নি তা ফ্যাকাশে আর সেটি লেখা আছে। প্লটগুলোর পানির উচ্চতা লেখা নেই, তাই আঁকা হয়নি।",
  "Sundarbans reference": "সুন্দরবনের তুলনার বন",
  "Against the national forest inventory": "জাতীয় বন জরিপের সঙ্গে",
  "every row": "প্রতিটি সারি",
  "Above-ground biomass of trees and saplings, Mg ha-1 (the same as t ha-1).":
    "গাছ ও চারার মাটির ওপরের জীবভর, Mg ha-1 (t ha-1-এর সমান)।",
  "This plot, {plotId}": "এই প্লট, {plotId}",
  "Mean of all {subplots} {stands} subplots in this data set":
    "এই তথ্যের সব {subplots}টি {stands} উপ-প্লটের গড়",
  "The plantation mean lies within 10% of the inventory's figure for mangrove plantations.":
    "রোপিত বনের গড় ম্যানগ্রোভ রোপিত বনের জন্য জরিপের সংখ্যার ১০%-এর মধ্যে আছে।",
  "The reference mean is lower than the inventory's Sundarbans zone figure and close to its Sundarban West division.":
    "তুলনার বনের গড় জরিপের সুন্দরবন অঞ্চলের সংখ্যার চেয়ে কম, আর এর সুন্দরবন পশ্চিম বিভাগের কাছাকাছি।",
  "The inventory measured other plots in 2016 to 2019, counted stems from 2 cm diameter, and used each species' own wood density, so this checks scale, not individual plots. A plot-by-plot check needs the inventory's plot data, which are not yet in hand. Source:":
    "জরিপ ২০১৬ থেকে ২০১৯ সালে অন্য প্লট মেপেছে, ২ সেমি ব্যাস থেকে কাণ্ড গুনেছে, আর প্রতিটি প্রজাতির নিজের কাঠের ঘনত্ব ব্যবহার করেছে, তাই এটি মাপ যাচাই করে, আলাদা প্লট নয়। প্লট ধরে যাচাইয়ের জন্য জরিপের প্লটের তথ্য লাগে, যা এখনও হাতে নেই। উৎস:",
  "Checked against trees that were cut and weighed": "কেটে ওজন করা গাছের সঙ্গে যাচাই",
  "The twin's equations on {trees} weighed trees, against their weight":
    "{trees}টি ওজন করা গাছে ডিজিটাল রূপের সমীকরণ, আসল ওজনের তুলনায়",
  "The twin's equation for Sonneratia apetala on {trees} weighed trees":
    "{trees}টি ওজন করা গাছে কেওড়ার (Sonneratia apetala) জন্য ডিজিটাল রূপের সমীকরণ",
  "Species equations on {trees} weighed trees kept aside to test them":
    "যাচাইয়ের জন্য আলাদা রাখা {trees}টি ওজন করা গাছে প্রজাতির সমীকরণ",
  "Mean of the {stands} subplots with species equations, Mg ha-1":
    "প্রজাতির সমীকরণ দিয়ে {stands} উপ-প্লটের গড়, Mg ha-1",
  "Mean of {plots} Sundarbans inventory plots with species equations, Mg ha-1":
    "প্রজাতির সমীকরণ দিয়ে সুন্দরবনের {plots}টি জরিপ প্লটের গড়, Mg ha-1",
  "Most plantation biomass is Sonneratia apetala, where the twin's equation came close to the weighed trees, and the species equations give nearly the same mean, so the plantation figure does not hang on the choice of equation.":
    "রোপিত বনের বেশিরভাগ জীবভর কেওড়ার, যেখানে ডিজিটাল রূপের সমীকরণ ওজন করা গাছের কাছাকাছি এসেছে, আর প্রজাতির সমীকরণেও গড় প্রায় একই আসে, তাই রোপিত বনের সংখ্যা সমীকরণ বাছাইয়ের ওপর নির্ভর করে না।",
  "With species equations the reference mean falls further, so the gap to the inventory does not come from the twin's equations, which run high for most species other than Sonneratia apetala. The reference plots hold much Sonneratia apetala, which points to younger stands nearer the shore than the inventory's plots; that is a likely reason, not a tested one.":
    "প্রজাতির সমীকরণে তুলনার বনের গড় আরও কমে, তাই জরিপের সঙ্গে ফারাক ডিজিটাল রূপের সমীকরণ থেকে আসেনি; কেওড়া ছাড়া বেশিরভাগ প্রজাতিতে ওই সমীকরণ বরং বেশি দেয়। তুলনার প্লটগুলোতে কেওড়া অনেক, যা জরিপের প্লটের চেয়ে তীরের কাছের কমবয়সী বনের ইঙ্গিত দেয়; এটি সম্ভাব্য কারণ, যাচাই করা নয়।",
  "Weighed trees and species equations:": "ওজন করা গাছ ও প্রজাতির সমীকরণ:",
  "Stand age must be a whole number from {v} to {v2} years":
    "বনের বয়স {v} থেকে {v2} বছরের মধ্যে একটি পূর্ণ সংখ্যা হতে হবে",
  "The stand": "বন",
  "Stand age (years)": "বনের বয়স (বছর)",
  "{position}: shown on the maps of {site} near surveyed plot {id}, {v}, with the ground at the level of a {v2} plot.":
    "{position}: {site}-এর মানচিত্রে জরিপ করা প্লট {id}-এর কাছে, {v}, মাটি {v2} প্লটের উচ্চতায় দেখানো।",
  "The plants": "গাছপালা",
  "{treeCount} trees,": "{treeCount}টি গাছ,",
  saplings: "চারা",
  "Add a tree": "একটি গাছ যোগ করুন",
  "Add a sapling": "একটি চারা যোগ করুন",
  "Start from surveyed plot {id}": "জরিপ করা প্লট {id} থেকে শুরু করুন",
  "Clear all plants": "সব গাছপালা মুছুন",
  "Add trees one by one, or start from a surveyed plot at this site and change it.":
    "একটি একটি করে গাছ যোগ করুন, অথবা এই এলাকার একটি জরিপ করা প্লট থেকে শুরু করে বদলান।",
  Tag: "ট্যাগ",
  "Diameter (cm)": "ব্যাস (সেমি)",
  "Height (m)": "উচ্চতা (মি)",
  Remove: "সরান",
  "Species of {tag}": "{tag}-এর প্রজাতি",
  "Diameter of {tag} in cm": "{tag}-এর ব্যাস সেমিতে",
  "Height of {tag} in m": "{tag}-এর উচ্চতা মিটারে",
  "Remove {tag}": "{tag} সরান",
  "Diameter is measured across the stem at {BREAST_HEIGHT} m above the ground. Up to":
    "ব্যাস মাপা হয় মাটি থেকে {BREAST_HEIGHT} মিটার উচ্চতায় কাণ্ডের ওপর দিয়ে। সর্বোচ্চ",
  "{plants} plants. Your plot is saved in this browser only.":
    "{plants}টি গাছপালা। আপনার প্লট শুধু এই ব্রাউজারে সংরক্ষিত।",
  "Structure index of your trees": "আপনার গাছের কাঠামো সূচক",
  "No surveyed stand at this site has an estimate, so there is no indicative figure.":
    "এই এলাকার কোনো জরিপ করা বনের হিসাব নেই, তাই ইঙ্গিতমূলক সংখ্যা নেই।",
  "Enter a stand age to get an indicative figure.": "ইঙ্গিতমূলক সংখ্যা পেতে বনের বয়স দিন।",
  "Indicative lower bound": "ইঙ্গিতমূলক নিম্নসীমা",
  "Indicative share": "ইঙ্গিতমূলক অংশ",
  "Indicative estimate {point}, read off {stands}":
    "ইঙ্গিতমূলক হিসাব {point}, নেওয়া হয়েছে {stands} থেকে",
  "surveyed stands at {site}": "{site}-এর জরিপ করা বন",
  " (any tidal position)": " (যেকোনো জোয়ারের অবস্থান)",
  ", between ages {v} and {v2}.": ", {v} থেকে {v2} বছর বয়সের মধ্যে।",
  "Your stand age is outside the surveyed ages here, so the nearest one is used rather than guessing beyond the data.":
    "আপনার বনের বয়স এখানকার জরিপ করা বয়সের বাইরে, তাই তথ্যের বাইরে আন্দাজ না করে সবচেয়ে কাছেরটি নেওয়া হয়েছে।",
  "No surveyed stand at this site has this tidal position.":
    "এই এলাকার কোনো জরিপ করা বনে এই জোয়ারের অবস্থান নেই।",
  "Your trees add up to": "আপনার গাছের যোগফল",
  "of the indicative estimate": "ইঙ্গিতমূলক হিসাবের",
  ", at or above the indicative lower bound.": ", ইঙ্গিতমূলক নিম্নসীমার সমান বা ওপরে।",
  ", below the indicative lower bound.": ", ইঙ্গিতমূলক নিম্নসীমার নিচে।",
  "All figures are in structure index units, not tonnes of carbon or CO2. Turning tree sizes into tonnes needs wood density and an agreed equation for each species, which this version does not apply. Nothing made here is creditable.":
    "সব সংখ্যা কাঠামো সূচকের এককে, কার্বন বা CO2-এর টনে নয়। গাছের আকারকে টনে রূপান্তর করতে কাঠের ঘনত্ব আর প্রতিটি প্রজাতির জন্য একটি সর্বসম্মত সমীকরণ লাগে, যা এই সংস্করণ ব্যবহার করে না। এখানে বানানো কিছুই ক্রেডিটযোগ্য নয়।",
  "Build the 3D twin": "ত্রিমাত্রিক রূপ বানান",
  "Rebuild the 3D twin": "ত্রিমাত্রিক রূপ আবার বানান",
  "You changed the plot. Rebuild to see the changes in 3D.":
    "আপনি প্লট বদলেছেন। বদল ত্রিমাত্রিকে দেখতে আবার বানান।",
  "Add at least one tree to build the twin.": "রূপ বানাতে অন্তত একটি গাছ যোগ করুন।",
  "Fix the marked entries to build the twin.": "রূপ বানাতে চিহ্নিত এন্ট্রিগুলো ঠিক করুন।",
  "Your plot in 3D": "ত্রিমাত্রিকে আপনার প্লট",
  "The 3D core needs WebGL, which this browser did not start. The drawn column shows the same layers.":
    "ত্রিমাত্রিক নমুনার জন্য WebGL লাগে, যা এই ব্রাউজারে চালু হয়নি। আঁকা স্তম্ভে একই স্তরগুলো দেখা যায়।",
  "The core in its open-faced gouge auger, as the paper describes taking it. Depth to scale; width widened so the layers show. Drag to turn, scroll or pinch to zoom.":
    "খোলা-মুখের গজ অগারে নমুনা, যেভাবে গবেষণাপত্র নেওয়ার কথা বলেছে। গভীরতা মাপ অনুযায়ী; প্রস্থ চওড়া করা হয়েছে যাতে স্তরগুলো দেখা যায়। ঘোরাতে টানুন, বড়-ছোট করতে স্ক্রল বা পিঞ্চ করুন।",
  "Soil layers": "মাটির স্তর",
  "No soil core of plot {plotId} is in the published files, so nothing is shown here.":
    "প্রকাশিত ফাইলে প্লট {plotId}-এর কোনো মাটির নমুনা নেই, তাই এখানে কিছু দেখানো হয়নি।",
  "{top} to {bottom} cm not kept": "{top} থেকে {bottom} সেমি রাখা হয়নি",
  "{top} to {bottom} cm bulk density {v}": "{top} থেকে {bottom} সেমি, ঘনত্ব {v}",
  "The soil cores of plot {plotId}, {sampled} of 5 layers kept, to 1 m deep.":
    "প্লট {plotId}-এর মাটির নমুনা, ৫টি স্তরের মধ্যে {sampled}টি রাখা, ১ মিটার গভীর পর্যন্ত।",
  "bulk density, weights, published loss on ignition":
    "বাল্ক ঘনত্ব, ওজন, প্রকাশিত পোড়ানোয় ওজন হ্রাস (LOI)",
  "soil organic carbon": "মাটির জৈব কার্বন",
  "the column, to depth scale": "স্তম্ভ, গভীরতার মাপ অনুযায়ী",
  "Soil organic carbon in {estimated} of 5 layers ({keptDepth} cm)":
    "৫টি স্তরের {estimated}টিতে মাটির জৈব কার্বন ({keptDepth} সেমি)",
  "Soil organic carbon, top 1 m": "মাটির জৈব কার্বন, ওপরের ১ মিটার",
  "No 1 m figure for this plot:": "এই প্লটের জন্য ১ মিটারের সংখ্যা নেই:",
  ", and filling it in would be a guess.": ", আর তা ভরাট করা আন্দাজের সমান হত।",
  "Soil column of plot {plotId}: {summary}.": "প্লট {plotId}-এর মাটির স্তম্ভ: {summary}।",
  "not kept": "রাখা হয়নি",
  cm: "সেমি",
  "{v} g cm-3": "{v} g cm-3",
  "Shade: bulk density, on one scale for every plot. Hatched: the part of the layer the core was cut from.":
    "ছায়া: ঘনত্ব, সব প্লটের জন্য একই স্কেলে। আঁকা দাগ: স্তরের যে অংশ থেকে নমুনা কাটা হয়েছে।",
  "Soil core of plot {plotId} in 3D: {summary}.":
    "প্লট {plotId}-এর মাটির নমুনা ত্রিমাত্রিকে: {summary}।",
  "Layer (cm)": "স্তর (সেমি)",
  "Cored (cm)": "নমুনা নেওয়া (সেমি)",
  "Bulk density (g cm-3)": "ঘনত্ব (g cm-3)",
  "Loss on ignition, published (%)": "পোড়ানোয় ওজন হ্রাস (LOI), প্রকাশিত (%)",
  "From the weights (%)": "ওজন থেকে (%)",
  "Organic carbon (%)": "জৈব কার্বন (%)",
  "Carbon (Mg C ha-1)": "কার্বন (Mg C ha-1)",
  "No sample kept": "নমুনা রাখা হয়নি",
  differs: "ভিন্ন",
  "more than the organic matter": "জৈব পদার্থের চেয়ে বেশি",
  "counted as 0": "০ ধরা হয়েছে",
  "beyond fit": "সীমার বাইরে",
  "no estimate": "হিসাব নেই",
  "Organic carbon comes from the published loss on ignition through {equation} of the source paper as printed, %OC = 0.1109 LOI² - 0.4383 LOI + 0.3453, which the authors fitted to 100 samples from these plots run on an elemental analyser (R² 0.72). Each layer's carbon is bulk density times the layer's depth times organic carbon, summed to 1 m as in the paper. Roots and below-ground biomass are not shown. \"From the weights\" is the weight lost on ignition as a share of the dry weight, worked out here from the two published weights.":
    'জৈব কার্বন আসে প্রকাশিত পোড়ানোয় ওজন হ্রাস থেকে, মূল গবেষণাপত্রের ছাপা {equation} দিয়ে, %OC = 0.1109 LOI² - 0.4383 LOI + 0.3453, যা লেখকেরা এই প্লটগুলোর ১০০টি নমুনায় মৌলিক বিশ্লেষক যন্ত্রে চালিয়ে ফিট করেছেন (R² 0.72)। প্রতিটি স্তরের কার্বন হল ঘনত্ব গুণ স্তরের গভীরতা গুণ জৈব কার্বন, গবেষণাপত্রের মতো ১ মিটার পর্যন্ত যোগ করা। শিকড় আর মাটির নিচের জীবভর দেখানো হয়নি। "ওজন থেকে" হল পোড়ানোয় হারানো ওজন শুকনো ওজনের অংশ হিসেবে, প্রকাশিত দুটি ওজন থেকে এখানে হিসাব করা।',
  "The equation was fitted on loss on ignition from {v}% to":
    "সমীকরণটি ফিট করা হয়েছে পোড়ানোয় ওজন হ্রাস {v}% থেকে",
  "Below about 2.87% the printed equation gives less than zero, so those layers are counted as zero, although the lab measured about 0.5 to 1% carbon at that level.":
    "প্রায় ২.৮৭%-এর নিচে ছাপা সমীকরণ শূন্যের কম দেয়, তাই সেই স্তরগুলো শূন্য ধরা হয়েছে, যদিও ল্যাব ওই স্তরে প্রায় ০.৫ থেকে ১% কার্বন মেপেছে।",
  "Where the equation gives more carbon than the organic matter itself, which cannot be, the layer gets no estimate.":
    "যেখানে সমীকরণ জৈব পদার্থের চেয়ে বেশি কার্বন দেয়, যা হতে পারে না, সেই স্তরের কোনো হিসাব দেওয়া হয় না।",
  "The curve drawn in the paper's Figure S2 has a constant of":
    "গবেষণাপত্রের Figure S2-এ আঁকা রেখায় ধ্রুবক আছে",
  "{supplementCons} instead of 0.3453, which would add about 0.74 percentage points of carbon to every layer. The printed form is used because it reproduces the paper's own soil stocks.":
    "{supplementCons}, ০.৩৪৫৩-এর বদলে, যা প্রতিটি স্তরে প্রায় ০.৭৪ শতাংশ-বিন্দু কার্বন যোগ করত। ছাপা রূপটি ব্যবহার করা হয়েছে, কারণ এটি গবেষণাপত্রের নিজের মাটির ভাণ্ডার পুনরুৎপাদন করে।",
  "In this plot the published loss on ignition differs from the figure the weights give. That is so for most plantation samples, while in the Sundarbans reference file the two always agree. Carbon uses the published figure: through the equation it gives the paper's soil carbon for the East coast and the Sundarbans, while the weights give plantation stocks under a fifth of the paper's. Why the weights differ is not explained in the paper.":
    "এই প্লটে প্রকাশিত পোড়ানোয় ওজন হ্রাস ওজন থেকে পাওয়া সংখ্যার চেয়ে ভিন্ন। রোপিত বনের বেশিরভাগ নমুনার ক্ষেত্রে তাই, অথচ সুন্দরবনের তুলনার ফাইলে দুটি সবসময় মেলে। কার্বন প্রকাশিত সংখ্যা ব্যবহার করে: সমীকরণ দিয়ে এটি পূর্ব উপকূল ও সুন্দরবনের জন্য গবেষণাপত্রের মাটির কার্বন দেয়, আর ওজন থেকে হিসাব করলে রোপিত বনের ভাণ্ডার গবেষণাপত্রের পাঁচ ভাগের এক ভাগের কম আসে। ওজন কেন আলাদা তা গবেষণাপত্রে ব্যাখ্যা করা নেই।",
  "Rows carrying this plot's ids left out at import ({length})":
    "এই প্লটের আইডিসহ যে সারিগুলো আমদানির সময় বাদ গেছে ({length})",
  ", {attribution} Soil files. Method and equation:": ", {attribution} মাটির ফাইল। পদ্ধতি ও সমীকরণ:",
  "Diameter at breast height (cm)": "বুক-উচ্চতায় ব্যাস (সেমি)",
  "Stems per hectare": "প্রতি হেক্টরে কাণ্ড",
  "trees and saplings": "গাছ ও চারা",
  "Basal area": "বেসাল এরিয়া",
  "Mean tree diameter": "গাছের গড় ব্যাস",
  "Mean tree height": "গাছের গড় উচ্চতা",
  "Stand structure": "বনের কাঠামো",
  "counts, means and basal area of the measured stems": "মাপা কাণ্ডের গণনা, গড় ও বেসাল এরিয়া",
  Class: "শ্রেণি",
  Measured: "মাপা",
  Estimated: "হিসাব করা",
  Simulated: "সিমুলেটেড",
  Drawn: "আঁকা",
  Entered: "লিখে দেওয়া",
  Indicative: "ইঙ্গিতমূলক",
  "lower bound": "নিম্নসীমা",
  Aerial: "আকাশ থেকে",
  "Drone height, whole plot": "ড্রোনের উচ্চতা, পুরো প্লট",
  Ground: "মাটি থেকে",
  "Eye height at the rope": "দড়ির কাছে চোখের উচ্চতা",
  Top: "ওপর থেকে",
  "Straight down, north up": "সোজা নিচে, উত্তর ওপরে",
  Walk: "হাঁটা",
  "WASD or arrows, drag to look": "WASD বা তীর চাবি, টেনে চারপাশ দেখুন",
  Fly: "ওড়া",
  "Anywhere; E up, Q down": "যেকোনো দিকে; E ওপরে, Q নিচে",
  "Click a tree to read its record. Drag to turn, right-drag or two fingers to move about, scroll or pinch to zoom.":
    "গাছে ক্লিক করে তার রেকর্ড পড়ুন। টেনে ঘোরান, ডান-টান বা দুই আঙুলে সরান, স্ক্রল বা চিমটি দিয়ে বড়-ছোট করুন।",
  "Click a tree to read its record. Drag to move over the forest, right-drag to turn, scroll or pinch to zoom.":
    "গাছে ক্লিক করে তার রেকর্ড পড়ুন। টেনে বনের ওপর সরান, ডান-টান দিয়ে ঘোরান, স্ক্রল বা চিমটি দিয়ে বড়-ছোট করুন।",
  "Click a tree to read its record. WASD, the arrows or the pad to walk, drag to look round.":
    "গাছে ক্লিক করে তার রেকর্ড পড়ুন। WASD, তীর চাবি বা প্যাড দিয়ে হাঁটুন, টেনে চারপাশ দেখুন।",
  "Click a tree to read its record. WASD, the arrows or the pad to fly, E up, Q down, drag to look round.":
    "গাছে ক্লিক করে তার রেকর্ড পড়ুন। WASD, তীর চাবি বা প্যাড দিয়ে উড়ুন, E ওপরে, Q নিচে, টেনে চারপাশ দেখুন।",
  "Move forward": "সামনে যান",
  "Move left": "বাঁয়ে যান",
  "Move back": "পেছনে যান",
  "Move right": "ডানে যান",
  "Plot boundary": "প্লটের সীমানা",
  "Tree labels": "গাছের নাম",
  "Biomass carbon colour": "জীবভরের কার্বন অনুযায়ী রং",
  "Trees from other plots": "অন্য প্লটের গাছ",
  "Drawn surroundings": "আঁকা চারপাশ",
  "Ground block": "মাটির খণ্ড",
  "Per ha": "প্রতি হেক্টরে",
  "Mean diameter (cm)": "গড় ব্যাস (সেমি)",
  "Mean height (m)": "গড় উচ্চতা (মি)",
  "Tallest (m)": "সবচেয়ে উঁচু (মি)",
  "Basal area (m² ha-1)": "বেসাল এরিয়া (m² ha-1)",
  "Per hectare from each class's own circle: trees from the 10 m circle, saplings from the 3 m circle. Basal area is the area of each stem's cross-section at breast height, pi D²/4, added up. The charts count the stems measured, so the two classes are not on a per-hectare footing there.":
    "প্রতি হেক্টরে হিসাব প্রতিটি শ্রেণির নিজের বৃত্ত থেকে: গাছ ১০ মিটারের বৃত্ত থেকে, চারা ৩ মিটারের বৃত্ত থেকে। বেসাল এরিয়া হল বুক-উচ্চতায় প্রতিটি কাণ্ডের প্রস্থচ্ছেদের ক্ষেত্রফল, pi D²/4, যোগ করা। চার্টগুলো মাপা কাণ্ড গোনে, তাই সেখানে দুই শ্রেণি প্রতি হেক্টরের ভিত্তিতে নেই।",
  "Stems by height": "উচ্চতা অনুযায়ী কাণ্ড",
  "Stems measured in plot {plotId}, in 1 m bins; bar height is the number of stems.":
    "প্লট {plotId}-এ মাপা কাণ্ড, ১ মিটারের ভাগে; বারের উচ্চতা কাণ্ডের সংখ্যা।",
  "No stems are recorded for this plot.": "এই প্লটের কোনো কাণ্ড লেখা নেই।",
  "Stems by diameter": "ব্যাস অনুযায়ী কাণ্ড",
  "Stems measured in plot {plotId}, in 2 cm bins; bar height is the number of stems. Saplings are under 10 cm.":
    "প্লট {plotId}-এ মাপা কাণ্ড, ২ সেমির ভাগে; বারের উচ্চতা কাণ্ডের সংখ্যা। চারা ১০ সেমির কম।",
  "Colour the 3D stand by biomass carbon": "ত্রিমাত্রিক বনকে জীবভরের কার্বন দিয়ে রং করুন",
  "{tag}: {height} m tall, {dbh} cm across at breast height":
    "{tag}: {height} মি উঁচু, বুক-উচ্চতায় {dbh} সেমি চওড়া",
  "Height {height} m": "উচ্চতা {height} মি",
  "Diameter {dbh} cm": "ব্যাস {dbh} সেমি",
  "Height to scale; the stem is widened so its diameter shows.":
    "উচ্চতা মাপ অনুযায়ী; কাণ্ড চওড়া করা হয়েছে যাতে ব্যাস দেখা যায়।",
  "{name}, after the survey": "{name}, জরিপের পরের অনুমান",
  "Before the survey: read back from the regional curve.":
    "জরিপের আগের বছরগুলো: আঞ্চলিক রেখা থেকে পেছনের দিকে পড়ে নেওয়া।",
  "After the survey: projected on the regional curve.":
    "জরিপের পরের বছরগুলো: আঞ্চলিক রেখা ধরে অনুমান করা।",
  "Survey year: the only measured point.": "জরিপের বছর: একমাত্র মাপা বিন্দু।",
  "90% of plots": "৯০% প্লট",
  "Regional curve": "আঞ্চলিক রেখা",
  "Biomass carbon (Mg C ha-1)": "জীবভরের কার্বন (Mg C ha-1)",
  "Regional curve, after the survey": "আঞ্চলিক রেখা, জরিপের পরের অনুমান",
  "90% of plots, low": "৯০% প্লটের নিচের প্রান্ত",
  "90% of plots, high": "৯০% প্লটের ওপরের প্রান্ত",
  "Regional line": "আঞ্চলিক সরলরেখা",
  "Soil organic carbon, 1 m (Mg C ha-1)": "মাটির জৈব কার্বন, ১ মিটার (Mg C ha-1)",
  "Regional line, after the survey": "আঞ্চলিক সরলরেখা, জরিপের পরের অনুমান",
  "Stand over time": "সময়ের সঙ্গে বন",
  "How carbon changes with stand age on the {region} coast, from the source paper's curves, with plot {plotId} where it was surveyed.":
    "{region} উপকূলে বনের বয়সের সঙ্গে কার্বন কীভাবে বদলায়, মূল গবেষণাপত্রের রেখা থেকে, প্লট {plotId} যেখানে জরিপ হয়েছিল সেখানে চিহ্নিত।",
  "the survey points": "জরিপের বিন্দু",
  "curves, band and every other age": "রেখা, ব্যান্ড আর অন্য সব বয়স",
  "Stand age {age} years": "বনের বয়স {age} বছর",
  "(year": "(বছর",
  ", planted about {planted})": ", রোপণ প্রায় {planted})",
  "{v} years": "{v} বছর",
  "Survey at {survey} years": "{survey} বছর বয়সে জরিপ",
  "Biomass carbon on the regional curve": "আঞ্চলিক রেখায় জীবভরের কার্বন",
  "(90% of plots {low} to {high})": "(৯০% প্লট {low} থেকে {high})",
  "Soil carbon on the regional line": "আঞ্চলিক সরলরেখায় মাটির কার্বন",
  "(age effect not significant)": "(বয়সের প্রভাব উল্লেখযোগ্য নয়)",
  "This subplot at its survey": "জরিপের সময় এই উপ-প্লট",
  "Biomass carbon": "জীবভরের কার্বন",
  ", soil carbon": ", মাটির কার্বন",
  ", from the measured stems and cores.": ", মাপা কাণ্ড ও নমুনা থেকে।",
  "Biomass carbon by stand age": "বনের বয়স অনুযায়ী জীবভরের কার্বন",
  "{region} coast curve (solid up to the survey, dashed after), the band where 90% of plots would lie, the surveyed {region2} plots as plot means and this subplot.":
    "{region} উপকূলের রেখা (জরিপ পর্যন্ত অটুট, পরে ড্যাশ), যে ব্যান্ডে ৯০% প্লট থাকবে, জরিপ করা {region2} প্লট প্লটের গড় হিসেবে, আর এই উপ-প্লট।",
  "{citation}; points from the published survey files":
    "{citation}; বিন্দুগুলো প্রকাশিত জরিপ ফাইল থেকে",
  "Soil carbon by stand age": "বনের বয়স অনুযায়ী মাটির কার্বন",
  "{region} coast line (solid up to the survey, dashed after), the {region2} plots with a full 1 m core as plot means and this subplot when it has one.":
    "{region} উপকূলের সরলরেখা (জরিপ পর্যন্ত অটুট, পরে ড্যাশ), পুরো ১ মিটার নমুনাওয়ালা {region2} প্লট প্লটের গড় হিসেবে, আর এই উপ-প্লট, যদি তার নমুনা থাকে।",
  "{citation}; points from the published soil files": "{citation}; বিন্দুগুলো প্রকাশিত মাটির ফাইল থেকে",
  "Models and limits": "মডেল ও সীমাবদ্ধতা",
  "Biomass carbon (Table S2): {a} exp({b} x age), R² {r2}, p":
    "জীবভরের কার্বন (Table S2): {a} exp({b} x বয়স), R² {r2}, p",
  "{p}. Soil carbon (Table S3): {a} + {b} x age, R² {r2}, p":
    "{p}। মাটির কার্বন (Table S3): {a} + {b} x বয়স, R² {r2}, p",
  "{p}; the paper finds no significant age effect on soil carbon.":
    "{p}; গবেষণাপত্র মাটির কার্বনে বয়সের কোনো উল্লেখযোগ্য প্রভাব পায়নি।",
  "The curves come from plots of different ages surveyed once (a chronosequence), not from the same plot measured over time. They describe the region, not this subplot; the subplot's own measurement sits where it does on the chart.":
    "রেখাগুলো আসে ভিন্ন বয়সের প্লট একবার করে জরিপ করে (ক্রোনোসিকোয়েন্স), একই প্লট সময় ধরে মেপে নয়। এগুলো অঞ্চলকে বোঝায়, এই উপ-প্লটকে নয়; উপ-প্লটের নিজের মাপ চার্টে যেখানে পড়ে সেখানেই বসে।",
  "Only ages from {v} to {v2} years are drawn, the range the curves were fitted on. Nothing is projected beyond it.":
    "শুধু {v} থেকে {v2} বছর পর্যন্ত বয়স আঁকা হয়েছে, যে সীমায় রেখাগুলো ফিট করা হয়েছিল। এর বাইরে কিছু এগিয়ে ধরা হয়নি।",
  "The band is worked out here, not taken from the paper: it is the spread of the surveyed":
    "ব্যান্ডটি এখানে হিসাব করা, গবেষণাপত্র থেকে নেওয়া নয়: এটি জরিপ করা",
  "{region} plots around the curve, assuming that spread holds at every age. The paper gives no interval for its curves.":
    "{region} প্লটের রেখার চারপাশে ছড়ানো, ধরে নেওয়া হয়েছে এই ছড়ানো প্রতিটি বয়সে একই থাকে। গবেষণাপত্র তার রেখার জন্য কোনো ব্যবধান দেয়নি।",
  "Points are plot means of the subplots, as the paper fitted them. Soil points use the estimate of the soil panel, which does not reproduce the paper's Central and West soil figures.":
    "বিন্দুগুলো উপ-প্লটের প্লট-গড়, যেভাবে গবেষণাপত্র ফিট করেছে। মাটির বিন্দুগুলো মাটির অংশের হিসাব ব্যবহার করে, যা গবেষণাপত্রের মধ্য ও পশ্চিমের মাটির সংখ্যা পুনরুৎপাদন করে না।",
  "The 3D view stays at the survey: no tree-level growth model is cited, so the stand is not redrawn at other ages. Nothing here is used for credits.":
    "ত্রিমাত্রিক দৃশ্য জরিপের সময়েই থাকে: গাছ ধরে বৃদ্ধির কোনো মডেলের উৎস দেওয়া নেই, তাই অন্য বয়সে বনটি নতুন করে আঁকা হয় না। এখানকার কিছুই ক্রেডিটে ব্যবহার হয় না।",
  "Curves:": "রেখা:",
  "Other plot": "অন্য প্লট",
  "{v} m to the bark": "ছাল পর্যন্ত {v} মি",
  "Plot {id}, {site}: evidence view of the plot twin":
    "প্লট {id}, {site}: প্লটের ডিজিটাল রূপের প্রমাণ দৃশ্য",
  "{measured}{v}: species, diameter at breast height and height of {length} trees and {length2} saplings.":
    "{measured}{v}: {length}টি গাছ ও {length2}টি চারার প্রজাতি, বুক-উচ্চতার ব্যাস ও উচ্চতা।",
  "Drawn: stem positions and the plot outline. Stems under {v} cm across are drawn {v2} cm wide.":
    "আঁকা: কাণ্ডের অবস্থান ও প্লটের রেখা। {v} সেমির কম চওড়া কাণ্ড {v2} সেমি চওড়া করে আঁকা।",
  "Source: {title}, {url}{v}.": "উৎস: {title}, {url}{v}।",
  "Saved {v}.": "সংরক্ষিত {v}।",
  View: "দৃশ্য",
  Evidence: "প্রমাণ",
  "Evidence view": "প্রমাণ দৃশ্য",
  "{tallest} m, tallest stem": "{tallest} মি, সবচেয়ে উঁচু কাণ্ড",
  "Only this plot's stems, each from the ground to its measured height and as wide as its diameter (at least {min} cm, so saplings show), coloured by height, on a 1 m grid with a height staff beside the plot. Crowns, ground, water and the setting are off.":
    "শুধু এই প্লটের কাণ্ড: প্রতিটি মাটি থেকে তার মাপা উচ্চতা পর্যন্ত, আর তার ব্যাসের মতো চওড়া (অন্তত {min} সেমি, যাতে চারাও দেখা যায়), উচ্চতা অনুযায়ী রং করা। নিচে ১ মিটারের গ্রিড, পাশে উচ্চতা মাপার দণ্ড। পাতার ছাউনি, মাটি, পানি আর আশপাশের দৃশ্য বন্ধ।",
  "Only this plot's stems, each from the ground to its entered height and as wide as its diameter (at least {min} cm, so saplings show), coloured by height, on a 1 m grid with a height staff beside the plot. Crowns, ground, water and the setting are off.":
    "শুধু এই প্লটের কাণ্ড: প্রতিটি মাটি থেকে আপনার দেওয়া উচ্চতা পর্যন্ত, আর তার ব্যাসের মতো চওড়া (অন্তত {min} সেমি, যাতে চারাও দেখা যায়), উচ্চতা অনুযায়ী রং করা। নিচে ১ মিটারের গ্রিড, পাশে উচ্চতা মাপার দণ্ড। পাতার ছাউনি, মাটি, পানি আর আশপাশের দৃশ্য বন্ধ।",
  " in the survey of {date}": ", {date} তারিখের জরিপে",
  "positions, plot outline": "অবস্থান, প্লটের রেখা",
  "Saving the view": "দৃশ্য সংরক্ষণ হচ্ছে",
  "Save the view as an image": "দৃশ্যটি ছবি হিসেবে সংরক্ষণ করুন",
  "Records with sources (CSV)": "উৎসসহ নথি (CSV)",
  Layers: "স্তর",
  "The setting, trees from other plots, the biomass colour and the ground block are off in the evidence view.":
    "প্রমাণ দৃশ্যে পরিবেশ, অন্য প্লটের গাছ, জীবভরের রং আর মাটির ব্লক বন্ধ থাকে।",
  "The walls show this plot's soil core to": "দেয়ালে এই প্লটের মাটির নমুনা দেখা যাচ্ছে",
  "m, drawn": "মিটার পর্যন্ত, আঁকা",
  "{BELOW_GROUND_E} times deeper than it is. Each layer is shaded by its measured bulk density on the scale of the soil column; hatched layers have no kept sample. Layers are under Soil layers below.":
    "আসলের চেয়ে {BELOW_GROUND_E} গুণ গভীর করে। প্রতিটি স্তর তার মাপা ঘনত্ব অনুযায়ী মাটির স্তম্ভের মাপে ছায়া দেওয়া; দাগ-কাটা স্তরের নমুনা রাখা হয়নি। স্তরগুলো নিচে মাটির স্তর অংশে আছে।",
  "A plot you build has": "আপনার বানানো প্লটে আছে",
  "This plot has": "এই প্লটে আছে",
  "no soil core in the published files, so the walls are plain and hatched,":
    "প্রকাশিত ফাইলে কোনো মাটির নমুনা নেই, তাই দেয়াল সাদামাটা ও দাগ-কাটা,",
  "m drawn {BELOW_GROUND_E} times deeper.": "মিটার, {BELOW_GROUND_E} গুণ গভীর করে আঁকা।",
  "The ground surface and the water are drawn, as everywhere in the twin. The surroundings, and trees from other plots that reach over the edge, are off while the block is on.":
    "ডিজিটাল রূপের সব জায়গার মতোই মাটির উপরিভাগ আর পানি আঁকা। ব্লক চালু থাকলে আশপাশ আর কিনারার ওপর দিয়ে আসা অন্য প্লটের গাছ বন্ধ থাকে।",
  "ground, water, block edges": "মাটি, পানি, ব্লকের কিনারা",
  "0 kg C": "০ kg C",
  "{largest} kg C, largest in plot": "{largest} kg C, প্লটে সবচেয়ে বেশি",
  "Crowns coloured by the estimated biomass carbon of each stem, above and below ground, with the equations of the source paper. Method and limits under Biomass and carbon.":
    "পাতার ছাউনি রং করা হয়েছে প্রতিটি কাণ্ডের আনুমানিক জীবভরের কার্বন দিয়ে, মাটির ওপরে ও নিচে, মূল গবেষণাপত্রের সমীকরণে। পদ্ধতি ও সীমাবদ্ধতা জীবভর ও কার্বন অংশে।",
  "3D view of plot {id}": "প্লট {id}-এর ত্রিমাত্রিক দৃশ্য",
  "Three-dimensional view of the {length} measured trees of plot {id}":
    "প্লট {id}-এর {length}টি মাপা গাছের ত্রিমাত্রিক দৃশ্য",
  "Building the plot": "প্লট তৈরি হচ্ছে",
  "The 3D view could not start in this browser. The records below hold the same data.":
    "এই ব্রাউজারে ত্রিমাত্রিক দৃশ্য চালু হয়নি। নিচের নথিতে একই তথ্য আছে।",
  "3D digital twin": "ত্রিমাত্রিক ডিজিটাল রূপ",
  "Illustrative scene": "বোঝানোর জন্য আঁকা দৃশ্য",
  "Diameter {dbh} cm, height {height} m": "ব্যাস {dbh} সেমি, উচ্চতা {height} মি",
  "North of the drawn scene. The seaward side is drawn to the south.":
    "আঁকা দৃশ্যের উত্তর। সমুদ্রের দিক দক্ষিণে আঁকা।",
  "Play the plot story": "প্লটের গল্প চালান",
  "Story language": "গল্পের ভাষা",
  "{label}, tell the story in {name}": "{label}, গল্প বলুন {name} ভাষায়",
  "Narration on. Turn it off": "বর্ণনা চালু। বন্ধ করুন",
  "Narration off. Turn it on": "বর্ণনা বন্ধ। চালু করুন",
  "Narration on": "বর্ণনা চালু",
  "Narration off": "বর্ণনা বন্ধ",
  "This device has no English voice, so captions only": "এই যন্ত্রে ইংরেজি কণ্ঠ নেই, তাই শুধু ক্যাপশন",
  "W A S D or arrow keys to walk, drag to look, Shift to run":
    "W A S D বা তীর চিহ্নে হাঁটুন, টেনে দেখুন, দৌড়াতে Shift",
  "W A S D to fly, E or Space up, Q down, drag to look, Shift for speed":
    "W A S D দিয়ে উড়ুন, E বা Space ওপরে, Q নিচে, টেনে দেখুন, গতির জন্য Shift",
  "Fly up": "ওপরে উড়ুন",
  "Fly down": "নিচে নামুন",
  "Mute the narration": "বর্ণনা বন্ধ করুন",
  "Turn the narration on": "বর্ণনা চালু করুন",
  Stop: "থামুন",
  "Evidence view. {measured}: species, diameter, height. Drawn: positions and the plot outline.":
    "প্রমাণ দৃশ্য। {measured}: প্রজাতি, ব্যাস, উচ্চতা। আঁকা: অবস্থান ও প্লটের রেখা।",
  "Conceptual visualization. Sizes are your entries, positions are drawn.":
    "ধারণাগত চিত্র। আকার আপনার দেওয়া, অবস্থান আঁকা।",
  "Conceptual visualization. Measurements are real, positions are drawn.":
    "ধারণাগত চিত্র। মাপ আসল, অবস্থান আঁকা।",
  "Tree details": "গাছের বিবরণ",
  "Click a tree in the scene, or use Locate in the records below, to see what was measured for it.":
    'কী মাপা হয়েছে দেখতে দৃশ্যে একটি গাছে ক্লিক করুন, অথবা নিচের নথিতে "খুঁজুন" ব্যবহার করুন।',
  "Plot evidence": "প্লটের প্রমাণ",
  "Made by": "যিনি বানিয়েছেন",
  "You, on this device": "আপনি, এই যন্ত্রে",
  "No stand age or tidal position was recorded for this plot, so it has no estimate and no lower bound.":
    "এই প্লটের বনের বয়স বা জোয়ারের অবস্থান লেখা হয়নি, তাই এর কোনো হিসাব বা নিম্নসীমা নেই।",
  "Structure index units, not tonnes of carbon. Estimate {point}.":
    "কাঠামো সূচকের একক, কার্বনের টন নয়। হিসাব {point}।",
  " Indicative only, not creditable: a credit needs a field survey.":
    " শুধু ইঙ্গিতমূলক, ক্রেডিটযোগ্য নয়: ক্রেডিটের জন্য মাঠ জরিপ লাগে।",
  "Plot records": "প্লটের নথি",
  "Edit the plot": "প্লট সম্পাদনা করুন",
  "Your entries": "আপনার দেওয়া তথ্য",
  "Field records": "মাঠের নথি",
  "trees and": "টি গাছ এবং",
  "saplings entered": "টি চারা দেওয়া হয়েছে",
  "Entered for each plant: species, stem diameter, height":
    "প্রতিটি গাছের জন্য দেওয়া: প্রজাতি, কাণ্ডের ব্যাস, উচ্চতা",
  "Kept in this browser only; nothing is sent to the C6·BD servers":
    "শুধু এই ব্রাউজারে রাখা; C6·BD-এর সার্ভারে কিছু পাঠানো হয় না",
  "saplings measured": "টি চারা মাপা হয়েছে",
  "Survey date:": "জরিপের তারিখ:",
  "Recorded for each plant: species, stem diameter, height":
    "প্রতিটি গাছের জন্য লেখা: প্রজাতি, কাণ্ডের ব্যাস, উচ্চতা",
  "Not in the survey: where each plant stands, crown size, photographs":
    "জরিপে নেই: প্রতিটি গাছ কোথায় দাঁড়িয়ে, ছাউনির আকার, ছবি",
  "Species inventory": "প্রজাতির তালিকা",
  Methodology: "পদ্ধতি",
  "The structure index adds up diameter squared times height over the plot. It describes tree size and is not a carbon amount. The estimate comes from a model of stand age, tidal position and location fitted on other sites, and the lower bound is the value the plot is expected to meet nine times in ten. Only the lower bound could back a credit.":
    "কাঠামো সূচক প্লট জুড়ে ব্যাসের বর্গ গুণ উচ্চতা যোগ করে। এটি গাছের আকার বোঝায়, কার্বনের পরিমাণ নয়। হিসাবটি আসে অন্য এলাকায় ফিট করা বনের বয়স, জোয়ারের অবস্থান ও অবস্থানের মডেল থেকে, আর নিম্নসীমা হল সেই মান যা প্লটটি দশবারের মধ্যে নয়বার ছুঁতে পারবে বলে আশা করা হয়। শুধু নিম্নসীমাই ক্রেডিটের পেছনে থাকতে পারে।",
  "How the bound is checked": "সীমা কীভাবে যাচাই হয়",
  "Source and provenance": "উৎস ও তথ্যের সূত্র",
  "Trees: entered by you. Indicative figure: read off the estimates for surveyed stands in {title}, {attribution} {licence}.":
    "গাছ: আপনার দেওয়া। ইঙ্গিতমূলক সংখ্যা: {title}-এ জরিপ করা বনের হিসাব থেকে পড়া, {attribution} {licence}।",
  "Drawn, not measured: tree positions, branches, crowns, leaf gloss and turning leaves (a typical form for each species), roots, the trees standing on the map's mangrove and woodland, the young trees beneath them, the trees and coconut palms where the map shows villages and homestead groves, the tong ghor (huts on stilts) in the forest, wind, cloud shadows, birds and falling leaves. Sky and textures: Poly Haven, CC0.":
    "আঁকা, মাপা নয়: গাছের অবস্থান, ডালপালা, ছাউনি, পাতার চকচক ও রং বদলানো পাতা (প্রতিটি প্রজাতির সাধারণ রূপ), শিকড়, মানচিত্রের ম্যানগ্রোভ ও বনের ওপর দাঁড়ানো গাছ, তাদের নিচের তরুণ গাছ, মানচিত্র যেখানে গ্রাম ও বাড়ির বাগান দেখায় সেখানকার গাছ ও নারকেল গাছ, বনের ভেতরের টংঘর, বাতাস, মেঘের ছায়া, পাখি আর ঝরা পাতা। আকাশ ও টেক্সচার: Poly Haven, CC0।",
  "Drawn, not measured: tree positions, branches, crowns, leaf gloss and turning leaves (a typical form for each species), roots, mud, and the shore, creek or embankment around the plot (set by its tidal position), wind, cloud shadows, birds and falling leaves. Sky and textures: Poly Haven, CC0.":
    "আঁকা, মাপা নয়: গাছের অবস্থান, ডালপালা, ছাউনি, পাতার চকচক ও রং বদলানো পাতা (প্রতিটি প্রজাতির সাধারণ রূপ), শিকড়, কাদা, আর প্লটের চারপাশের তীর, খাল বা বাঁধ (জোয়ারের অবস্থান অনুযায়ী), বাতাস, মেঘের ছায়া, পাখি আর ঝরা পাতা। আকাশ ও টেক্সচার: Poly Haven, CC0।",
  "Open the dataset": "তথ্য খুলুন",
  "{id} is a natural Sundarbans reference plot with no planting age, so it has no age curve. The timeline is shown for the plantation plots.":
    "{id} সুন্দরবনের একটি প্রাকৃতিক তুলনার প্লট, যার রোপণের বয়স নেই, তাই বয়সের রেখা নেই। সময়রেখা শুধু রোপিত বনের প্লটগুলোর জন্য দেখানো হয়।",
  "Tree records ({length} trees, {length2} saplings)":
    "গাছের নথি ({length}টি গাছ, {length2}টি চারা)",
  "One stem falls": "একটি কাণ্ড রয়েছে",
  "{flaggedCount} stems fall": "{flaggedCount}টি কাণ্ড রয়েছে",
  "outside the size classes of the source paper. They are kept as published and marked; the tree details say why.":
    "মূল গবেষণাপত্রের আকার-শ্রেণির বাইরে। এগুলো যেমন প্রকাশিত তেমনই রাখা ও চিহ্নিত; গাছের বিবরণে কারণ বলা আছে।",
  "Source row: the row of each stem in": "উৎস সারি: প্রতিটি কাণ্ডের সারি",
  "of the published data set (the header is row 1), with the stem's number on the field sheet.":
    "প্রকাশিত তথ্যে (শিরোনাম সারি ১), সঙ্গে মাঠের শিটে কাণ্ডের নম্বর।",
  "Local name": "স্থানীয় নাম",
  "Source row": "উৎস সারি",
  Locate: "খুঁজুন",
  "Outside the paper's size classes": "গবেষণাপত্রের আকার-শ্রেণির বাইরে",
  "Local name: {local}": "স্থানীয় নাম: {local}",
  "Close tree details": "গাছের বিবরণ বন্ধ করুন",
  "Diameter at breast height": "বুক-উচ্চতায় ব্যাস",
  "{dbh} cm": "{dbh} সেমি",
  Height: "উচ্চতা",
  "{height} m": "{height} মি",
  "Structure value": "কাঠামো মান",
  "Above-ground biomass": "মাটির ওপরের জীবভর",
  "{v} kg": "{v} কেজি",
  "Root biomass": "শিকড়ের জীবভর",
  "{v} kg C": "{v} কেজি C",
  "Carbon, of largest in plot": "কার্বন, প্লটের সবচেয়ে বড়টির অংশ",
  "{v}%": "{v}%",
  "Biomass by {name} and Komiyama et al. (2008) for roots, as in the source paper.":
    "জীবভর {name} দিয়ে আর শিকড়ের জন্য Komiyama et al. (২০০৮) দিয়ে, মূল গবেষণাপত্রের মতো।",
  " This stem lies outside the range the equation was fitted on.":
    " এই কাণ্ড সেই সীমার বাইরে, যে সীমায় সমীকরণ ফিট করা হয়েছিল।",
  "position and shape": "অবস্থান ও আকার",
  Inspection: "পরিদর্শন",
  "How it was measured": "কীভাবে মাপা হয়েছিল",
  "Source: {cite}.": "উৎস: {cite}।",
  "; record": "; নথি",
  "View record": "নথি দেখুন",
  "Locate in plot": "প্লটে খুঁজুন",
  "Survey round": "জরিপ পরিক্রমা",
  "Walk to the previous plant": "আগের গাছে যান",
  "of {length}": "{length}টির",
  "Walk to the next plant": "পরের গাছে যান",
  "Diameter {dbh} cm at breast height, height {height} m":
    "বুক-উচ্চতায় ব্যাস {dbh} সেমি, উচ্চতা {height} মি",
  "Walk to {tag}": "{tag}-এ যান",
  ": species, diameter, height. Drawn: where the stems stand.":
    ": প্রজাতি, ব্যাস, উচ্চতা। আঁকা: কাণ্ডগুলো কোথায় দাঁড়িয়ে।",
  "Seaside: the plot is drawn at the forest edge, with bare mud and then open water a few metres beyond.":
    "সমুদ্রের দিকে: প্লটটি বনের কিনারায় আঁকা, সামনে খালি কাদা, তার কয়েক মিটার পরে খোলা পানি।",
  "Landward: the plot is drawn on higher, drier ground, with the embankment and fields behind it and the sea far off.":
    "ভূমির দিকে: প্লটটি উঁচু ও শুকনো মাটিতে আঁকা, পেছনে বাঁধ আর খেত, সমুদ্র অনেক দূরে।",
  "Middle: the plot is drawn inside the forest, with a tidal creek behind it and the sea further off.":
    "মাঝামাঝি: প্লটটি বনের ভেতরে আঁকা, পেছনে জোয়ারের খাল, সমুদ্র আরও দূরে।",
  "No tidal position is recorded, so the plot is drawn as a middle plot: inside the forest, with a tidal creek behind it.":
    "জোয়ারের অবস্থান রেকর্ডে নেই, তাই প্লটটি মাঝামাঝি প্লট হিসেবে আঁকা: বনের ভেতরে, পেছনে জোয়ারের খাল।",
  " of {dates}": ", {dates} তারিখের",
  " and ": " ও ",
  "a seaside plot": "সমুদ্রের দিকের প্লট",
  "a middle plot": "মাঝামাঝি প্লট",
  "a landward plot": "ভূমির দিকের প্লট",
  "at the plot's surveyed position": "জরিপে পাওয়া প্লটের জায়গাতেই",
  "beside open water, as a seaside plot stands": "খোলা পানির পাশে, যেমন সমুদ্রের দিকের প্লট থাকে",
  "deep inside the forest, as a middle plot stands": "বনের অনেক ভেতরে, যেমন মাঝামাঝি প্লট থাকে",
  "at the forest edge facing fields and villages, as a landward plot stands":
    "খেত ও গ্রামের দিকে মুখ করা বনের কিনারায়, যেমন ভূমির দিকের প্লট থাকে",
  "at the edge of the forest furthest from open water, as a landward plot stands":
    "খোলা পানি থেকে সবচেয়ে দূরের বনের কিনারায়, যেমন ভূমির দিকের প্লট থাকে",
  "{m} m from the plot's surveyed position, {why}: at its GPS point the 2021 map does not show that setting":
    "জরিপে পাওয়া জায়গা থেকে {m} মিটার দূরে, {why}: কারণ GPS বিন্দুতে ২০২১ সালের মানচিত্রে এমন পরিবেশ নেই",
  "Around the plot: water, mud, mangroves, fields and villages where the maps of this place put them (ESA WorldCover 2021 land cover and a Sentinel-2 image{when}), {where}, with north to the top. The plot itself sits at the level of {level}; the trees on the map, the palms of its villages and the tong ghor (huts on stilts) in the forest are drawn.":
    "প্লটের চারপাশ: পানি, কাদা, ম্যানগ্রোভ, খেত ও গ্রাম ঠিক সেখানেই, যেখানে এই জায়গার মানচিত্র সেগুলো দেখায় (ESA WorldCover ২০২১ ভূমি-আচ্ছাদন ও Sentinel-2 ছবি{when}), {where}, উত্তর দিক ওপরে। প্লটটি নিজে {level}-এর উচ্চতায় বসানো; মানচিত্রের গাছ, গ্রামের নারকেল-সুপারি গাছ আর বনের টংঘর (খুঁটির ওপর ঘর) আঁকা।",
  '{v}%. Layers above that are marked "beyond fit": the paper applies the equation to them too, and so does this page.':
    '{v}% পর্যন্ত। এর ওপরের স্তরগুলো "সীমার বাইরে" চিহ্নিত: গবেষণাপত্র সেগুলোতেও একই সমীকরণ খাটিয়েছে, এই পাতাও তাই করে।',
  "band floor": "ব্যান্ডের নিচের প্রান্ত",
  "{region} plots": "{region} অঞ্চলের প্লট",
  West: "পশ্চিম",
  Central: "মধ্য",
  East: "পূর্ব",
  "Every S. apetala stem here lies inside the range its equation was fitted on.":
    "এখানকার প্রতিটি S. apetala কাণ্ড তার সমীকরণ যে মাপের গাছ দিয়ে তৈরি, সেই সীমার ভেতরে পড়ে।",
  "1 S. apetala stem lies outside the range its equation was fitted on; it is still worked out with it.":
    "১টি S. apetala কাণ্ড তার সমীকরণ যে মাপের গাছ দিয়ে তৈরি, সেই সীমার বাইরে; তবু তার হিসাব এই সমীকরণেই করা হয়েছে।",
  "{n} S. apetala stems lie outside the range its equation was fitted on; they are still worked out with it.":
    "{n}টি S. apetala কাণ্ড তাদের সমীকরণ যে মাপের গাছ দিয়ে তৈরি, সেই সীমার বাইরে; তবু তাদের হিসাব এই সমীকরণেই করা হয়েছে।",
  "Trees, stems with a diameter at breast height of {d} cm or more, were recorded in a {r} m radius plot.":
    "গাছ, অর্থাৎ বুক-উচ্চতায় ব্যাস {d} সেমি বা তার বেশি এমন কাণ্ড, {r} মিটার ব্যাসার্ধের প্লটে রেকর্ড করা হয়েছে।",
  "Saplings, stems under {d} cm in diameter and taller than {h} m, were recorded in a {r} m radius plot.":
    "চারাগাছ, অর্থাৎ ব্যাস {d} সেমির কম ও উচ্চতা {h} মিটারের বেশি এমন কাণ্ড, {r} মিটার ব্যাসার্ধের প্লটে রেকর্ড করা হয়েছে।",
  "Diameter was taken at breast height; the plots were measured from {period}, following {protocol}.":
    "ব্যাস মাপা হয়েছে বুক-উচ্চতায়; প্লটগুলো মাপা হয়েছে {period}, {protocol}-এর পদ্ধতি মেনে।",
  "January to June 2020": "২০২০ সালের জানুয়ারি থেকে জুনে",
  "The paper and the data set do not say at what height on the stem breast height was taken, or how height was measured. The protocol the paper followed takes diameter at 1.37 m above the ground (Kauffman and Donato 2012, pages 12 and 21), and the twin draws the band and the tape there.":
    "কাণ্ডের ঠিক কোন উচ্চতাকে বুক-উচ্চতা ধরা হয়েছে, বা গাছের উচ্চতা কীভাবে মাপা হয়েছে, তা গবেষণাপত্র ও ডেটাসেট কোথাও বলে না। গবেষণাপত্র যে পদ্ধতি মেনেছে, তাতে ব্যাস মাপা হয় মাটি থেকে ১.৩৭ মিটার ওপরে (Kauffman ও Donato 2012, পৃষ্ঠা ১২ ও ২১); ডিজিটাল রূপ ফিতা আর দাগ সেখানেই আঁকে।",
  "Size class": "আকারের শ্রেণি",
  "Diameter {d} cm, at least the {min} cm the paper sets for trees.":
    "ব্যাস {d} সেমি, গবেষণাপত্রে গাছের জন্য ধরা কমপক্ষে {min} সেমির সমান বা বেশি।",
  "Diameter {d} cm, under the {min} cm the paper sets for trees. Kept as published.":
    "ব্যাস {d} সেমি, গবেষণাপত্রে গাছের জন্য ধরা {min} সেমির কম। প্রকাশিত মানই রাখা হয়েছে।",
  "Diameter {d} cm, under the {min} cm that makes a tree.":
    "ব্যাস {d} সেমি, গাছ ধরার সীমা {min} সেমির কম।",
  "Diameter {d} cm, at or over the {min} cm that makes a tree, yet recorded as a sapling. Kept as published.":
    "ব্যাস {d} সেমি, গাছ ধরার সীমা {min} সেমির সমান বা বেশি, তবু চারাগাছ হিসেবে রেকর্ড করা। প্রকাশিত মানই রাখা হয়েছে।",
  "{h} m tall, over the {s} m the paper sets for saplings.":
    "উচ্চতা {h} মিটার, গবেষণাপত্রে চারাগাছের জন্য ধরা {s} মিটারের বেশি।",
  "Recorded {h} m tall, not over the {s} m the paper sets for saplings, so its diameter cannot have been taken at breast height. Kept as published.":
    "রেকর্ডে উচ্চতা {h} মিটার, চারাগাছের জন্য ধরা {s} মিটারের বেশি নয়, তাই এর ব্যাস বুক-উচ্চতায় মাপা সম্ভব ছিল না। প্রকাশিত মানই রাখা হয়েছে।",
  "Around this plot the flats are drawn as the Barguna coast is described: keora planted at wide spacing, uri grass and algae on the mud between the stems, pools left by the ebb, nipa palms on the creek banks and grey-brown silty water. Where the 2021 map shows the plot in open water, a strip of mud joins it to the nearest forest. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের চর আঁকা হয়েছে বরগুনা উপকূলের বর্ণনা মেনে: অনেক ফাঁকা করে লাগানো কেওড়া, কাণ্ডের ফাঁকে কাদায় উড়িঘাস ও শৈবাল, ভাটায় রেখে যাওয়া ডোবা, খালের পাড়ে গোলপাতা আর ধূসর-বাদামি পলিমাটির পানি। ২০২১ সালের মানচিত্রে যেখানে প্লটটি খোলা পানিতে পড়ে, সেখানে এক ফালি কাদা সেটিকে সবচেয়ে কাছের বনের সঙ্গে জুড়ে দেয়। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the chars are drawn as the Meghna estuary at Hatiya is described: keora planted on risen chars, short grass with a few water buffalo, as herds are kept on the coastal chars nearby, pools on the flats and brown water heavy with Meghna silt. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের চর আঁকা হয়েছে হাতিয়ায় মেঘনা মোহনার বর্ণনা মেনে: নতুন জেগে ওঠা চরে লাগানো কেওড়া, ছোট ঘাসে কয়েকটি মহিষ (আশপাশের উপকূলীয় চরে যেমন মহিষের পাল রাখা হয়), চরে ডোবা আর মেঘনার পলিতে ভারী বাদামি পানি। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the forest is drawn as Nijhum Dwip National Park is described: keora planted on mud and sand flats with gewa and baen beneath, small creeks, and spotted deer grazing at the forest edge. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের বন আঁকা হয়েছে নিঝুম দ্বীপ জাতীয় উদ্যানের বর্ণনা মেনে: কাদা ও বালুর চরে লাগানো কেওড়া, নিচে গেওয়া ও বাইন, ছোট ছোট খাল, আর বনের কিনারায় চরে বেড়ানো চিত্রা হরিণ। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the coast is drawn as Mirsharai is described: wide grey mudflats cut by tidal channels, young keora planted on them, and the Mirsharai hills on the eastern horizon. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের উপকূল আঁকা হয়েছে মীরসরাইয়ের বর্ণনা মেনে: জোয়ারের খালে কাটা চওড়া ধূসর কাদার চর, তাতে লাগানো কচি কেওড়া, আর পুব দিগন্তে মীরসরাইয়ের পাহাড়। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the coast is drawn as Guliakhali at Sitakunda is described: green grass instead of sand, crossed by thin canals that fill at high tide, keora forest on both sides, and the Sitakunda hills on the eastern horizon. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের উপকূল আঁকা হয়েছে সীতাকুণ্ডের গুলিয়াখালীর বর্ণনা মেনে: বালুর বদলে সবুজ ঘাস, তার ভেতর দিয়ে সরু খাল যা জোয়ারে ভরে যায়, দুই পাশে কেওড়ার বন, আর পুব দিগন্তে সীতাকুণ্ডের পাহাড়। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the island is drawn as Moheshkhali is described: baen along the channels, grey mud full of pencil roots, salt pans on the open flats and the island's hills on the horizon. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের দ্বীপ আঁকা হয়েছে মহেশখালীর বর্ণনা মেনে: খালের ধারে বাইন, শ্বাসমূলে ভরা ধূসর কাদা, খোলা চরে লবণের মাঠ আর দিগন্তে দ্বীপের পাহাড়। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the bank is drawn as Gorakghata on the Moheshkhali channel is described: young baen with some keora, country boats moored along the channel and the Moheshkhali hills behind the town. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের পাড় আঁকা হয়েছে মহেশখালী চ্যানেলের পাড়ে গোরকঘাটার বর্ণনা মেনে: কচি বাইন, সাথে কিছু কেওড়া, চ্যানেলের ধারে বাঁধা দেশি নৌকা আর শহরের পেছনে মহেশখালীর পাহাড়। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Around this plot the forest is drawn as a natural mangrove forest of sundri, gewa and keora: a closed canopy with young trees crowding beneath, a dense web of creeks with nipa palms on their banks, bare shaded mud and dark water. The tidal position sets how high and wet the flats are.":
    "এই প্লটের চারপাশের বন আঁকা হয়েছে সুন্দরী, গেওয়া ও কেওড়ার প্রাকৃতিক ম্যানগ্রোভ বনের মতো: ঘন বন্ধ চাঁদোয়া, নিচে ঠাসাঠাসি কচি গাছ, পাড়ে গোলপাতাসহ খালের ঘন জাল, ছায়ায় খালি কাদা আর কালচে পানি। চর কতটা উঁচু ও ভেজা, তা ঠিক করে জোয়ারের অবস্থান।",
  "Natural gas": "প্রাকৃতিক গ্যাস",
  "Diesel (gas/diesel oil)": "ডিজেল (গ্যাস/ডিজেল অয়েল)",
  "Furnace oil (residual fuel oil)": "ফার্নেস অয়েল (অবশিষ্ট জ্বালানি তেল)",
  "Coal (other bituminous)": "কয়লা (অন্যান্য বিটুমিনাস)",
  "Fixed chimney kiln": "স্থির চিমনি ভাটা",
  "Zig-zag kiln": "জিগজ্যাগ ভাটা",
  "Hybrid Hoffman kiln": "হাইব্রিড হফম্যান ভাটা",
  "Tunnel kiln": "টানেল ভাটা",
  "Irrigated, continuously flooded": "সেচের জমি, সারাক্ষণ পানিতে ডোবা",
  "Irrigated, one drainage period": "সেচের জমি, একবার পানি সরানো হয়",
  "Irrigated, several drainage periods (alternate wetting and drying)":
    "সেচের জমি, কয়েকবার পানি সরানো হয় (পর্যায়ক্রমে ভেজানো ও শুকানো, AWD)",
  "Rainfed, regular": "বৃষ্টিনির্ভর, স্বাভাবিক",
  "Rainfed, drought prone": "বৃষ্টিনির্ভর, খরাপ্রবণ",
  "Deep water": "গভীর পানির জমি",
  "Not flooded for under 180 days before planting":
    "রোপণের আগে 180 দিনের কম সময় পানিতে ডোবা ছিল না",
  "Not flooded for over 180 days before planting":
    "রোপণের আগে 180 দিনের বেশি সময় পানিতে ডোবা ছিল না",
  "Flooded for over 30 days before planting": "রোপণের আগে 30 দিনের বেশি সময় পানিতে ডোবা ছিল",
  "Not flooded for over 365 days before planting":
    "রোপণের আগে 365 দিনের বেশি সময় পানিতে ডোবা ছিল না",
  "Straw worked in under 30 days before planting (dry weight)":
    "রোপণের 30 দিনের কম আগে খড় মাটিতে মেশানো (শুকনো ওজন)",
  "Straw worked in over 30 days before planting (dry weight)":
    "রোপণের 30 দিনের বেশি আগে খড় মাটিতে মেশানো (শুকনো ওজন)",
  "Compost (fresh weight)": "কম্পোস্ট (কাঁচা ওজন)",
  "Farmyard manure (fresh weight)": "গোবর সার (কাঁচা ওজন)",
  "Green manure (fresh weight)": "সবুজ সার (কাঁচা ওজন)",
  "Tropical wet": "আর্দ্র ক্রান্তীয়",
  "Tropical dry": "শুষ্ক ক্রান্তীয়",
  Subtropical: "উপক্রান্তীয়",
};
