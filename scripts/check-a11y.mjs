// Runs axe-core (WCAG 2.0, 2.1 and 2.2 A and AA rules) on every page of a running site through a
// headless Chrome, at desktop and phone widths. Exits 1 if any page has a violation.
//
//   node scripts/check-a11y.mjs [base url]      default http://localhost:3055
//   CHROME=<path to chrome>                      when Chrome is not at the usual place
//
// Start the built site first, without a database: DATABASE_URL="" npx next start -p 3055
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const base = (process.argv[2] ?? "http://localhost:3055").replace(/\/$/, "");
const PAGES = [
  "/",
  "/twin",
  "/twin/build",
  "/map",
  "/analytics",
  "/estimates",
  "/emissions",
  "/simulator",
  "/ledger",
  "/assistant",
  "/sign-in",
  "/sign-in?lang=bn&error=disabled",
  "/sign-up",
  "/forgot-password",
  "/privacy",
  "/terms",
  "/dashboard/landowner",
  "/dashboard/auditor",
  "/dashboard/registry",
  "/dashboard/regulator",
  "/dashboard/buyer",
  "/dashboard/admin",
  "/dashboard/auditor/readings",
  "/dashboard/auditor/audit",
  "/dashboard/registry/report",
];
// Pages whose controls stay disabled until the 3D scene has loaded.
const SLOW = new Set(["/twin"]);
const WIDTHS = [1400, 390];
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PORT = 9334;

const defaultChrome = {
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
}[process.platform];
const chromePath = process.env.CHROME ?? defaultChrome ?? "google-chrome";
const axeSource = await readFile(
  createRequire(import.meta.url).resolve("axe-core/axe.min.js"),
  "utf8",
);
const sleep = (ms) => new Promise((r) => globalThis.setTimeout(r, ms));

const profile = await mkdtemp(join(tmpdir(), "a11y-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${String(PORT)}`,
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    `--user-data-dir=${profile}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

let failures = 0;
try {
  let target;
  for (let i = 0; i < 40 && !target; i++) {
    await sleep(500);
    try {
      const list = await (await globalThis.fetch(`http://127.0.0.1:${String(PORT)}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      // Chrome is still starting.
    }
  }
  if (!target) throw new Error(`Chrome did not start (${chromePath}); set CHROME to its path.`);

  const ws = new globalThis.WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) pending.get(d.id)(d.result);
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      id += 1;
      pending.set(id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }))
      ?.result?.value;
  await send("Page.enable");

  for (const width of WIDTHS) {
    await send("Emulation.setDeviceMetricsOverride", {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: width < 600,
    });
    for (const path of PAGES) {
      await send("Page.navigate", { url: base + path });
      for (let i = 0; i < 90; i++) {
        await sleep(1000);
        if (
          await evaluate(`document.readyState === "complete" && !!document.querySelector("main")`)
        )
          break;
      }
      await sleep(SLOW.has(path) ? 25000 : 4000);
      await evaluate(`${axeSource}\n;0`);
      const violations = await evaluate(
        `axe.run(document, { runOnly: { type: "tag", values: ${JSON.stringify(TAGS)} }, resultTypes: ["violations"] })` +
          `.then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })))`,
      );
      const label = `${path} at ${String(width)} px`;
      if (!violations || violations.length === 0) {
        console.log(`pass  ${label}`);
        continue;
      }
      failures += violations.length;
      console.log(`FAIL  ${label}`);
      for (const v of violations) {
        console.log(
          `      ${v.id} (${v.impact}), ${String(v.nodes.length)} element(s): ${v.nodes.slice(0, 3).join(" ; ")}`,
        );
      }
    }
  }
  ws.close();
} finally {
  chrome.kill();
  await sleep(500);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}

console.log(
  failures === 0 ? "No accessibility violations found." : `${String(failures)} violation(s).`,
);
process.exit(failures === 0 ? 0 : 1);
