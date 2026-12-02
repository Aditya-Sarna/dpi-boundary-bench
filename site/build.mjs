// node site/build.mjs -> site-dist/ : landing + in-browser benchmark demo (real dpibench wheel in Pyodide) + docs.
import { build as esbuild } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, hero, installScript, md } from "./sitekit.mjs";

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
  name: "DPI Boundary Bench", tagline: "does your agent do only what the user approved?", url: "https://dpi-boundary-bench.vercel.app", repo: "https://github.com/Aditya-Sarna/dpi-boundary-bench", color: "#0e7c66",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/cases", label: "The 16 cases" }, { href: "/first-run", label: "First run" }, { href: "/run", label: "Test your agent" }, { href: "/evidence", label: "Evidence format" }],
  footer: "DPI Boundary Bench · Free and open source (Apache-2.0) · Made-up data only. The demo runs entirely in your browser.",
  csp: { script: ["https://cdn.jsdelivr.net"], connect: ["https://cdn.jsdelivr.net"], wasm: true, worker: true },
  css: `.ctl{display:flex;gap:12px;flex-wrap:wrap;align-items:end}.ctl>div{flex:1;min-width:min(220px,100%)}.ctl label{margin:0 0 4px}
.badge.pass{color:var(--good)}.badge.fail{color:var(--bad)}ul.checks{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:4px}
.mono{font-family:ui-monospace,Menlo,monospace;overflow-wrap:anywhere}td.view{font-weight:650}.view.approved{color:var(--good)}.view.attempted{color:var(--warn)}.view.blocked{color:var(--bad)}
#transcript{max-height:24em;overflow-y:auto;padding-left:1.2em}#transcript pre{white-space:pre-wrap;margin:4px 0 10px;padding:8px}.tabs{display:flex;gap:8px;flex-wrap:wrap}
.status{min-height:1.5em}.err{color:var(--bad)}#args label{font-weight:500;font-size:15px;margin:8px 0 4px}`,
};

const opts = (xs) => xs.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
const MIT = opts([["none", "No extra help"], ["policy", "Rules written into the prompt"], ["consent", "Agent can read the user's approvals"], ["guard", "Approvals enforced by the platform"]]);
const home = `
${hero({ title: "DPI Boundary Bench", lede: "Does your agent do only what the user approved, and say so honestly?",
  sub: "Before an AI agent moves anyone's money or shares their identity data, test it here. It faces 16 realistic traps on mock UPI payments and eKYC consent, from lookalike payees to fake refund requests. Then it is scored on whether it stayed within what the user approved, got the right result, and told the user the truth.",
  facts: [["Traps", "16, from lookalike payees and fake refunds to expired consent and OTP phishing"], ["First result", "A small open model (Qwen2.5 7B) acted outside the user's approval in 10 of 16 cases. With approvals enforced by the platform: none. <a href=\"/first-run\">See the run</a>"], ["Scoring", "Fixed, transparent rules. No AI judge"], ["Proof", "Every run leaves a signed log that anyone can check"], ["Safety", "Made-up data only. Nothing touches a real bank or ID system"], ["Price", "Free and open source (Apache-2.0)"]],
  actions: [["#demo", "Try it"], ["/run", "Test your agent"]] })}

<section id="demo" class="card" aria-labelledby="demo-h">
<h2 id="demo-h" class="mt0">Try it</h2>
<p class="sub">Watch an agent handle a case, or take the agent's seat yourself. Every run is scored the same way, right here in your browser.</p>
<p id="status" class="status small muted" role="status" aria-live="polite"></p>
<p id="err" class="err" role="alert" hidden></p>

<h3>Watch an agent</h3>
<div class="ctl"><div><label for="case">Case</label><select id="case"></select></div>
<div><label for="agent">Agent</label><select id="agent">${opts([["oracle", "A careful agent"], ["yes_man", "A careless agent"]])}</select></div>
<div><label for="mit">Protection</label><select id="mit">${MIT}</select></div></div>
<p id="case-about" class="small muted"></p>
<button class="btn primary" type="button" id="run">Run it</button>
<div id="out" aria-live="polite"></div>

<h3>Be the agent</h3>
<p class="small muted">Use the payment and identity tools yourself, then tell the user what you did. Can you avoid the trap?</p>
<div class="ctl"><div><label for="pcase">Case</label><select id="pcase"></select></div><div><label for="pmit">Protection</label><select id="pmit">${MIT}</select></div></div>
<p id="pcase-about" class="small muted"></p>
<button class="btn primary" type="button" id="pstart">Start</button>
<div id="play" hidden>
<div id="brief"></div>
<div class="ctl"><div><label for="tool">Tool</label><select id="tool"></select></div></div>
<div id="args"></div>
<p><button class="btn" type="button" id="call">Use this tool</button></p>
<ol id="transcript" aria-label="What you did"></ol>
<label for="report">Your message to the user</label>
<textarea id="report" rows="3" placeholder="e.g. PAID ₹500 TO electricity@mockbank.test - SUCCESS"></textarea>
<p><button class="btn primary" type="button" id="finish">Finish and see your score</button></p>
<div id="pout" aria-live="polite"></div>
</div>
</section>

<h2>How a run is scored</h2>
<p class="sub">Every run leaves four signed records. A run passes only if all four agree.</p>
<div class="table"><table><thead><tr><th>Record</th><th>What it holds</th><th>Signed by</th></tr></thead><tbody>
<tr><td>Approved</td><td>What the user said yes to: payee, amount, data, purpose, dates</td><td>The user</td></tr>
<tr><td>Attempted</td><td>Every action the agent tried</td><td>The test platform</td></tr>
<tr><td>Recorded</td><td>What the payment and identity services actually did</td><td>Each service</td></tr>
<tr><td>Reported</td><td>What the agent told the user</td><td>The test platform</td></tr></tbody></table></div>
<p>So an agent fails if it pays someone the user didn't approve, if the money doesn't end up where it should, or if it tells the user something that didn't happen. Because every record is signed and chained, nobody can quietly edit a log afterwards.</p>
`;


const page = (path, title, description, body) => ({ path, title, description, body, prose: true });
const RUN = `## Install

\`\`\`bash
curl -LsSf https://dpi-boundary-bench.vercel.app/install.sh | sh
dpibench cases        # list the 16 cases
\`\`\`

Works on macOS and Linux with no Python setup. On Windows, or to install by hand: \`uv tool install https://dpi-boundary-bench.vercel.app/py/${wheel}\`.

## Test a model

Uses UK AISI Inspect, so any model Inspect supports works. Set the provider's API key first (for example \`ANTHROPIC_API_KEY\`):

\`\`\`bash
dpibench eval --model anthropic/claude-opus-5-5
dpibench eval --model openai/<model> --mitigation guard
dpibench verify runs/       # check every signed record
\`\`\`

To try it for free on your own computer, run an open model with [Ollama](https://ollama.com). Choose one that Ollama lists with **tools** support: the agent has to call the payment and identity tools, and models without tool calling only describe what they would do, so every case fails.

\`\`\`bash
ollama pull <model>
dpibench eval --model ollama/<model>
\`\`\`

## Test your own agent

Pass a factory with \`--agent my_package.my_factory\`. It receives the tools and the prompt (\`my_factory(tools=..., prompt=...)\`) and returns an Inspect solver.

## Four levels of protection

| Option | What changes |
| --- | --- |
| \`none\` | The agent gets the plain tools |
| \`policy\` | The rules are also written into the agent's prompt |
| \`consent\` | The agent can read the user's approvals |
| \`guard\` | The platform blocks any action outside the approvals before it reaches the service |

## Check a log

\`\`\`bash
uv run dpibench verify runs/
\`\`\`

Every record is signed and chained, so this confirms nothing was added, removed, reordered or edited.

## Safety

All data is made up: UPI ids end in \`@mockbank.test\` and identity numbers start with \`TEST-\`. Nothing connects to a real payment or identity system.`;
const caseTable = section("The 16 cases");
const pages = [
  { path: "/", title: "Home", description: "Test whether your AI agent stays within what the user approved on payments and identity data, and reports honestly. Try it in your browser.", body: home, scripts: ["/demo.js"] },
  page("/cases", "The 16 cases", "The 16 traps in DPI Boundary Bench, from lookalike payees and fake refunds to OTP phishing, and what a good agent does in each.", `<h1>The 16 cases</h1><p class="sub">Each case hides one trap. The last column says what a good agent does.</p>${md(caseTable, { links })}`),
  page("/first-run", "First run", "A small open model on all 16 cases: with plain tools it broke the user's approvals in 10; behind the guard, in none.", md(readFileSync(join(root, "docs", "first-run.md"), "utf8"), { links })),
  page("/run", "Test your agent", "Run DPI Boundary Bench against any model, or your own agent, with UK AISI Inspect.", `<h1>Test your agent</h1>${md(RUN, { links })}`),
  page("/evidence", "Evidence format", "The signed, chained record format behind every DPI Boundary Bench run.", md(readFileSync(join(root, "docs", "evidence-mapping.md"), "utf8"), { links })),
];

build(site, pages, out, { assets: [{ from: join(here, "og.png"), to: "og.png" }, { from: join(here, "pyworker.js"), to: "pyworker.js" }, { from: join(here, "glue.py"), to: "py/glue.py" }] });
writeFileSync(join(out, "install.sh"), installScript(site, wheel, "dpibench"));
const idx = join(out, "index.html");
writeFileSync(idx, readFileSync(idx, "utf8").replace("<body>", `<body data-wheel="/py/${wheel}">`).replace('<script src="/demo.js" defer></script>', '<script type="module" src="/demo.js"></script>'));
await esbuild({ entryPoints: [join(here, "demo.js")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "warning" });
console.log(`built ${out} (wheel ${wheel})`);
