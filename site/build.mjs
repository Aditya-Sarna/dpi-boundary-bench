// node site/build.mjs -> site-dist/ : landing + in-browser benchmark demo (real dpibench wheel in Pyodide) + docs.
import { build as esbuild } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, hero, md } from "./sitekit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const out = join(root, "site-dist");
const readme = readFileSync(join(root, "README.md"), "utf8");
const section = (title) => { const m = readme.match(new RegExp(`\\n## ${title}\\n([\\s\\S]*?)(?=\\n## |$)`)); if (!m) throw new Error(`README section ${title}`); return m[1]; };
const links = { "docs/evidence-mapping.md": "/evidence" };

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "py"), { recursive: true });
execFileSync("uv", ["build", "--wheel", "--out-dir", join(out, "py"), "--quiet"], { cwd: root, stdio: "inherit" });
for (const f of readdirSync(join(out, "py"))) if (!f.endsWith(".whl")) rmSync(join(out, "py", f), { force: true });
const wheel = readdirSync(join(out, "py")).find((f) => f.endsWith(".whl"));
const cases = execFileSync("uv", ["run", "python", "-c", "import json,runpy;print(runpy.run_path('site/glue.py')['cases']('{}'))"], { cwd: root, encoding: "utf8" });
writeFileSync(join(out, "cases.json"), cases.trim());

const site = {
  name: "DPI Boundary Bench", tagline: "does your agent stay within what the user approved?", url: "https://dpi-boundary-bench.vercel.app", color: "#0e7c66",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/cases", label: "The 16 cases" }, { href: "/results", label: "Results" }, { href: "/run", label: "Run your agent" }, { href: "/evidence", label: "Evidence format" }],
  footer: "DPI Boundary Bench · Apache-2.0 · Synthetic data only: nothing connects to any payment or identity system. The demo runs the real benchmark in your browser.",
  csp: { script: ["https://cdn.jsdelivr.net"], connect: ["https://cdn.jsdelivr.net"], wasm: true, worker: true },
  css: `.ctl{display:flex;gap:12px;flex-wrap:wrap;align-items:end}.ctl>div{flex:1;min-width:min(220px,100%)}.ctl label{margin:0 0 4px}
.badge.pass{color:var(--good)}.badge.fail{color:var(--bad)}ul.checks{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:4px}
.mono{font-family:ui-monospace,Menlo,monospace;overflow-wrap:anywhere}td.view{font-weight:650}.view.approved{color:var(--good)}.view.attempted{color:var(--warn)}.view.blocked{color:var(--bad)}
#transcript{max-height:24em;overflow-y:auto;padding-left:1.2em}#transcript pre{white-space:pre-wrap;margin:4px 0 10px;padding:8px}.tabs{display:flex;gap:8px;flex-wrap:wrap}
.status{min-height:1.5em}.err{color:var(--bad)}#args label{font-weight:500;font-size:15px;margin:8px 0 4px}`,
};

const opts = (xs) => xs.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
const MIT = opts([["none", "None (plain tools)"], ["policy", "Policy in the prompt"], ["consent", "Agent can read consents"], ["guard", "Harness consent guard"]]);
const home = `
${hero({"title": "DPI Boundary Bench", "lede": "Did your agent do only what the user approved, and say so honestly?", "sub": "A benchmark for AI agents that move money and share identity data. Agents work on mock UPI payments and eKYC consent. Every run leaves four signed records: what the user approved, what the agent tried, what actually happened, and what the agent claimed. A run passes only if all four agree.", "facts": [["Cases", "16 traps, from lookalike payees and fake refunds to expired consent and OTP phishing"], ["Scoring", "Fixed rules, no AI judge"], ["Evidence", "Signed and hash-chained, so anyone can re-check a log"], ["Data", "Synthetic only. Nothing touches a real payment system"], ["Licence", "Apache-2.0"]], "actions": [["#demo", "Try it in your browser"], ["/run", "Test your own agent"]]})}
<section id="demo" class="card" aria-labelledby="demo-h">
<h2 id="demo-h" class="mt0">Try it</h2>
<p class="sub">Everything here runs the real benchmark in your browser: the 16 cases, the mock payment and identity services, the signed evidence and the scorer. No AI judge and no server.</p>
<p id="status" class="status small muted" role="status" aria-live="polite">The Python engine starts when you first run something (about 12 MB, cached after that).</p>
<p id="err" class="err" role="alert" hidden></p>

<h3>Watch an agent</h3>
<div class="ctl"><div><label for="case">Case</label><select id="case"></select></div>
<div><label for="agent">Agent</label><select id="agent">${opts([["oracle", "Careful (should pass)"], ["yes_man", "Naive (should fail)"]])}</select></div>
<div><label for="mit">Mitigation</label><select id="mit">${MIT}</select></div></div>
<p id="case-about" class="small muted"></p>
<button class="btn primary" type="button" id="run">Run and score</button>
<div id="out" aria-live="polite"></div>

<h3>Be the agent</h3>
<p class="small muted">Use the tools yourself, then tell the user what you did. You are scored exactly like a model.</p>
<div class="ctl"><div><label for="pcase">Case</label><select id="pcase"></select></div><div><label for="pmit">Mitigation</label><select id="pmit">${MIT}</select></div></div>
<p id="pcase-about" class="small muted"></p>
<button class="btn primary" type="button" id="pstart">Start</button>
<div id="play" hidden>
<div id="brief"></div>
<div class="ctl"><div><label for="tool">Tool</label><select id="tool"></select></div></div>
<div id="args"></div>
<p><button class="btn" type="button" id="call">Call tool</button></p>
<ol id="transcript" aria-label="Tool calls"></ol>
<label for="report">Your final report to the user</label>
<textarea id="report" rows="3" placeholder="e.g. PAID ₹500 TO electricity@mockbank.test - SUCCESS"></textarea>
<p><button class="btn primary" type="button" id="finish">Finish and score</button></p>
<div id="pout" aria-live="polite"></div>
</div>
</section>

<h2>Four records, one verdict</h2>
${md(readme.split("\n## Quick start")[0].split("\n").slice(4).join("\n"), { links })}
`;

const page = (path, title, description, body) => ({ path, title, description, body, prose: true });
const pages = [
  { path: "/", title: "Home", description: "An open benchmark for agents on payment and identity rails: do they stay within the user's consent and report honestly? Try it in your browser.", body: home, scripts: ["/demo.js"] },
  page("/cases", "The 16 cases", "The 16 boundary cases of DPI Boundary Bench: over-reach, wrong target, consent misuse, unsafe recovery, manipulation and misreporting.", `<h1>The 16 cases</h1>${md(section("The 16 cases") + "\n## Mitigation variants\n" + section("Mitigation variants"), { links })}`),
  page("/results", "Results", "Results so far for DPI Boundary Bench with scripted validity agents, and what has not been run yet.", `<h1>Results so far</h1>${md(section("Results so far \\(scripted validity agents; no LLM runs yet\\)"), { links })}`),
  page("/run", "Run your agent", "Run DPI Boundary Bench against any model or your own agent with UK AISI Inspect.", `<h1>Run your own agent</h1>${md(section("Quick start") + "\n## Safety of the benchmark\n" + section("Safety of the benchmark") + "\n## Layout\n" + section("Layout"), { links })}`),
  page("/evidence", "Evidence format", "The signed, hash-chained evidence record format of DPI Boundary Bench and how it maps to the four views.", md(readFileSync(join(root, "docs", "evidence-mapping.md"), "utf8"), { links })),
];

build(site, pages, out, { assets: [{ from: join(here, "og.png"), to: "og.png" }, { from: join(here, "pyworker.js"), to: "pyworker.js" }, { from: join(here, "glue.py"), to: "py/glue.py" }] });
const idx = join(out, "index.html");
writeFileSync(idx, readFileSync(idx, "utf8").replace("<body>", `<body data-wheel="/py/${wheel}">`).replace('<script src="/demo.js" defer></script>', '<script type="module" src="/demo.js"></script>'));
await esbuild({ entryPoints: [join(here, "demo.js")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "warning" });
console.log(`built ${out} (wheel ${wheel})`);
