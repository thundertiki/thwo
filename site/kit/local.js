/* A page of the kit without Beacon (docs/kit.md, "Without Beacon"): a website. Loaded before page.js, after the site's own site.js:
     window.BeaconSite = {name: "thwo", title: "Thwo", tabs: [{at, name}], doc_keys: ["progress"], worker: "sw.js"}
   page.js sends every request through one function; here that function answers from this browser's storage, with the versions,
   refusals and taps Beacon has, so a page has one way to read and save. What only Beacon can do is refused as it is for a
   reader who may not, so a page simply lacks it.
   A document is kept as plain JSON under "<name>.<key>"; "<name>._v" holds their versions and "<name>._look" dark or light. */
(() => {
  "use strict";
  const site = window.BeaconSite;
  if (!site || typeof site.name !== "string" || window.BeaconLocal) return;
  const pre = site.name + ".", META = pre + "_v", base = "/p/" + site.name + "/";
  const src = (document.currentScript && document.currentScript.src) || "", kit = src.replace(/[^/]*$/, "");
  const KEYS = new RegExp("^(?:" + (site.doc_keys && site.doc_keys.length ? site.doc_keys.join("|") : "[a-z0-9][a-z0-9._-]{0,79}") + ")$");

  function no(status, code, text, details) {
    const e = new Error(status === 403 ? "link" : "http");
    return Object.assign(e, {status, code, text: text || null, details: details || null, link: status === 403});
  }
  const parsed = (k) => { try { const v = localStorage.getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } };
  const meta = () => { const m = parsed(META); return m && typeof m === "object" ? m : {}; };
  const today = () => new Date().toLocaleDateString("en-CA");
  /* Read at every call, never from memory: another tab of the site may have written. */
  function read(k) {
    const body = parsed(pre + k), m = meta()[k] || {};
    return {body: body && typeof body === "object" ? body : null, n: m.n || (body ? 1 : 0), at: m.at || null};
  }
  function write(k, body) {
    const m = meta(), n = read(k).n + 1, at = new Date().toISOString();
    m[k] = {n, at};
    try {
      if (body === null) localStorage.removeItem(pre + k); else localStorage.setItem(pre + k, JSON.stringify(body));
      localStorage.setItem(META, JSON.stringify(m));
    } catch (e) { throw no(507, "storage", "This browser keeps nothing for this page."); }
    return {key: k, version: n, updated_at: at};
  }
  const kept = () => {
    try { return Object.keys(localStorage).filter((x) => x.startsWith(pre) && x[pre.length] !== "_").map((x) => x.slice(pre.length)).filter((k) => read(k).body); }
    catch (e) { return []; }
  };
  function put(k, body, expect) {
    if (!KEYS.test(k)) throw no(422, "bad_key");
    if (!body || typeof body !== "object" || Array.isArray(body)) throw no(422, "bad_body");
    const now = read(k), have = now.body ? now.n : 0;
    if (expect !== undefined && expect !== null && Number(expect) !== have) throw no(409, "stale", null, {version: have});
    return Object.assign(write(k, body), {created: !now.body});
  }
  function drop(k, expect) {
    const now = read(k);
    if (!now.body) throw no(404, "not_found");
    if (expect !== undefined && expect !== null && Number(expect) !== now.n) throw no(409, "stale", null, {version: now.n});
    return {key: k, version: write(k, null).version, dropped: true};
  }

  // ---- one tap, one undo: all of the steps or none; what stood before is kept for Undo until the page closes ----
  const taps = new Map();
  let made = 0;
  function tap(steps) {
    if (!Array.isArray(steps) || !steps.length) throw no(422, "bad_step");
    if (steps.some((s) => !s || !("put" in s || "drop" in s))) throw no(403, "not_here");
    const names = steps.map((s) => s.put || s.drop);
    if (new Set(names).size !== names.length) throw no(422, "bad_step");
    const was = names.map((k) => ({k, body: read(k).body})), results = [];
    try { for (const s of steps) results.push("put" in s ? put(s.put, s.body, s.version) : drop(s.drop, s.version)); }
    catch (e) { was.slice(0, results.length).forEach((w) => write(w.k, w.body)); throw e; }
    const run = "tap-" + site.name + "-" + (++made);
    taps.set(run, was.map((w, i) => Object.assign(w, {n: results[i].version})));
    return {run, results};
  }
  function untap(run) {
    const was = taps.get(run);
    if (!was) throw no(404, "no_tap");
    if (was.done) throw no(409, "already_undone");
    const moved = was.find((w) => read(w.k).n !== w.n);
    if (moved) throw no(409, "changed", null, {what: moved.k, key: moved.k, tool: site.name});
    const docs = {};
    for (const w of was) { const r = write(w.k, w.body); docs[w.k] = w.body ? r.version : null; }
    was.done = true;
    return {run, undone: was.length, docs};
  }

  function answer(path, o) {
    const at = path.slice(base.length), [what, query] = at.split("?"), q = new URLSearchParams(query || ""), method = o.method || "GET";
    if (what === "_me") {
      return {page: site.name, title: site.title, tabs: site.tabs || [], old_names: [], area: null, reader: null, owner: null, people: [], today: today(),
        write: true, session: false, read_only: false, actions: false, can: {ask: false, buttons: false, queue: false, start: false}, own_file: true, local: true};
    }
    if (what === "_do" && method === "POST") return tap(o.body && o.body.steps);
    if (what.startsWith("_undo/") && method === "POST") return untap(decodeURIComponent(what.slice(6)));
    if (what === "_docs") {
      if (q.has("keys")) return {docs: Object.fromEntries(q.get("keys").split(",").map((k) => [k, read(k).body]))};
      const keys = kept().filter((k) => k.startsWith(q.get("prefix") || ""));
      if (q.has("fields")) return {fields: Object.fromEntries(keys.map((k) => { const b = read(k).body; return [k, Object.fromEntries(q.get("fields").split(",").filter((f) => f in b).map((f) => [f, b[f]]))]; }))};
      return {keys: keys.map((k) => { const d = read(k); return {key: k, version: d.n, updated_at: d.at, size: JSON.stringify(d.body).length}; })};
    }
    if (what.startsWith("_docs/")) {
      const [k, more] = what.slice(6).split("/").map(decodeURIComponent);
      if (more === "drop" && method === "POST") return drop(k, o.ifMatch);
      if (method === "PUT") return put(k, o.body && o.body.body, o.ifMatch);
      const d = read(k);
      if (!d.body) throw no(404, "not_found");
      return {key: k, body: d.body, version: d.n, updated_at: d.at};
    }
    throw no(403, "not_here");
  }

  window.BeaconLocal = Object.freeze({
    name: site.name, kit, look: pre + "_look",
    call: async (path, o) => JSON.parse(JSON.stringify(answer(path, o || {}))),
    /* fn(key) when another tab of this site saved a document */
    onChange: (fn) => window.addEventListener("storage", (ev) => { if (ev.key && ev.key.startsWith(pre) && ev.key[pre.length] !== "_") fn(ev.key.slice(pre.length)); }),
  });
  if (site.worker && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register(site.worker).catch(() => {});  // works offline after the first visit
})();
