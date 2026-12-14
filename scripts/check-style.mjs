// Scans tracked text files for content the project does not allow:
// long dashes, emoji, tool or model names, attribution lines and placeholder text.
// Patterns are assembled from pieces so this file does not match its own rules.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const EN_DASH = String.fromCodePoint(0x2013);
const EM_DASH = String.fromCodePoint(0x2014);
const MID_DOT = String.fromCodePoint(0xb7);
// The product was renamed to C6·BD. Lower case internal keys (cookie names) are not matched.
const oldName = new RegExp(`C6[${MID_DOT}. -]?7${"1"}|C6${"71-"}`);
const names = [
  ["cla", "ude"],
  ["anthr", "opic"],
  ["open", "ai"],
  ["cop", "ilot"],
  ["chat", "gpt"],
  ["code", "x"],
].map((parts) => parts.join(""));

const attribution = new RegExp(
  [["co", "authored", "by"].join("-"), `${"generated"} (with|by)`].join("|"),
  "i",
);

const rules = [
  { name: "long dash", test: (line) => line.includes(EN_DASH) || line.includes(EM_DASH) },
  { name: "emoji", test: (line) => /\p{Extended_Pictographic}/u.test(line) },
  {
    name: "tool or model name",
    test: (line) => new RegExp(`\\b(${names.join("|")})\\b`, "i").test(line),
  },
  {
    name: "attribution line",
    test: (line) => attribution.test(line),
  },
  { name: "old product name", test: (line) => oldName.test(line) },
  { name: "placeholder text", test: (line) => /lorem ipsum|\bTODO: fill in\b/i.test(line) },
];

// This file is skipped because its rule patterns would match themselves.
const skip =
  /(^|\/)(package-lock\.json|check-style\.mjs|.*\.(png|jpe?g|gif|webp|avif|ico|woff2?|pdf|mp4|pptx))$/i;
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter((file) => file !== "" && !skip.test(file));

let problems = 0;
for (const file of files) {
  const text = readFileSync(file, "utf8");
  // A binary file read as text gives random matches.
  if (text.includes("\0")) continue;
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const rule of rules) {
      if (rule.test(line)) {
        problems += 1;
        console.error(`${file}:${String(i + 1)}: ${rule.name}`);
      }
    }
  });
}

if (problems > 0) {
  console.error(`\n${String(problems)} style problem(s) found.`);
  process.exit(1);
}
console.log(`Style check passed on ${String(files.length)} files.`);
