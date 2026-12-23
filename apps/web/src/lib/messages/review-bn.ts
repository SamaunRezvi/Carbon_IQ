/** Bangla for the records-to-review page. The English sentence is the key. */
export const REVIEW_BN: Readonly<Record<string, string>> = {
  "Records to review": "যাচাইয়ের জন্য রেকর্ড",
  "Every registered plot record is checked against all the others by the same layers as the fraud simulator, including the learned detector. A flag asks a person to look, it does not say the record is wrong, and nearby subplots can look alike for honest reasons.":
    "নিবন্ধিত প্রতিটা প্লট রেকর্ড বাকি সবার সঙ্গে মেলানো হয়, জালিয়াতি সিমুলেটরের একই স্তরগুলো দিয়ে, শেখা শনাক্তকারীসহ। পতাকা মানে একজন মানুষকে দেখতে বলা, রেকর্ড ভুল বলা নয়, আর পাশাপাশি উপপ্লট সৎ কারণেও একই রকম দেখাতে পারে।",
  "Records checked": "যাচাই করা রেকর্ড",
  "Flagged for a look": "দেখার জন্য চিহ্নিত",
  "Why it was flagged": "কেন চিহ্নিত হয়েছে",
  "No record is flagged.": "কোনো রেকর্ড চিহ্নিত নেই।",
  "A value is missing or outside its allowed range.": "কোনো মান নেই বা অনুমোদিত সীমার বাইরে।",
  "Another plot sits within a few metres with almost the same value.":
    "কয়েক মিটারের মধ্যে আরেকটা প্লট আছে, প্রায় একই মান নিয়ে।",
  "Surveyed outside the dates of the other plots at its site.":
    "সাইটের অন্য প্লটগুলোর জরিপের তারিখের বাইরে জরিপ হয়েছে।",
  "Far from what the model expects, more than at other sites.":
    "মডেল যা আশা করে তার থেকে অনেক দূরে, অন্য সাইটের চেয়েও বেশি।",
  "Unusual against its two nearest plots at the same site.":
    "একই সাইটের সবচেয়ে কাছের দুই প্লটের তুলনায় অস্বাভাবিক।",
  "Far from every other plot at its site.": "সাইটের বাকি সব প্লট থেকে অনেক দূরে।",
  "The batch it came in is off more than chance explains.":
    "যে ব্যাচে এসেছে, সেটি এতটা বিচ্যুত যে শুধু দৈবক্রমে তা হয় না।",
  "Conflicts with a record already in the ledger.":
    "খাতায় আগে থেকে থাকা একটি রেকর্ডের সঙ্গে সাংঘর্ষিক।",
  Duplicate: "প্রায় একই রেকর্ড",
  "Survey window": "জরিপের সময়সীমা",
  "Model residual": "মডেলের অবশিষ্ট ভুল",
  "Learned detector": "শেখানো শনাক্তকারী",
  Spatial: "স্থানিক",
  Batch: "ব্যাচ",
  "Ledger rules": "খাতার নিয়ম",
  "Passage matching": "অনুচ্ছেদ মেলানো",
  "Type a question as a farmer or a judge would. Each written passage gets a closeness score from 0 to 1. The assistant only uses passages at or above {floor}, and at most three. Try several questions that should and should not match, then decide whether the floor is right.":
    "কৃষক বা বিচারক যেভাবে জিজ্ঞেস করবেন সেভাবে একটা প্রশ্ন লিখুন। প্রতিটা লিখিত অনুচ্ছেদ ০ থেকে ১-এর মধ্যে একটা কাছাকাছি-মান পায়। সহকারী শুধু {floor} বা তার বেশি মানের অনুচ্ছেদ নেয়, সর্বোচ্চ তিনটা। যেগুলো মেলা উচিত আর যেগুলো উচিত না, এমন কয়েকটা প্রশ্ন দিয়ে দেখুন, তারপর ঠিক করুন সীমাটা ঠিক আছে কিনা।",
  Score: "মান দেখুন",
  "Retrieval by meaning is off: no embedding model is set.":
    "অর্থ ধরে খোঁজা বন্ধ: কোনো embedding মডেল ঠিক করা নেই।",
  "The embedding service did not answer. Try again in a minute.":
    "Embedding সেবা উত্তর দেয়নি। এক মিনিট পরে আবার চেষ্টা করুন।",
  Passage: "অনুচ্ছেদ",
  Closeness: "কাছাকাছি-মান",
  "Used by meaning": "অর্থ ধরে নেওয়া",
  "Found by keywords": "শব্দ মিলিয়ে পাওয়া",
  Yes: "হ্যাঁ",
  "Lower than the first survey: possible cutting or loss":
    "প্রথম জরিপের চেয়ে কম: গাছ কাটা বা নষ্ট হয়ে থাকতে পারে",
  "Grew less than the cautious expectation": "সতর্ক প্রত্যাশার চেয়ে কম বেড়েছে",
  "As expected or better": "প্রত্যাশামতো বা তার বেশি",
  "No growth curve for this plot": "এই প্লটের জন্য বৃদ্ধির রেখা নেই",
  "Plots measured again": "আবার মাপা প্লট",
  "An auditor's new measurement is compared with the plot's first survey. Lower than the survey means trees may have been cut or lost. The expectation scales the survey along the published regional growth curve, which was fitted on biomass carbon, and the cautious value takes off the site's withheld share.":
    "অডিটরের নতুন মাপ প্লটের প্রথম জরিপের সঙ্গে মেলানো হয়। জরিপের চেয়ে কম মানে গাছ কাটা বা নষ্ট হয়ে থাকতে পারে। প্রত্যাশা হিসাব হয় প্রথম জরিপকে প্রকাশিত অঞ্চলভিত্তিক বৃদ্ধির রেখা ধরে বাড়িয়ে, যে রেখা বায়োমাস কার্বনের ওপর বানানো। সতর্ক মান থেকে সাইটের বাদ রাখা অংশ বাদ দেওয়া হয়।",
  "Measured again": "আবার মাপার তারিখ",
  "Cautious expectation": "সতর্ক প্রত্যাশা",
  "New measurement": "নতুন মাপ",
  practice: "অনুশীলন",
  "No plot has been measured again yet.": "এখনো কোনো প্লট আবার মাপা হয়নি।",
  "The database is not connected, so measurements cannot be read.":
    "ডেটাবেস যুক্ত নেই, তাই মাপ পড়া যাচ্ছে না।",
  "Stand index, cm2 m.": "বনের কাঠামো সূচক, cm2 m।",
};
