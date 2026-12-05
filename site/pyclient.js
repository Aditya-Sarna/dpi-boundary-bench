// Main-thread client for pyworker.js. Usage:
//   const py = pyClient({ packages: ["numpy"], wheels: ["/py/x.whl"], glue: "/py/glue.py", onProgress: (t) => ... });
//   await py.ready(); const r = await py.call("fn", { ... });
export function pyClient(opts) {
  // The worker starts on first use, so loading the page (and its opening film) stays light.
  let worker = null;
  let n = 0;
  const pending = new Map();
  const onmessage = ({ data }) => {
    if (data.op === "progress") { opts.onProgress?.(data.text); return; }
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    data.ok ? p.resolve(data.result) : p.reject(new Error(data.error));
  };
  const onerror = (e) => { for (const p of pending.values()) p.reject(new Error(e.message || "worker failed")); pending.clear(); };
  const start = () => {
    worker = new Worker(`/pyworker.js?v=${encodeURIComponent(opts.version ?? "1")}`, { type: "module" });
    worker.onmessage = onmessage;
    worker.onerror = onerror;
    return worker;
  };
  const send = (msg) => new Promise((resolve, reject) => { const id = ++n; pending.set(id, { resolve, reject }); (worker ?? start()).postMessage({ ...msg, id }); });
  let readyP = null;
  return {
    ready() { readyP ??= send({ op: "init", packages: opts.packages ?? [], wheels: opts.wheels ?? [], pypi: opts.pypi ?? [], glue: opts.glue }).catch((e) => { readyP = null; throw e; }); return readyP; },
    async call(fn, args) { await this.ready(); return send({ op: "call", fn, args }); },
  };
}
