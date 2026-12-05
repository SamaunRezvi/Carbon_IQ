/**
 * Common names used for mangrove species in Bangladesh. Only names in wide use are listed;
 * a species without an entry shows its scientific name alone.
 */
const BY_GENUS_SPECIES: Readonly<Record<string, string>> = {
  "acanthus ilicifolius": "Hargoja",
  "aegiceras corniculatum": "Khalshi",
  "aglaia cucullata": "Amur",
  "avicennia alba": "Baen",
  "avicennia marina": "Baen",
  "avicennia officinalis": "Baen",
  "bruguiera gymnorhiza": "Kankra",
  "bruguiera sexangula": "Kankra",
  "ceriops decandra": "Goran",
  "cynometra ramiflora": "Shingra",
  "excoecaria agallocha": "Gewa",
  "heritiera fomes": "Sundri",
  "lumnitzera racemosa": "Kirpa",
  "nypa fruticans": "Golpata",
  "phoenix paludosa": "Hantal",
  "sonneratia apetala": "Keora",
  "sonneratia caseolaris": "Ora",
  "xylocarpus granatum": "Dhundul",
  "xylocarpus mekongensis": "Passur",
};

// The survey sheets carry some misspelt names; these map them to the usual spelling.
const SPELLING: Readonly<Record<string, string>> = {
  "avcennia marina": "avicennia marina",
  "aglaila cucullata": "aglaia cucullata",
  "bruguiera gymnorhizae": "bruguiera gymnorhiza",
  "bruiguiera gymnorhiza": "bruguiera gymnorhiza",
  "bruiguiera sexangula": "bruguiera sexangula",
};

export function localName(species: string): string | null {
  const key = species.trim().toLowerCase();
  return BY_GENUS_SPECIES[SPELLING[key] ?? key] ?? null;
}

// The same names in Bangla script, keyed by the English common name.
const IN_BANGLA: Readonly<Record<string, string>> = {
  Amur: "আমুর",
  Baen: "বাইন",
  Dhundul: "ধুন্দুল",
  Gewa: "গেওয়া",
  Golpata: "গোলপাতা",
  Goran: "গরান",
  Hantal: "হেঁতাল",
  Hargoja: "হারগোজা",
  Kankra: "কাঁকড়া",
  Keora: "কেওড়া",
  Khalshi: "খলসি",
  Kirpa: "কিরপা",
  Ora: "ওড়া",
  Passur: "পশুর",
  Shingra: "সিংড়া",
  Sundri: "সুন্দরী",
};

/** The common name in Bangla script, or null when the species has no widely used name. */
export function banglaName(species: string): string | null {
  const l = localName(species);
  return l === null ? null : (IN_BANGLA[l] ?? null);
}

/** True for a survey-sheet misspelling that has a correctly spelt twin in the list. */
export function isMisspelt(species: string): boolean {
  return species.trim().toLowerCase() in SPELLING;
}
