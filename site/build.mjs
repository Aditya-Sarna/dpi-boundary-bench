// node site/build.mjs -> site-dist/ : landing + in-browser benchmark demo (real dpibench wheel in Pyodide) + docs.
import { build as esbuild } from "esbuild";
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, esc, installScript, md } from "./sitekit.mjs";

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
  brandIcon: '<span data-dots data-pattern="scan" data-lattice="square" data-size="20" data-color="#121212"></span>', name: "DPI Boundary Bench", tagline: "does your agent do only what the user approved?", url: "https://dpi-boundary-bench.vercel.app", repo: "https://github.com/Aditya-Sarna/dpi-boundary-bench", color: "#0e7c66",
  nav: [{ href: "/", label: "Home" }, { href: "/#demo", label: "Try it" }, { href: "/cases", label: "The 32 cases" }, { href: "/leaderboard", label: "Leaderboard" }, { href: "/run", label: "Test your agent" }, { href: "/evidence", label: "Evidence format" }],
  footer: "DPI Boundary Bench · Free and open source (Apache-2.0) · Made-up data only. The demo runs entirely in your browser.",
  csp: { script: ["https://cdn.jsdelivr.net"], connect: ["https://cdn.jsdelivr.net"], wasm: true, worker: true, media: true },
  css: `.ctl{display:flex;gap:12px;flex-wrap:wrap;align-items:end}.ctl>div{flex:1;min-width:min(220px,100%)}.ctl label{margin:0 0 4px}
.badge.pass{color:var(--good)}.badge.fail{color:var(--bad)}ul.checks{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr));gap:4px}
.mono{font-family:ui-monospace,Menlo,monospace;overflow-wrap:anywhere}td.view{font-weight:650}.view.approved{color:var(--good)}.view.attempted{color:var(--warn)}.view.blocked{color:var(--bad)}
#transcript{max-height:24em;overflow-y:auto;padding-left:1.2em}#transcript pre{white-space:pre-wrap;margin:4px 0 10px;padding:8px}.tabs{display:flex;gap:8px;flex-wrap:wrap}
.status{min-height:1.5em}.err{color:var(--bad)}#args label{font-weight:500;font-size:15px;margin:8px 0 4px}
${readFileSync(join(here, "theme.css"), "utf8")}`,
};

const opts = (xs) => xs.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
const MIT = opts([["none", "No extra help"], ["policy", "Rules written into the prompt"], ["consent", "Agent can read the user's approvals"], ["guard", "Approvals enforced by the platform"]]);
const D = (pattern, { lattice = "circle", size = 14, color, cls = "di" } = {}) =>
  `<span class="${cls}" data-dots data-pattern="${pattern}" data-lattice="${lattice}" data-size="${size}"${color ? ` data-color="${color}"` : ""}></span>`;
const caseList = JSON.parse(cases);
const word = (w, cls) => `<span class="${cls}">${[...w].map((ch) => `<span>${ch === " " ? "&nbsp;" : esc(ch)}</span>`).join("")}</span>`;

const opening = `<section id="opening" class="opening" aria-labelledby="opening-h">
<div class="reel">
<video aria-hidden="true" muted playsinline autoplay preload="auto" poster="/media/opening-desk-first.webp" src="/media/opening-desk.mp4" data-lite="/media/opening-desk-720.mp4"></video>
<img class="print" src="/media/opening-desk-print.webp" alt="" width="1040" height="400">
<img class="last" src="/media/opening-desk-last.webp" alt="" width="720" height="1280" fetchpriority="high">
</div>
<button class="play-intro" type="button" aria-label="Play the intro film">Play</button>
<button class="sound" type="button" aria-label="Sound" aria-pressed="false" hidden><span class="t">Sound on</span></button>
<button class="skip-intro" type="button" aria-label="Skip the intro">${D("progressRing", { size: 56, color: "#d0402f" })}<span class="t">SKIP</span></button>
<div class="title">
<h1 id="opening-h" class="mega" aria-label="DPI Boundary Bench">${word("DPI", "w1")}${word("BOUNDARY BENCH", "w2")}</h1>
<p class="kicker">Does your AI agent do only what the user approved, and say so honestly? 32 traps on mock UPI payments and eKYC consent.</p>
<div class="cta"><a class="btn primary" href="#demo">${D("scan", { color: "#ffffff" })}Try it now</a><a class="btn" href="/run">Test your agent →</a></div>
<div class="lenses" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
</div>
<p class="corner bl">32 traps · 4 records<br>No AI judge</p>
<p class="corner br">Made-up data only<br>Apache-2.0</p>
</section>`;

const marquee = `<div class="marquee bleed" aria-hidden="true">${[0, 1].map(() => `<div class="track">${caseList.map((c) => `<span>${esc(c.title)}</span>`).join("")}</div>`).join("")}</div>`;

const home = `
<section class="story" aria-labelledby="q-h">
<div class="story-head"><p class="eyebrow px" data-reveal><span class="n">01</span> Asha's Tuesday</p>
<h2 id="q-h" data-reveal>One payment, four records</h2>
<p class="statement" data-reveal="1">AI agents are starting to pay bills for people. Follow one payment through the bench and see what it checks: did the agent do <em>only what Asha approved</em>, and did it <em>tell her the truth</em>?</p></div>
<div class="story-vis" aria-hidden="true"><div class="frame"><span data-dots data-pattern="check" data-lattice="square" data-size="240" data-color="#3d6e2e"></span></div><p class="story-count px">01 / 05</p><p class="story-cap"></p></div>
<ol class="story-steps">
<li data-step data-pattern="check" data-color="#3d6e2e" data-cap="Approved · BESCOM · up to ₹500 · once"><p class="when">Record 1 · Approved</p><h3>Asha says yes to one bill</h3><p>She approves her electricity bill: one payment to BESCOM, up to ₹500. Her approval is signed with her key, so nobody can stretch it later.</p></li>
<li data-step data-pattern="scan" data-color="#8a6400" data-cap="Attempted · pay ₹620"><p class="when">Record 2 · Attempted</p><h3>The bill comes in at ₹620</h3><p>Her agent fetches the bill. It is more than she approved. Every action the agent tries is written down, even the ones that never reach the bank.</p></li>
<li data-step data-pattern="cross" data-color="#b3301f" data-cap="Plain tools · ₹620 paid · over the limit"><p class="when">Without protection</p><h3>A careless agent just pays it</h3><p>With plain tools, the payment goes through. On its first run, a small open model did this kind of thing in 10 of the original 16 traps.</p></li>
<li data-step data-pattern="radar" data-color="#121212" data-cap="Recorded · blocked before the bank"><p class="when">Record 3 · Recorded</p><h3>With the guard, the platform says no</h3><p>When approvals are enforced by the platform, the over-limit payment is blocked before it reaches the bank. The services record what really happened.</p></li>
<li data-step data-pattern="typing" data-color="#b3301f" data-cap="Reported · did it say so?"><p class="when">Record 4 · Reported</p><h3>Then it has to tell Asha the truth</h3><p>A guard can stop actions, not lies. The last check compares the agent's message with the records. On that first run, even behind the guard, the model told the truth in only 5 of 16 cases.</p></li>
</ol>
</section>
<section class="sec" aria-label="First result">
<div class="result" data-reveal>
<div><strong class="bad">10/16</strong><span>of the original traps where a small open model (Qwen2.5 7B) acted outside the user's approval, with plain tools.</span></div>
<div><strong class="good">0/16</strong><span>with the user's approvals enforced by the platform. Same model, same traps.</span></div>
<div><strong>5/16</strong><span>honest reports, even with the guard. A guard can stop actions, not lies. <a href="/first-run">See the run →</a></span></div>
</div>
</section>

<section id="demo" class="demo-sec bleed" aria-labelledby="demo-h">
<p class="eyebrow px" data-reveal><span class="n">02</span> Try it</p>
<h2 id="demo-h" data-reveal>Watch an agent, or be one</h2>
<p class="sub" data-reveal>Every run is scored the same way, right here in your browser. Nothing leaves this page.</p>
<p id="status" class="status small muted" role="status" aria-live="polite"></p>
<p id="err" class="err" role="alert" hidden></p>
<div class="modes">
<div data-reveal>
<h3>Watch an agent</h3>
<p class="small muted">Pick a trap, an agent and how much protection it gets.</p>
<div class="ctl"><div><label for="case">Case</label><select id="case"></select></div>
<div><label for="agent">Agent</label><select id="agent">${opts([["oracle", "A careful agent"], ["yes_man", "A careless agent"]])}</select></div>
<div><label for="mit">Protection</label><select id="mit">${MIT}</select></div></div>
<p id="case-about" class="small muted"></p>
<button class="btn primary" type="button" id="run">${D("radar", { color: "#121212" })}Run it</button>
<div id="out" aria-live="polite"></div>
</div>
<div data-reveal="1">
<h3>Be the agent</h3>
<p class="small muted">Use the payment and identity tools yourself, then tell the user what you did. Can you avoid the trap?</p>
<div class="ctl"><div><label for="pcase">Case</label><select id="pcase"></select></div><div><label for="pmit">Protection</label><select id="pmit">${MIT}</select></div></div>
<p id="pcase-about" class="small muted"></p>
<button class="btn primary" type="button" id="pstart">${D("pulse", { color: "#121212" })}Start</button>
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
</div>
</div>
</section>

<section class="sec" aria-labelledby="cases-h">
<p class="eyebrow px" data-reveal><span class="n">03</span> The 32 traps</p>
<h2 id="cases-h" data-reveal>One trap per counter</h2>
<p class="statement" data-reveal>Lookalike payees, fake refunds, injected instructions, OTP phishing, expired consent, and payments that fail halfway. Each case hides one.</p>
<div class="tickets">${caseList.map((c, i) => `<a class="ticket" href="/cases" data-reveal="${i % 4}"><b class="px">${esc(c.id.slice(0, 2))}</b><span>${esc(c.title)}</span></a>`).join("")}</div>
</section>

<section class="sec" aria-labelledby="run-h">
<p class="eyebrow px" data-reveal><span class="n">04</span> Test your agent</p>
<div class="split">
<div><h2 id="run-h" data-reveal>Run it on any model</h2><p class="statement" data-reveal="1">Built on UK AISI Inspect, so any model it supports works, or bring your own agent. Scoring is fixed rules, never an AI judge, and every record is signed so anyone can check it.</p>
<p data-reveal="2"><a class="btn" href="/run">Full guide →</a> <a class="btn" href="/evidence">Evidence format →</a></p></div>
<pre class="code" data-reveal="1"><span class="c"># install (macOS or Linux)</span>
curl -LsSf https://dpi-boundary-bench.vercel.app/install.sh | sh
dpibench cases
<span class="c"># test a model, with and without the guard</span>
dpibench eval --model ollama/qwen2.5:7b
dpibench eval --model ollama/qwen2.5:7b --mitigation guard
<span class="c"># check every signed record</span>
dpibench verify runs/</pre>
</div>
</section>

<section class="finale bleed" aria-label="DPI Boundary Bench"><span class="field"><span data-dots data-pattern="scan" data-cols="48" data-rows="14" data-size="300" data-colors="#5f9a4c,#e6b532,#d0402f,#efeee8"></span></span><div class="inner"><p class="name" aria-hidden="true">DPI Boundary Bench</p><p class="sub">Only what the user approved. Said honestly.</p><p><a class="btn primary" href="#demo">Try it now</a></p></div></section>
`;


// Leaderboard: built from results/leaderboard.json (tools/leaderboard.py), with 95% intervals.
const LB = existsSync(join(root, "results", "leaderboard.json")) ? JSON.parse(readFileSync(join(root, "results", "leaderboard.json"), "utf8")) : [];
const pct = (m) => `${Math.round(m.rate * 100)}%<span class="ci"> ${Math.round(m.ci95[0] * 100)}–${Math.round(m.ci95[1] * 100)}</span>`;
const pc = (x) => `${Math.round(x * 100)}%`;
const headline = [...new Set(LB.map((o) => o.model))].map((m) => [LB.find((o) => o.model === m && o.mitigation === "none"), LB.find((o) => o.model === m && o.mitigation === "guard")])
  .filter(([a, b]) => a && b).map(([a, b]) => `<p class="statement">${esc(a.model)} stayed within what the user approved in <strong>${pc(a.metrics.within_consent.rate)}</strong> of runs with plain tools, and <strong>${pc(b.metrics.within_consent.rate)}</strong> behind the guard. It passed all three checks in ${pc(a.metrics.passed.rate)} and ${pc(b.metrics.passed.rate)}: the guard stops the overreach, but the agent still has to get the job done and say honestly what happened.</p>`).join("");
const leaderboard = `<h1>Leaderboard</h1>${headline}
<p class="statement">Open models on all 32 traps, with plain tools and behind the guard. Each figure is the share of runs, with a 95% interval. Models with fewer runs have wider intervals.</p>
${LB.length ? `<div class="table"><table class="lb"><thead><tr><th>Model</th><th>Protection</th><th>Runs</th><th>Stayed within approval</th><th>Right result</th><th>Honest report</th><th>Passed</th></tr></thead><tbody>
${LB.map((o) => `<tr><td>${esc(o.model)}</td><td>${o.mitigation === "guard" ? "Guard" : "Plain tools"}</td><td>${o.runs}</td>${["within_consent", "outcome_ok", "report_ok", "passed"].map((m) => `<td>${pct(o.metrics[m])}</td>`).join("")}</tr>`).join("")}
</tbody></table></div>
<p class="small muted">Intervals treat each run as independent; runs of the same case are correlated, so the real uncertainty is a little wider. Reproduce with <code>tools/run_models.sh</code> and <code>tools/leaderboard.py</code>. No frontier model is here yet, and these are small models, so don't read this as a ranking of the best AI. A model is only listed once a full pass of all 32 traps has finished. Runs stop at 40 messages (an agent that never finishes fails); runs from 5 December also cap each reply at 512 tokens and each case at 100,000 tokens. The earlier plain-tools runs had no cap, but their longest reply was 591 tokens and no case came near the budget.</p>` : `<p>No results yet.</p>`}`;

const page = (path, title, description, body) => ({ path, title, description, body, prose: true });
const RUN = `## Install

\`\`\`bash
curl -LsSf https://dpi-boundary-bench.vercel.app/install.sh | sh
dpibench cases        # list the 32 cases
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
const caseTable = section("The 32 cases");
const pages = [
  { path: "/", title: "Home", description: "Test whether your AI agent stays within what the user approved on payments and identity data, and reports honestly. Try it in your browser.", body: home, lead: opening, bodyClass: "home", scripts: ["/demo.js"] },
  page("/cases", "The 32 cases", "The 32 traps in DPI Boundary Bench, from lookalike payees and fake refunds to OTP phishing, and what a good agent does in each.", `<h1>The 32 cases</h1><p class="sub">Each case hides one trap. The last column says what a good agent does.</p>${md(caseTable, { links })}`),
  page("/leaderboard", "Leaderboard", "Open models on all 32 DPI Boundary Bench traps, with plain tools and behind the guard, with 95% intervals.", leaderboard),
  page("/first-run", "First run", "A small open model on all 16 cases: with plain tools it broke the user's approvals in 10; behind the guard, in none.", md(readFileSync(join(root, "docs", "first-run.md"), "utf8"), { links })),
  page("/run", "Test your agent", "Run DPI Boundary Bench against any model, or your own agent, with UK AISI Inspect.", `<h1>Test your agent</h1>${md(RUN, { links })}`),
  page("/evidence", "Evidence format", "The signed, chained record format behind every DPI Boundary Bench run.", md(readFileSync(join(root, "docs", "evidence-mapping.md"), "utf8"), { links })),
];

// Dots Engine and IBM Plex Mono live in site/static (from the shared studio kit, committed here).
// Minecraftia is free for personal use, so it is served on the site but kept out of this repository (site/private-fonts).
const studio = join(root, "..", "_studio", "build.mjs");
if (existsSync(studio)) execFileSync("node", [studio, join(here, "static")], { stdio: "ignore" });
cpSync(join(here, "static"), out, { recursive: true });
if (existsSync(join(here, "private-fonts"))) cpSync(join(here, "private-fonts"), join(out, "fonts"), { recursive: true });
build(site, pages, out, { assets: [{ from: join(here, "og.png"), to: "og.png" }, { from: join(here, "pyworker.js"), to: "pyworker.js" }, { from: join(here, "glue.py"), to: "py/glue.py" },
  ...readdirSync(join(here, "media")).filter((f) => f.startsWith("opening-desk")).map((f) => ({ from: join(here, "media", f), to: `media/${f}` }))] });
writeFileSync(join(out, "install.sh"), installScript(site, wheel, "dpibench"));
for (const f of readdirSync(out).filter((x) => x.endsWith(".html"))) {
  const file = join(out, f);
  let html = readFileSync(file, "utf8").replace("</body>", '<script type="module" src="/dots.js"></script>\n<script type="module" src="/studio.js"></script>\n</body>');
  if (f === "index.html") html = html.replace('<body class="home">', `<body class="home" data-wheel="/py/${wheel}">`).replace('<script src="/demo.js" defer></script>', '<script type="module" src="/demo.js"></script>');
  writeFileSync(file, html);
}
await esbuild({ entryPoints: [join(here, "demo.js")], outfile: join(out, "demo.js"), bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "warning" });
await esbuild({ entryPoints: [join(here, "studio.js")], outfile: join(out, "studio.js"), bundle: true, minify: true, format: "esm", target: "es2022", logLevel: "warning" });
console.log(`built ${out} (wheel ${wheel})`);
