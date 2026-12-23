/** Bangla for the carbon forecast page. The English sentence is the key. */
export const FORECAST_BN: Readonly<Record<string, string>> = {
  "Carbon forecast": "কার্বনের পূর্বাভাস",
  "How the tree and sapling carbon of the plots that may be offered would change as the stand gets older, if it follows the published regional curve.":
    "যে প্লটগুলো এখন প্রস্তাব করা যায়, বন পুরনো হলে তাদের গাছ ও চারার কার্বন কেমন বদলাবে, যদি তা প্রকাশিত অঞ্চলভিত্তিক রেখা মেনে চলে।",
  "Each plot starts from its measured stems. Its tonnes are then scaled by how much the regional biomass curve of {paper} rises between the plot's age now and its age later. The curve was fitted on plots of different ages surveyed once, not on one plot followed over time, and it stops at {max} years, so nothing is drawn beyond that. Soil carbon is left out because its link with age is not significant. This is a formula applied to measured data, not machine learning. The credit amounts below are indicative and not promised: a credit would still need new measurements and a verified record.":
    "প্রতিটা প্লট শুরু হয় তার মাপা গাছ থেকে। তারপর {paper}-এর অঞ্চলভিত্তিক বায়োমাস রেখা প্লটের এখনকার বয়স থেকে পরের বয়সে যতটা বাড়ে, টনকে ততটা গুণ করা হয়। রেখাটা বানানো হয়েছে একবার জরিপ করা বিভিন্ন বয়সের প্লট থেকে, একটা প্লটকে সময় ধরে অনুসরণ করে নয়, আর এটা {max} বছরে থামে, তাই তার পরে কিছু আঁকা হয় না। মাটির কার্বন বাদ, কারণ বয়সের সঙ্গে তার সম্পর্ক তাৎপর্যপূর্ণ নয়। এটা মাপা তথ্যের ওপর একটা সূত্র, মেশিন লার্নিং নয়। নিচের ক্রেডিটের পরিমাণ শুধু আভাস, প্রতিশ্রুতি নয়: ক্রেডিটের জন্য তখনো নতুন মাপ আর যাচাই করা রেকর্ড লাগবে।",
  "Tonnes of CO2e per hectare by site": "সাইট অনুযায়ী হেক্টরপ্রতি টন CO2e",
  Now: "এখন",
  "In {years} years": "{years} বছর পরে",
  "Curve fit (R2)": "রেখার মিল (R2)",
  "* At least one plot of the site would be past {max} years, so it is held at the last age the curve covers. Sites listed are those where the lower bound held for enough plots.":
    "* সাইটের অন্তত একটা প্লট {max} বছর পার করে যাবে, তাই রেখা যে শেষ বয়স পর্যন্ত আছে সেখানেই ধরে রাখা হয়েছে। তালিকায় আছে সেই সাইটগুলো যেখানে যথেষ্ট প্লটে নিম্নসীমা টিকেছে।",
  "See one plot over time in the plot twin": "প্লটের ডিজিটাল রূপে একটা প্লটকে সময়ের সঙ্গে দেখুন",
  "Prototype credit at the lower bound, tCO2e per hectare":
    "নিম্নসীমায় প্রোটোটাইপ ক্রেডিট, হেক্টরপ্রতি tCO2e",
  "The same rule a unit is proposed with today: the tonnes above, less the share the site's lower bound withholds. Up to {years} years ahead.":
    "আজ যে নিয়মে ইউনিট প্রস্তাব করা হয় সেই নিয়মই: ওপরের টন থেকে সাইটের নিম্নসীমা যে অংশ বাদ রাখে তা বাদ দিয়ে। সামনের {years} বছর পর্যন্ত।",
  Withheld: "বাদ রাখা",
  "Added in {years} years": "{years} বছরে যোগ হবে",
  "These amounts assume:": "এই পরিমাণগুলো ধরে নেয়:",
  "the stand grows along the regional curve and is not cut, burnt, eroded or lost to a storm;":
    "বন অঞ্চলভিত্তিক রেখা ধরে বাড়বে, আর কাটা, পোড়া, ভাঙন বা ঝড়ে নষ্ট হবে না;",
  "the share withheld stays as the site's calibration sets it today, although a later recalibration in the registry can change it;":
    "বাদ রাখা অংশ সাইটের আজকের মাপজোখ অনুযায়ী একই থাকবে, যদিও পরে রেজিস্ট্রিতে নতুন করে মাপজোখ হলে তা বদলাতে পারে;",
  "trees and saplings only, per hectare, with no soil carbon and no deduction for leakage or a buffer pool.":
    "শুধু গাছ ও চারা, হেক্টরপ্রতি, মাটির কার্বন ছাড়া, আর লিকেজ বা বাফার পুলের জন্য কোনো বাদ ছাড়া।",
  "A credit for growth is never issued in advance. It would need the plot measured again, checked by an auditor and issued by the registry.":
    "বৃদ্ধির জন্য ক্রেডিট কখনো আগাম ইস্যু হয় না। এর জন্য প্লট আবার মাপতে হবে, অডিটর যাচাই করবেন, তারপর রেজিস্ট্রি ইস্যু করবে।",
  "Your plot over the next 20 years": "আগামী ২০ বছরে আপনার প্লট",
  "Prototype credit at the site's lower bound, in tCO2e per hectare, if the stand grows along the published regional curve and is not cut or lost.":
    "সাইটের নিম্নসীমায় প্রোটোটাইপ ক্রেডিট, হেক্টরপ্রতি tCO2e-তে, যদি বন প্রকাশিত অঞ্চলভিত্তিক রেখা ধরে বাড়ে আর কাটা বা নষ্ট না হয়।",
  "{site}, stand age {age} years, {withheld} withheld":
    "{site}, বনের বয়স {age} বছর, {withheld} বাদ রাখা",
  "About {added} tCO2e per hectare more in {years} years.":
    "{years} বছরে হেক্টরপ্রতি প্রায় {added} tCO2e বেশি।",
  "* Held at the last age the growth curve covers.":
    "* বৃদ্ধির রেখা যে শেষ বয়স পর্যন্ত আছে সেখানে ধরে রাখা।",
  "This is not a promise. A credit for growth is issued only after the plot is measured again and checked.":
    "এটা প্রতিশ্রুতি নয়। বৃদ্ধির ক্রেডিট ইস্যু হয় কেবল প্লট আবার মাপা আর যাচাই হওয়ার পরে।",
  "How this is worked out": "এটা কীভাবে হিসাব হয়",
  "What my plot could give in 20 years": "২০ বছরে আমার প্লট কত দিতে পারে",
  "See this plot over time in the plot twin": "প্লটের ডিজিটাল রূপে এই প্লটকে সময়ের সঙ্গে দেখুন",
  "Print or save as PDF": "প্রিন্ট বা PDF হিসেবে রাখুন",
};
