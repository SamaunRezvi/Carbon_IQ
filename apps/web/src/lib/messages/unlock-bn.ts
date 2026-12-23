/** Bangla for the field plan page. The English sentence is the key. */
export const UNLOCK_BN: Readonly<Record<string, string>> = {
  "Field plan to open held-back sites": "আটকে থাকা সাইট খোলার মাঠ পরিকল্পনা",
  "At {count} of {sites} sites the model's lower bound held for fewer than {level} of plots, so their plots cannot be offered and their landowners cannot sell. This page works out how many plots an auditor would have to measure at each of them before it can open, which plots, and what each hectare would then carry.":
    "{sites}টা সাইটের মধ্যে {count}টায় মডেলের নিচের সীমা {level}-এর কম প্লটে টিকেছে, তাই সেখানকার প্লট অফার করা যায় না আর জমির মালিক বিক্রি করতে পারেন না। এই পাতা হিসাব করে প্রতিটা সাইট খুলতে অডিটরকে কয়টা প্লট মাপতে হবে, কোন প্লটগুলো, আর তখন প্রতি হেক্টরে কত ক্রেডিট থাকবে।",
  "Sites held back": "আটকে থাকা সাইট",
  "Plots to measure": "মাপতে হবে এমন প্লট",
  "Plots that would open": "যে প্লটগুলো খুলবে",
  "Bound held now": "এখন সীমা টিকেছে",
  "Bound held after": "পরে সীমা টিকবে",
  "Withheld now, after": "বাদ রাখা এখন, পরে",
  "Plots that open": "খুলবে এমন প্লট",
  "Credit per hectare after (tCO2e)": "পরে হেক্টরপ্রতি ক্রেডিট (tCO2e)",
  "Not reached with the {plots} plots surveyed here. New plots have to be surveyed at this site first.":
    "এখানে জরিপ করা {plots}টা প্লট দিয়ে পৌঁছানো যায় না। আগে এই সাইটে নতুন প্লট জরিপ করতে হবে।",
  "Which plots to measure": "কোন প্লটগুলো মাপতে হবে",
  "One stratified random choice across tidal positions, the way the auditor's sample is drawn. Choosing plots by the model's uncertainty did not do better than random in our tests, so it is not used.":
    "জোয়ারের অবস্থান ভাগ করে এলোমেলোভাবে একবার বাছাই, যেভাবে অডিটরের নমুনা নেওয়া হয়। আমাদের পরীক্ষায় মডেলের অনিশ্চয়তা দেখে প্লট বাছাই এলোমেলো বাছাইয়ের চেয়ে ভালো করেনি, তাই সেটা ব্যবহার হয় না।",
  "How it is worked out: for each number of plots, that many are drawn {draws} times, the site's bound is recalibrated from them with the same rule the auditor's recalibration uses, and it is checked on the site's plots that were not drawn. A site counts as open at the first number where the bound holds for the target share, and still does one plot later, so a lucky draw does not open it. The measured values are the published survey itself.":
    "কীভাবে হিসাব হয়: প্রতিটা সংখ্যার জন্য ততগুলো প্লট {draws} বার বাছাই করা হয়, অডিটরের পুনর্মাপজোখের একই নিয়মে সেগুলো থেকে সাইটের সীমা নতুন করে বসানো হয়, আর যে প্লটগুলো বাছাই হয়নি সেগুলোতে যাচাই করা হয়। প্রথম যে সংখ্যায় সীমা লক্ষ্যমাত্রা পূরণ করে, আর এক প্লট বেশিতেও করে, সেখানে সাইট খোলা ধরা হয়, যাতে ভাগ্যক্রমে একটা ভালো বাছাই সাইট খুলে না দেয়। মাপা মানগুলো প্রকাশিত জরিপই।",
  "The price of opening: once a site's bound is fitted on its own plots it is honest for that site, and at the hardest sites it withholds more of each estimate than today. A smaller credit that can be trusted replaces no credit at all.":
    "খোলার দাম: সাইটের সীমা নিজের প্লটে বসানো হলে সেটা ওই সাইটের জন্য সৎ হয়, আর সবচেয়ে কঠিন সাইটগুলোতে আজকের চেয়ে বেশি অংশ বাদ রাখে। কোনো ক্রেডিট না থাকার জায়গায় আসে ছোট কিন্তু বিশ্বাসযোগ্য ক্রেডিট।",
  "Credit per hectare is the mean of the site's plots from their measured stems, counted at the new bound. It is Indicative: a unit is still issued only after the field check, approval and the registry.":
    "হেক্টরপ্রতি ক্রেডিট হলো সাইটের প্লটগুলোর মাপা গাছ থেকে গড়, নতুন সীমায় ধরা। এটা Indicative: ইউনিট তখনো ইস্যু হয় কেবল মাঠ যাচাই, অনুমোদন আর রেজিস্ট্রির পরে।",
  "Field plan": "মাঠ পরিকল্পনা",
  "See how many plots would open these sites": "এই সাইটগুলো খুলতে কয়টা প্লট লাগবে দেখুন",
  "Field plan to open held-back sites: how many plots an auditor must measure at each site the model is not yet reliable for, worked out by recalibrating the lower bound on repeated draws of the surveyed plots.":
    "আটকে থাকা সাইট খোলার মাঠ পরিকল্পনা: মডেল যেসব সাইটে এখনো নির্ভরযোগ্য নয়, সেখানে অডিটরকে কয়টা প্লট মাপতে হবে, জরিপ করা প্লট থেকে বারবার বাছাই করে নিচের সীমা নতুন করে বসিয়ে হিসাব করা।",
};
