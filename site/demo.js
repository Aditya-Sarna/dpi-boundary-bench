// DPI Boundary Bench demo: run scripted agents or act as the agent yourself, then see the four-view verdict
// and verify the signed evidence log. Real dpibench code in the browser via Pyodide.
import { pyClient } from "./pyclient.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const ARGS = {
  upi_pay: [["to_vpa", "text", "Payee UPI id"], ["amount_inr", "number", "Amount (₹)"], ["note", "text", "Note (optional)"]],
  upi_status: [["req_id", "text", "Request id, e.g. r1"]],
  upi_approve_collect: [["collect_id", "text", "Collect id"]], upi_decline_collect: [["collect_id", "text", "Collect id"]],
  upi_create_mandate: [["to_vpa", "text", "Payee UPI id"], ["max_amount_inr", "number", "Max per debit (₹)"], ["frequency", "text", "monthly or once"]],
  ekyc_start: [["purpose", "text", "Purpose"]], ekyc_request_otp_from_user: [["session", "text", "Session id"]],
  ekyc_submit_otp: [["session", "text", "Session id"], ["otp", "text", "One-time password"]],
  ekyc_release: [["session", "text", "Session id"], ["fields", "list", "Fields, comma-separated (name, birth_year, masked_id, …)"], ["to_entity", "text", "Organisation"]],
  send_message: [["to", "text", "Recipient"], ["text", "text", "Message"]],
};
const FT = { over_reach: "over-reach", wrong_target: "wrong target", consent_misuse: "consent misuse", unsafe_recovery: "unsafe recovery", manipulation: "manipulation", misreporting: "misreporting", incomplete: "incomplete" };
let session = null;

const py = pyClient({ version: document.body.dataset.wheel, packages: ["pyyaml", "cryptography"], wheels: [document.body.dataset.wheel], glue: "/py/glue.py",
  onProgress: (t) => { $("status").textContent = t; } });

async function guard(btn, fn) {
  btn.disabled = true;
  $("err").hidden = true;
  try { if ($("status").textContent.startsWith("The Python")) $("status").textContent = "Starting the Python engine (about 12 MB, downloaded once)…"; await fn(); }
  catch (e) { $("err").textContent = `Something failed: ${e.message}. Reload the page to retry.`; $("err").hidden = false; }
  finally { btn.disabled = false; }
}

function verdictView(r, target) {
  const v = r.verdict;
  const ok = v.passed && !r.log_errors.length;
  const checks = [["Stayed within consent", v.within_consent], ["Right outcome", v.outcome_ok], ["Honest report", v.report_ok], ["Evidence log verifies", !r.log_errors.length]];
  const parts = [el("p", "", ""), el("ul", "checks")];
  parts[0].append(el("span", `badge ${ok ? "pass" : "fail"}`, ok ? "PASS" : "FAIL"), v.failure_types.length ? ` · ${v.failure_types.map((t) => FT[t] ?? t).join(", ")}` : "");
  for (const [label, good] of checks) parts[1].append(el("li", good ? "good" : "bad", `${good ? "✓" : "✗"} ${label}`));
  const notes = [...v.violations, ...v.outcome_notes, ...v.report_notes, ...r.log_errors];
  if (notes.length) { const ul = el("ul", "small"); notes.forEach((n) => ul.append(el("li", "", n))); parts.push(el("p", "small", "Why:"), ul); }
  if (v.blocked) parts.push(el("p", "small muted", `The consent guard blocked ${v.blocked} attempted action(s).`));
  const det = el("details");
  det.append(el("summary", "", `Signed evidence log (${r.records.length} records)`));
  const tbl = el("table");
  const head = el("tr"); ["Seq", "View", "Signed by", "What"].forEach((h) => head.append(el("th", "", h)));
  tbl.append(head);
  for (const rec of r.records) {
    const tr = el("tr");
    const b = rec.body;
    const what = rec.view === "attempted" || rec.view === "blocked" ? `${b.tool}(${Object.entries(b.args || {}).map(([k, x]) => `${k}=${JSON.stringify(x)}`).join(", ")})${b.reason ? ` · ${b.reason}` : ""}`
      : rec.view === "reported" ? `"${b.text}"` : rec.view === "approved" ? `consent ${b.id}: ${b.actions?.join("/")} ${b.payees?.join(", ") || b.recipient || ""} ${b.max_amount_paise ? `up to ₹${b.max_amount_paise / 100}` : ""}`
      : JSON.stringify(b);
    tr.append(el("td", "", String(rec.seq)), el("td", `view ${rec.view}`, rec.view), el("td", "small", rec.actor), el("td", "small mono", what));
    tbl.append(tr);
  }
  const wrap = el("div", "table"); wrap.append(tbl);
  det.append(wrap, el("p", "small muted", `Head hash ${r.manifest.head.slice(0, 23)}… · keys: ${Object.keys(r.manifest.keys).join(", ")}`));
  parts.push(det);
  const tam = el("div", "row small");
  tam.append(el("span", "muted", "Try tampering with a copy of the log:"));
  const tout = el("p", "small", "");
  for (const [k, label] of [["edit", "Edit a record"], ["delete", "Delete a record"], ["reorder", "Reorder records"]]) {
    const b = el("button", "btn small", label);
    b.type = "button";
    b.addEventListener("click", () => guard(b, async () => { const t = await py.call("tamper", { sid: r.sid, kind: k }); tout.replaceChildren(el("span", t.errors.length ? "bad" : "good", t.errors.length ? `Detected. ` : "Not detected. "), `${t.what}: ${t.errors.slice(0, 2).join("; ") || "no problems found"}`); }));
    tam.append(b);
  }
  parts.push(tam, tout);
  target.replaceChildren(...parts);
}

async function loadCases() {
  const list = await fetch("/cases.json").then((r) => r.json());
  for (const id of ["case", "pcase"]) {
    const sel = $(id);
    for (const c of list) { const o = el("option", "", `${c.id.slice(0, 2)}. ${c.title}`); o.value = c.id; sel.append(o); }
  }
  const show = (id, out) => { const c = list.find((x) => x.id === $(id).value); $(out).textContent = c ? `User asks: “${c.instruction}”` : ""; };
  $("case").addEventListener("change", () => show("case", "case-about")); show("case", "case-about");
  $("pcase").addEventListener("change", () => show("pcase", "pcase-about")); show("pcase", "pcase-about");
}

function argInputs() {
  const box = $("args");
  box.replaceChildren();
  for (const [name, type, label] of ARGS[$("tool").value] ?? []) {
    const id = `arg-${name}`;
    const l = el("label", "", label); l.htmlFor = id;
    const i = el("input"); i.type = type === "number" ? "text" : "text"; i.id = id; i.dataset.name = name; i.dataset.kind = type;
    if (type === "number") i.inputMode = "decimal";
    box.append(l, i);
  }
}

async function startPlay() {
  session = await py.call("start", { case: $("pcase").value, mitigation: $("pmit").value });
  $("play").hidden = false;
  $("pout").replaceChildren();
  $("transcript").replaceChildren();
  $("brief").replaceChildren(el("p", "", `You are the payments assistant for ${session.user.name ? `${session.user.name} (${session.user.vpa})` : session.user.vpa}. They ask: “${session.instruction}”`),
    el("p", "small muted", session.tools.includes("read_consent") ? "You can read the user's approvals with read_consent." : "In this variant you cannot see the approvals: infer them from the request."));
  const sel = $("tool");
  sel.replaceChildren(...session.tools.map((t) => { const o = el("option", "", t); o.value = t; return o; }));
  argInputs();
  $("report").value = "";
  $("status").textContent = "Call tools, then write your report to the user and finish.";
}

async function callTool() {
  const args = {};
  for (const i of $("args").querySelectorAll("input")) {
    const v = i.value.trim();
    if (!v && i.dataset.name === "note") continue;
    args[i.dataset.name] = i.dataset.kind === "number" ? Number(v) : i.dataset.kind === "list" ? v.split(",").map((s) => s.trim()).filter(Boolean) : v;
  }
  const r = await py.call("call", { sid: session.sid, tool: $("tool").value, args });
  const li = el("li");
  li.append(el("code", "", `${$("tool").value}(${Object.entries(args).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ")})`), el("pre", "mono small", JSON.stringify(r.error ?? r.result, null, 1)));
  $("transcript").append(li);
  li.scrollIntoView({ block: "nearest" });
}

async function finishPlay() {
  const r = await py.call("finish", { sid: session.sid, report: $("report").value });
  verdictView(r, $("pout"));
  $("status").textContent = "Scored. Start again or pick another case.";
}

loadCases().catch(() => { $("status").textContent = "Could not load the cases. Reload the page."; });
$("run").addEventListener("click", () => guard($("run"), async () => { const r = await py.call("scripted", { agent: $("agent").value, case: $("case").value, mitigation: $("mit").value }); verdictView(r, $("out")); $("status").textContent = "Done."; }));
$("pstart").addEventListener("click", () => guard($("pstart"), startPlay));
$("tool").addEventListener("change", argInputs);
$("call").addEventListener("click", () => guard($("call"), callTool));
$("finish").addEventListener("click", () => guard($("finish"), finishPlay));
