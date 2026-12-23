// Where the page lives; app.js knows only what is returned here. On the website (scripts/site_build.py): a bar of its own, addresses without a slash, and
// this browser's own storage. As a tool on Beacon, a private server that hosts pages like this one and keeps their data: its bar, router and documents.
window.Host = (() => {
  "use strict";
  const P = window.BeaconPage || null, TABS = [["works", "The works"], ["rebuild", "Rebuild"], ["words", "Your words"], ["notes", "Notes"]];

  function h(spec, attrs, ...kids) {  // h("p.note", {onclick}, "text", node): text always goes in as text
    const [tag, ...cls] = spec.split("."), el = document.createElement(tag || "div");
    if (cls.length) el.className = cls.join(" ");
    if (attrs && (typeof attrs !== "object" || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "class") el.className = `${el.className} ${v}`.trim();
      else if (k === "data") Object.assign(el.dataset, v);
      else if (k === "value" || k === "disabled") el[k] = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    const add = (x) => { if (Array.isArray(x)) x.forEach(add); else if (x !== null && x !== undefined && x !== false) el.append(x); };
    add(kids);
    return el;
  }

  if (P) {
    let R = null, me = null;
    const versions = {}, waiting = new Map();  // waiting: key -> {body, merge, timer, busy}: one write at a time, the last body wins
    async function send(key) {
      const w = waiting.get(key);
      clearTimeout(w.timer);
      if (w.busy || !w.body) return;
      const body = w.body;
      w.busy = true; w.body = null;
      try { versions[key] = (await P.docs.put(key, body, versions[key])).version; }
      catch (e) {
        if (e && e.code === "stale") {  // written elsewhere meanwhile (the phone, say): keep both
          try { const got = await P.docs.read(key); versions[key] = got ? got.version : undefined; w.body = w.body || (got && w.merge ? w.merge(got.body, body) : body); } catch (e2) { P.ui.toast("Your progress was not saved", {tone: "warn"}); }
        } else P.ui.toast("Your progress was not saved", {tone: "warn"});
      }
      w.busy = false;
      if (w.body) send(key);
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden) for (const key of waiting.keys()) send(key); });
    return {
      h, shared: false,
      href: (at) => "#" + at,
      go: (at) => R.go(at),
      async start(onRoute) {
        R = P.router({places: [{at: "works", entries: true}, "rebuild", "words", "notes"], onRoute});
        me = await P.me();
        return () => R.start();
      },
      async load(key) {
        try {
          if (!(await P.docs.getMany([key]))[key]) return null;  // never written: no version to keep
          const got = await P.docs.read(key);
          versions[key] = got.version;
          return got.body;
        } catch (e) { return null; }
      },
      save(key, body, merge) {
        if (!me || !me.write) return;
        const w = waiting.get(key) || {};
        waiting.set(key, w);
        clearTimeout(w.timer);
        Object.assign(w, {body: JSON.parse(JSON.stringify(body)), merge, timer: setTimeout(() => send(key), 600)});
      },
      today: () => (me && me.today) || new Date().toLocaleDateString("en-CA"),
      toast: (text) => P.ui.toast(text),
    };
  }

  const toAt = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (TABS.some(([at]) => at === id)) return id;
    return window.Rooms.byId(id) ? "works/" + id : "works";
  };
  const route = (at) => { const [place, entry] = at.split("/"); return {place, entry: entry || null, at}; };
  let draw = null, note = null, timer = 0;
  const bar = h("header.bar");
  function drawBar(r) {
    bar.replaceChildren(h("a.bar-name", {href: "#works"}, "Thwo"),
      h("nav", {"aria-label": "Parts of the page"}, TABS.map(([at, name]) => h("a", {href: "#" + at, "aria-current": at === r.place ? "page" : null}, name))));
  }
  const show = () => { const r = route(toAt()); drawBar(r); draw(r); };
  return {
    h, shared: true,
    href: (at) => "#" + at.replace(/^works\//, ""),
    go: (at) => { location.hash = at.replace(/^works\//, ""); },
    async start(onRoute) {
      draw = onRoute;
      document.body.prepend(bar);
      if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});  // works offline after the first visit
      window.addEventListener("hashchange", () => { show(); window.scrollTo(0, 0); });
      return show;
    },
    async load(key) { try { return JSON.parse(localStorage.getItem("thwo." + key)); } catch (e) { return null; } },
    save(key, body) { try { localStorage.setItem("thwo." + key, JSON.stringify(body)); } catch (e) { /* kept for this visit only */ } },
    today: () => new Date().toLocaleDateString("en-CA"),
    toast: (text) => {
      if (!note) document.body.append(note = h("p.note-toast", {role: "status"}));
      note.textContent = text; note.classList.add("on");
      clearTimeout(timer); timer = setTimeout(() => note.classList.remove("on"), 2600);
    },
  };
})();
