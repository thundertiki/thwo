/* Beacon's helper for tools (docs/tools.md). Load it before the page's own script:
     <script src="/p/_kit/page.js" defer></script>
   It works out who is reading (a key in the address fragment, or the owner's signed-in session), wraps the page's routes,
   talks to the phone app when the page is open inside it, and holds the parts every page shares. The key stays in
   memory and goes only in the Authorization header, never in a web address or storage. Opened by a link once, the browser
   stays signed in to this page: the server puts the key in a cookie no script can read (`kept` in `_me`).

   The fence: a page's script can reach only `/p/<its name>/...` (the server's Content-Security-Policy says so), so
   Beacon's API is called through `BeaconPage.api()`, which the server answers only for the calls the page lists
   under `api` in its tool.json.

   Without Beacon (docs/kit.md): on a website local.js is loaded first and answers `call` from the browser's storage. The page
   is then read as by a personal link: no session, no rail, no Beacon Settings, no abilities. */
(() => {
  "use strict";
  const local = window.BeaconLocal && typeof window.BeaconLocal.call === "function" ? window.BeaconLocal : null;
  const KIT = local ? local.kit : "/p/_kit/", LOOK = local ? local.look : "beacon.look";
  let name = local ? local.name : (location.pathname.split("/")[2] || "").toLowerCase();  // `settle` corrects an old name in the address
  const key = (() => {
    const m = /(?:^#|&)k=([^&]+)/.exec(location.hash || "");
    if (!m) return "";
    try { return decodeURIComponent(m[1]); } catch (e) { return ""; }  // a damaged link reads as no key
  })();
  /* Inside another site's frame (a Home Assistant dashboard) only a key link works: the session is never used. */
  const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  const root = document.documentElement;
  /* Is this someone's personal link, now or by the cookie an earlier opening left? A plain mark on this device says so until
     `_me` answers; what only the owner's session has (the rail, the settings, the abilities) stays away. */
  const linkMark = () => "beacon.p." + name + "._link";
  let linked = !!local || !!key || (!framed && (() => { try { return localStorage.getItem(linkMark()) !== null; } catch (e) { return false; } })());
  function setLinked(on, later) {
    if (local) return;
    if (!later) linked = !!key || on;
    try { if (on) localStorage.setItem(linkMark(), "1"); else localStorage.removeItem(linkMark()); } catch (e) { /* `_me` says it again */ }
  }

  /* ---- the phone app (docs/kit.md "Inside the app") ----
     The app's page view offers one object, `BeaconApp`, to pages on Beacon's own address: text messages in, text
     messages back. It carries taps to feel, a native choice sheet, "sign me in again", "my first screen is drawn"
     (the app's placeholder then goes), "this is where the reader is" (for the app's bar) and "open this" (another
     page, a to-do, a project, quick capture); no data crosses it. */
  const bridge = !framed && window.BeaconApp && typeof window.BeaconApp.postMessage === "function" ? window.BeaconApp : null;
  const appInfo = bridge && window.BeaconAppInfo && typeof window.BeaconAppInfo === "object" ? window.BeaconAppInfo : {};
  if (!bridge) {  // the look this browser was given on the settings sheet (settings.js); in the app, the app's counts
    try { const look = localStorage.getItem(LOOK); if (look === "dark" || look === "light") root.dataset.theme = look; } catch (e) { /* the device's own */ }
  }
  const waiting = new Map();  // sheet id -> resolve
  let nextId = 1;
  function toApp(msg) {
    if (!bridge) return false;
    try { bridge.postMessage(JSON.stringify(msg)); return true; } catch (e) { return false; }
  }
  if (bridge) {
    bridge.onmessage = (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && m.t === "sheet" && waiting.has(m.id)) {
        const done = waiting.get(m.id);
        waiting.delete(m.id);
        done(Number.isInteger(m.pick) ? m.pick : null);
      } else if (m && m.t === "theme" && (m.theme === "dark" || m.theme === "light")) {
        root.dataset.theme = m.theme;
      } else if (m && m.t === "ui") {
        if (MOTIFS.has(m.motif)) root.dataset.motif = m.motif;
        if (m.style === "card-stock" || m.style === "neon-sticker") root.dataset.style = m.style;
      }
    };
  }
  let saidReady = false;
  function sayReady() {  // once a page load: the first screen is drawn
    if (!saidReady) saidReady = toApp({t: "ready"}) || !bridge;
  }
  /* Ask the app to open something: {page: "kitchen", at: "r/chili"} (another tool, at a place it declares),
     {todo: id}, {project: id}, {record: "thing", id} (any other record's own screen), {capture: "Buy stock"} (quick
     capture with the text typed; he still taps Add), {pile: "suggested"} (the pile of suggested to-dos) or
     {settings: "things"} (that page's Settings; "phone": this phone's own).
     False outside the app, where a plain link does the same for a page. The app checks every part again. */
  function openInApp(what) {
    const w = what && typeof what === "object" ? what : {};
    const m = {t: "open"};
    if (typeof w.page === "string") { m.page = w.page; if (typeof w.at === "string" && w.at.replace(/^#/, "")) m.at = w.at.replace(/^#/, ""); }
    else if (typeof w.todo === "string") m.todo = w.todo;
    else if (typeof w.project === "string") m.project = w.project;
    else if (typeof w.record === "string" && typeof w.id === "string") { m.record = w.record; m.id = w.id; }
    else if (typeof w.capture === "string") m.capture = w.capture;
    else if (w.pile === "suggested") m.pile = w.pile;
    else if (typeof w.settings === "string") m.settings = w.settings;
    else return false;
    return toApp(m);
  }
  let askedSignIn = false;
  function signInAgain() {  // the app loads the page again through its sign-in handoff; once per page load
    if (linked && !key) setLinked(false, true);  // the link was ended: the next load is anybody's
    if (askedSignIn || linked) return;
    askedSignIn = toApp({t: "signin"});
  }

  const SEND_HEADERS = ["Idempotency-Key", "X-Beacon-Edited-At"];
  function fail(status) {
    const e = new Error(status === 401 || status === 403 ? "link" : "http");
    e.status = status;
    e.link = status === 401 || status === 403;  // the key or session does not open this
    return e;
  }
  const strips = new Set();  // the About strips on the page: a strip that stays on screen reads again when the page does
  function freshStrips() {
    for (const slot of strips) {
      const strip = slot.firstChild;
      if (!slot.isConnected) { if (slot.seen) strips.delete(slot); } else if (slot.seen && strip && strip.refresh) strip.refresh();
      if (slot.isConnected) slot.seen = true;
    }
  }
  /* The About strip (about.js, docs/kit.md "The About strip"): what is linked to a record, an entry or a place, the
     open to-dos about it and "Add a to-do about this". One call where the page draws the entry:
       about("person", id)   about("entry", "kitchen:recipe-" + slug, {skip: ["debt"]})
     Answers the element at once; it fills itself. `tool.json` lists "about" under `api`. A key link sees none. */
  function about(type, id, opts) {
    const slot = keepPart(h("div.bp-about-slot"), [String(type), String(id)]);
    if (linked || framed) { slot.hidden = true; return slot; }
    strips.add(slot);
    const draw = () => slot.replaceChildren(window.BeaconAbout.strip(Object.assign({}, opts, {type: String(type), id: String(id),
      api: (path, o) => call(base + "_api" + path, o), toast, open: (what) => { toApp({t: "haptic", kind: "tap"}); return openInApp(what); }})));
    if (window.BeaconAbout) draw();
    else loadPart("about").then(draw, () => { slot.hidden = true; });  // no strip is better than a broken page
    return slot;
  }

  /* Ask AI about a thing the page has no strip for (docs/claude-buttons.md "Ask AI"): ask("opening", key) opens the
     sheet, where Beacon offers it (`_me.can.ask`). `tool.json` lists "about" under `api`. */
  function ask(type, id, opts) {  // opts.also: rows of the page's own in it, [{label, help, run}]
    if (can && !can.ask) return null;
    const open = () => window.BeaconAbout.ask({also: opts && opts.also, type: String(type), id: String(id), api: (path, o) => call(base + "_api" + path, o), toast});
    return window.BeaconAbout ? open() : loadPart("about").then(open, () => toast("Could not open it. Try again.", {tone: "bad"}));
  }

  /* A `series-<name>` document (docs/kit.md "Series"): {v: 1, unit, points: {"YYYY-MM-DD": number}, label, target}.
     series.points(body, {days, to}) is one {x, v} for every day from the first to the last, `v` null where the document
     holds no figure: missing is not zero. `days`: the last so many, ending `to` (else the series' last day). */
  const DAY_MS = 86400000, DAY_RE = /^\d{4}-\d{2}-\d{2}$/, MAX_DAYS = 20000;  // technical: no chart draws more
  const dayNumber = (d) => Math.round(Date.parse(d + "T00:00:00Z") / DAY_MS);
  function seriesPoints(body, opts) {
    const o = opts || {}, by = (body && typeof body.points === "object" && body.points) || {};
    const days = Object.keys(by).filter((d) => DAY_RE.test(d) && Number.isFinite(dayNumber(d))).sort();
    const last = typeof o.to === "string" && DAY_RE.test(o.to) ? dayNumber(o.to) : days.length ? dayNumber(days[days.length - 1]) : NaN;
    let first = Number.isInteger(o.days) && o.days > 0 ? last - o.days + 1 : days.length ? dayNumber(days[0]) : NaN;
    if (!Number.isFinite(first) || !Number.isFinite(last)) return [];
    first = Math.max(first, last - MAX_DAYS + 1);
    const out = [];
    for (let n = first; n <= last; n++) {
      const x = new Date(n * DAY_MS).toISOString().slice(0, 10);
      out.push({x, v: typeof by[x] === "number" && Number.isFinite(by[x]) ? by[x] : null});
    }
    return out;
  }

  /* The kit's one chart (chart.js, docs/kit.md "The chart"): a line over time, a gap where a day is missing, an
     optional target line. chart({label: "Weight", series: body}) or chart({label, points: [{x, v}]}). Answers the
     element; it is drawn at once when the part is loaded (a page may link chart.js and chart.css itself), else when it
     arrives. */
  function chart(spec) {
    if (window.BeaconChart) return window.BeaconChart.draw(spec);
    const slot = keepPart(h("div.bp-chart-slot"), spec);
    loadPart("chart").then(() => slot.replaceChildren(window.BeaconChart.draw(spec)), () => { slot.hidden = true; });
    return slot;
  }

  /* The kit's table for a monitor (table.js, docs/kit.md "The table"): columns that sort, groups that fold, cards of two
     lines on a phone. table(spec) answers the element, as chart does. */
  function table(spec) {
    if (window.BeaconTable) return window.BeaconTable.draw(spec);
    const slot = h("div.bp-table-slot");
    loadPart("table").then(() => slot.replaceWith(window.BeaconTable.draw(spec)), () => { slot.replaceChildren(empty("The list could not be drawn. Refresh to try again.")); });
    return slot;
  }

  const KEEPALIVE_BYTES = 60000;  // technical: a browser refuses more than 64 KB for all requests that outlive a page
  async function call(path, opts) {
    const o = opts || {};
    if (local) return local.call(path, o);
    const init = {method: o.method || "GET", cache: "no-store", referrerPolicy: "no-referrer", headers: {}};
    if (key) { init.headers.Authorization = "Bearer " + key; init.credentials = o.keep ? "same-origin" : "omit"; }  // `keep`: the answer may set the page's cookie
    else if (framed) throw fail(401);
    else init.credentials = "same-origin";
    if (o.body !== undefined) { init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(o.body); }
    if (o.last && init.body && new Blob([init.body]).size <= KEEPALIVE_BYTES) init.keepalive = true;  // the page is going away: the save still arrives
    if (o.ifMatch !== undefined && o.ifMatch !== null) init.headers["If-Match"] = String(o.ifMatch);
    for (const h of SEND_HEADERS) {  // the two a careful write may add; nothing else is passed on
      const v = o.headers && o.headers[h];
      if (typeof v === "string" && /^[\x20-\x7e]+$/.test(v)) init.headers[h] = v;
    }
    const res = await fetch(path, init);
    if (!res.ok) {
      const e = fail(res.status);
      try {
        const err = (await res.json()).error || {};
        e.code = err.code || null; e.details = err.details || null;
        e.text = typeof err.message === "string" ? err.message : null;  // Beacon's own words, to show as text
      } catch (x) { e.code = null; e.details = null; e.text = null; }  // not Beacon's error shape: the status alone
      if (res.status === 401 && e.code === "unauthorized") signInAgain();
      throw e;
    }
    return res.status === 204 ? null : res.json();
  }
  const base = "/p/" + encodeURIComponent(name) + "/";
  const enc = encodeURIComponent;

  /* AI buttons (docs/claude-buttons.md): one AI call the page declared in its actions file, started by a tap in
     the owner's signed-in session and by nothing else. The page names the action and sends its input text, nothing more. */
  const POLL_MS = 2000, POLL_MISSES = 5;  // how often the state is asked for; failed asks in a row before giving up
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  function actionError(code, extra) {
    const e = new Error("action");
    e.code = code;
    return Object.assign(e, extra || {});
  }
  async function runAction(n, input) {
    if (linked || framed) throw fail(403);
    const path = base + "_actions/" + enc(n);
    await call(path, {method: "POST", body: {input: input || {}}});
    let misses = 0;
    for (;;) {
      await wait(POLL_MS);
      let s;
      try { s = await call(path); misses = 0; }
      catch (e) { if (e.status || ++misses >= POLL_MISSES) throw e; continue; }  // a dropped connection: ask again
      if (s.state === "done") return {key: s.key};
      if (s.state === "failed") throw actionError("failed", {reason: s.message || null});
      if (s.state !== "running") throw actionError("restarted");  // Beacon restarted mid-run: tap again
    }
  }

  /* ---- small view state on this device (the last tab, a draft): never anything personal that must not sit in a
     browser profile. Keys are kept apart per page; a browser with storage off just forgets. ---- */
  const storeKey = (k) => "beacon.p." + name + "." + k;
  const store = Object.freeze({
    get: (k, fallback) => {
      try { const v = localStorage.getItem(storeKey(k)); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return fallback; }
    },
    set: (k, v) => { try { localStorage.setItem(storeKey(k), JSON.stringify(v)); return true; } catch (e) { return false; } },
    remove: (k) => { try { localStorage.removeItem(storeKey(k)); } catch (e) { /* nothing kept */ } },
  });

  /* ---- the desktop rail (docs/desktop-plan.md "The rail"): Beacon sends it with the sign-in check, to the owner's
     session only. Drawn in a browser window, never inside the phone app (its bar does the job), a frame or a key
     link. rail.js and rail.css come from the kit, so the page's CSP and fence stay as they are. ---- */
  const railOk = () => !bridge && !linked && !framed;
  let railData = null, railEl = null;
  const partFiles = new Map();  // a part of the kit in files of its own (`<name>.js` and `.css`): loaded once, when asked for
  function loadPart(part) {
    if (!partFiles.has(part)) {
      partFiles.set(part, new Promise((done, fail) => {
        const css = document.createElement("link");
        css.rel = "stylesheet"; css.href = KIT + part + ".css";
        document.head.append(css);
        const js = document.createElement("script");
        js.src = KIT + part + ".js";
        js.onload = () => done(); js.onerror = () => { partFiles.delete(part); fail(new Error(part)); };
        document.head.append(js);
      }));
    }
    return partFiles.get(part);
  }
  {  // parts.css: what this file draws itself. First in the head, so a page's own styles win
    const css = document.createElement("link");
    css.rel = "stylesheet"; css.href = KIT + "parts.css";
    document.head.prepend(css);
  }
  /* ---- the bar (frame.js, docs/kit.md "The bar and its tabs"): where Back goes, the page's name, its tabs from tool.json,
     Refresh. The kit draws it once it knows who reads; never inside an app that draws its own (`BeaconAppInfo.frame`), and
     on a key link only for a page on the router, since one without keeps whatever way around it has. ---- */
  const appDraws = !!bridge && appInfo.frame === true;
  let barEl = null, pageTitle = "", pageTabs = [], whoKnown = false, routerBar = null, routerTell = null;
  if (!appDraws) loadPart("frame").then(drawBar, () => { /* no bar is better than a broken page */ });
  function drawBar() {
    if (appDraws) { root.classList.add("bp-framed"); root.classList.add("bp-app-frame"); return; }
    if (!whoKnown || !window.BeaconFrame || !document.body || ((linked || framed) && !routerBar)) return;
    const rail = railData && window.BeaconRail ? window.BeaconRail : null;
    const home = railOk() ? {label: "Home", href: "/app/#today"} : null;  // in the app, Back is the app's own
    const spec = Object.assign({title: pageTitle || document.title || name}, routerBar ? routerBar() : null);
    const bar = window.BeaconFrame.bar(Object.assign(spec, {back: spec.back || home, onRefresh: local ? null : refreshNow, gear: framed ? null : {onClick: openSettings},
      extra: rail ? rail.tools({rail: railData}) : [], extraKey: rail ? "rail" : ""}), barEl);
    if (!bar.isConnected) { if (railEl && railEl.isConnected) railEl.after(bar); else document.body.prepend(bar); }
    barEl = bar;
    root.classList.add("bp-framed");
  }
  /* ---- the gear (settings.js, docs/kit.md "Settings from every page"): this page's Settings, what this device keeps, and the page's
     own rows (the router's `settings` and `device`). On a page with a router it is one of its sheets, so Back closes it; elsewhere it
     takes a history step of its own. In the app the app's gear asks for it (`beacon:settings`). ---- */
  let routerSettings = null, plainSheet = null;
  function settingsPanel(close, more) {
    const go = (page) => { if (!openInApp({settings: page})) location.href = "/app/#settings/" + page; };
    return window.BeaconSettings.panel(Object.assign({page: name, title: pageTitle || name, close,
      api: linked ? null : (path, o) => call(base + "_api" + path, o), href: bridge ? null : (page) => "/app/#settings/" + page, go: bridge ? go : null,
      app: bridge ? {send: toApp} : null,
      changed: (k) => { if (/^(ui|ai|people)\./.test(k)) readMe().catch(() => {}); if (theLive) theLive.now(); },
      local: !!local, file: ownFile && !bridge && canWrite ? {save: saveFile, load: loadFile} : null}, more));
  }
  async function openSettings() {
    try { await loadPart("settings"); } catch (e) { toast("Beacon can't be reached.", {tone: "bad"}); return; }
    if (routerSettings && routerSettings()) return;
    if (plainSheet) return;
    const was = document.activeElement;
    const shut = () => { if (plainSheet) { plainSheet.remove(); plainSheet = null; window.removeEventListener("popstate", shut); if (was && was.isConnected) was.focus(); } };
    plainSheet = settingsPanel(() => history.back());
    history.pushState(Object.assign({}, history.state, {sheet: "settings"}), "", location.href);
    window.addEventListener("popstate", shut);
    document.body.append(plainSheet);
    plainSheet.bpFocus();
  }
  window.addEventListener("beacon:settings", () => { openSettings(); });

  /* The bar's Refresh: what a pull down does in the app. A page that never asked to hear of it is loaded again. */
  async function refreshNow() {
    if (showFns.length) await shown(true); else location.reload();
  }
  async function showRail(rail) {
    if (!railOk() || !rail || typeof rail !== "object") return;
    if (railEl && railEl.isConnected && JSON.stringify(rail) === JSON.stringify(railData)) return;
    railData = rail;
    try { await loadPart("rail"); } catch (e) { return; }  // no rail is better than a broken page
    if (!window.BeaconRail || !document.body) return;
    const nav = window.BeaconRail.draw(railData);
    if (railEl && railEl.isConnected) railEl.replaceWith(nav); else document.body.prepend(nav);
    railEl = nav;
    root.classList.add("bp-railed");
    drawBar();
    window.BeaconRail.keys(() => railData);
  }

  /* ---- the sign-in check: Beacon counts a view's first read as one page open, so later reads say `again`. The kit asks
     as soon as it loads, for the bar; the page's own first `me()` gets that same answer. ---- */
  let meRead = false, firstMe = null, pollMs = 0;
  let dayNow = null;  // the home day, as the server last said
  async function readMe() {
    const again = meRead;
    meRead = true;
    let m;
    const keep = !again && !!key && !framed && !bridge;
    try { m = await call(base + "_me" + (again ? "?again=1" : keep ? "?keep=1" : ""), {keep}); }
    catch (e) { if (!again) meRead = false; throw e; }
    if (m) settle(m);
    if (m && m.today) dayNow = m.today;
    if (m && Number(m.poll_seconds) >= 1) pollMs = Number(m.poll_seconds) * 1000;  // Setting app.poll_seconds
    if (m && m.rail) {
      loadPart("frame").then(() => { window.BeaconFrame.pages(m.rail.pages); }, () => { /* links go without a mark */ });
      showRail(m.rail);
    }
    return m;
  }
  /* Card Stock UI (`docs/card-stock-ui.md`): apply `data-motif` (from tool's `area` when `ui.motif_mode` is
     "per-page", or locked to the chosen motif) and `data-style` ("card-stock" or "neon-sticker"). */
  const MOTIFS = new Set(["purple", "green", "blue", "orange"]);
  /* What `_me` said last: what Beacon offers here, whether this reader may write, and who the people are. */
  let can = null, canWrite = null, ownFile = false, oldNames = [], people = [], ownerKey = null, readerKey = null;
  const AREA_MOTIFS = {money: "green", home: "blue", people: "blue", health: "orange",
    work: "purple", learning: "purple", play: "purple", system: "purple"};
  function applyUi(m) {
    const ui = m && typeof m.ui === "object" && m.ui ? m.ui : {};
    const mode = typeof ui.motif_mode === "string" ? ui.motif_mode : "per-page";
    const motif = MOTIFS.has(mode) ? mode : (AREA_MOTIFS[m && m.area] || (MOTIFS.has(ui.motif) ? ui.motif : "purple"));
    root.dataset.motif = motif;
    root.dataset.style = ui.style === "neon-sticker" ? "neon-sticker" : "card-stock";
  }

  /* A tool that was renamed: Beacon answers its old address too, so the page may be open under a name it no longer has.
     What this device kept under an old name moves to the name the tool has now. */
  function settle(m) {
    applyUi(m);
    if (!framed && !bridge && (m.kept || !key)) setLinked(!!m.kept);
    if (typeof m.title === "string" && m.title) pageTitle = m.title;
    can = m.can && typeof m.can === "object" ? m.can : {};
    people = Array.isArray(m.people) ? m.people : []; ownerKey = m.owner || null; readerKey = m.reader || null;
    canWrite = !!m.write; ownFile = m.own_file === true;
    for (const draw of [...qHub.subs]) draw();
    pageTabs = (Array.isArray(m.tabs) ? m.tabs : []).filter((t) => t && typeof t.at === "string" && typeof t.name === "string");
    whoKnown = true;
    if (typeof m.page === "string" && m.page) name = m.page;
    oldNames = Array.isArray(m.old_names) ? m.old_names : [];
    for (const old of oldNames) {
      const was = "beacon.p." + old + ".", now = "beacon.p." + name + ".";
      try {
        for (const k of Object.keys(localStorage).filter((x) => x.startsWith(was))) {
          const to = now + k.slice(was.length);
          if (localStorage.getItem(to) === null) localStorage.setItem(to, localStorage.getItem(k));
          localStorage.removeItem(k);
        }
      } catch (e) { /* nothing kept */ }
    }
    drawBar();
    if (routerTell) routerTell();
  }

  /* ---- shown again: a kept view in the app, or a browser tab that was in the background ----
     A new published version is never loaded while someone looks at the page: it is taken when the page goes off screen (or
     when it is pulled down), so the next time it is opened, it is there. Not while something typed would be lost. */
  const showFns = [];
  let hiddenAt = document.visibilityState === "hidden" ? Date.now() : null;
  let lastShow = 0, firstVersion = null, newVersion = false;
  const PULLED_AWAY_MS = 24 * 60 * 60 * 1000;  // technical: what a pull down counts as, so "only after a while away" still reads
  const SAME_SHOW_MS = 1500;  // technical: the app's own signal and the browser's are one showing
  const RESUME = "beacon.p.resume";
  async function lookForVersion() {
    if (firstVersion === null) return;
    const m = await readMe();
    if (m && m.version) newVersion = m.version !== firstVersion;
  }
  const typedIn = new Set();  // fields typed in that are still on the page
  document.addEventListener("input", (ev) => { if (ev.target && ev.target.matches && ev.target.matches("input, textarea, select")) typedIn.add(ev.target); }, true);
  function unsaved() {
    for (const el of typedIn) { if (!el.isConnected) typedIn.delete(el); else if (el.value) return true; }
    return !!((history.state && history.state.sheet) || (theLive && theLive.holds()) || [...held.values()].some((d) => d.waits()));
  }
  function takeVersion() {
    if (!newVersion || unsaved()) return false;
    try { sessionStorage.setItem(RESUME, JSON.stringify({page: location.pathname, hash: location.hash, y: window.scrollY})); } catch (e) { /* it opens at the top */ }
    location.reload();
    return true;
  }
  /* After such a reload: the same place and scroll, and not counted as one more time the page was opened. */
  const resumed = (() => {
    try {
      const v = JSON.parse(sessionStorage.getItem(RESUME) || "null");
      sessionStorage.removeItem(RESUME);
      return v && v.page === location.pathname && v.hash === location.hash ? v : null;
    } catch (e) { return null; }
  })();
  if (resumed) meRead = true;
  async function shown(pulled) {
    const now = Date.now();
    if (!pulled && now - lastShow < SAME_SHOW_MS) return;
    lastShow = now;
    const away = pulled ? PULLED_AWAY_MS : hiddenAt === null ? 0 : now - hiddenAt;
    hiddenAt = null;
    try { await lookForVersion(); } catch (e) { if (e.link) return; }  // signed out: the page says so on its next call; offline: keep what is shown
    if (pulled && takeVersion()) return;
    for (const d of held.values()) d.again();
    if (qHub.q) qRead();  // a card may have been started since
    await Promise.all(showFns.map(async (fn) => { try { await fn({away, refresh: !!pulled}); } catch (e) { console.error(e); } }));
  }
  async function gone() {
    hiddenAt = Date.now();
    for (const d of held.values()) d.last();
    if (takeVersion()) return;
    try { await lookForVersion(); } catch (e) { return; }
    if (document.visibilityState === "hidden") takeVersion();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") gone(); else shown(); });
  window.addEventListener("beacon:show", () => { if (hiddenAt === null) hiddenAt = Date.now(); shown(); });
  window.addEventListener("beacon:refresh", () => { shown(true); });  // the page was pulled down in the app
  window.addEventListener("pageshow", (ev) => { if (ev.persisted) shown(); });

  /* fresh(old, now): `old` when the two hold the same, else `now`. A page that reads again gives its own objects back to
     itself this way, so a button drawn from one still changes the one the page holds: D.x = fresh(D.x, await read()) */
  const fresh = (old, now) => (old !== null && old !== undefined && JSON.stringify(old) === JSON.stringify(now) ? old : now);

  /* ---- one refresh for every page ----
       const L = BeaconPage.live({
         read: async ({why}) => { ...read fresh data into the page's own variables... },   // why: "show", "pull", "tick", "now"
         state: () => [sessions, D],        // what the screen is drawn from, as data
         draw: () => R.redraw(),            // called only when the read changed `state`; `false`: not now (a form is open)
         every: () => running ? 6000 : null,   // until the next read while on screen; null: the Setting app.poll_seconds; 0: none
         ages: true,                        // the screen says "3 min ago": draw again after a minute too (with `ui.fill`)
         hold: () => drafts.size > 0,       // something unsaved a reload would lose
         after: 5000,                       // a shorter look away reads nothing
       });
     The page keeps no timer and no onShow of its own. One read at a time; nothing is read off screen; a failed read
     keeps what is shown; while someone types, the draw waits until the field is left. `L.now()` reads and draws at once. */
  const AGES_MS = 60000;  // technical: the words count minutes
  let theLive = null;
  function live(spec) {
    if (theLive) throw new Error("one live a page");
    const s = spec, after = Number.isFinite(s.after) ? s.after : 5000;
    let timer = 0, reading = null, again = null, drawnAt = 0, owed = false;
    const now = () => { try { return JSON.stringify(s.state()); } catch (e) { console.error(e); return null; } };
    const typing = () => { const el = document.activeElement; return !!(el && el.matches && el.matches("input:not([type=checkbox]):not([type=radio]), textarea, select")); };
    function drew() { drawnAt = Date.now(); owed = false; }
    function drawIfNew(before) {  // `before`: the data as it was when the read began, which the page has drawn
      if (!owed && now() === before && !(s.ages && Date.now() - drawnAt >= AGES_MS)) return;
      if (typing() || s.draw() === false) { owed = true; return; }
      drew();
    }
    function plan() {
      clearTimeout(timer);
      if (document.visibilityState === "hidden") return;
      const asked = typeof s.every === "function" ? s.every() : s.every;
      const ms = asked === null || asked === undefined ? pollMs : asked;
      if (ms > 0) timer = setTimeout(() => run("tick"), ms);
    }
    async function run(why) {
      if (reading) { if (why !== "tick") again = why; return reading; }
      clearTimeout(timer);
      reading = (async () => {
        let next = why;
        while (next) {
          again = null;
          const before = now();
          try { await s.read({why: next}); } catch (e) { if (!e || !("status" in e || e instanceof TypeError)) console.error(e); }  // keep what is on screen
          if (next !== "tick") freshStrips();
          drawIfNew(before);
          next = again;
        }
      })();
      try { await reading; } finally { reading = null; plan(); }
    }
    document.addEventListener("focusout", () => { if (owed) setTimeout(() => { if (owed) drawIfNew(null); }, 0); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") clearTimeout(timer); else plan(); });
    showFns.push(({away, refresh}) => { if (refresh || away >= after) return run(refresh ? "pull" : "show"); plan(); return null; });
    theLive = {now: () => run("now"), drew, plan, state: now, holds: () => !!(s.hold && s.hold())};
    drew();
    plan();
    return Object.freeze({now: theLive.now, plan});
  }

  /* ---- shared parts: text always goes in as text, never as HTML ---- */
  /* h("button.secondary#save", {type: "button", onclick: fn, "aria-label": "Save"}, "Save", child, ...) */
  function h(spec, attrs, ...kids) {
    const m = /^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i.exec(spec || "") || [];
    const el = document.createElement(m[1] || "div");
    for (const part of (m[2] || "").match(/[.#][\w-]+/g) || []) {
      if (part[0] === ".") el.classList.add(part.slice(1)); else el.id = part.slice(1);
    }
    if (attrs && typeof attrs === "object" && !(attrs instanceof Node) && !Array.isArray(attrs)) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k.startsWith("on") && typeof v === "function") { el.addEventListener(k.slice(2), v); HANDLED.add(el); }
        else if (k === "class") el.className = (el.className + " " + v).trim();
        else if (k === "dataset") Object.assign(el.dataset, v);
        else if (k in el && k !== "list" && k !== "form") el[k] = v;
        else el.setAttribute(k, v === true ? "" : String(v));
      }
    } else if (attrs !== undefined) kids.unshift(attrs);
    const add = (kid) => {
      if (kid === null || kid === undefined || kid === false) return;
      if (Array.isArray(kid)) kid.forEach(add);
      else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    };
    kids.forEach(add);
    return el;
  }

  /* ---- drawing again without starting over ----
       fill($("app"), R.panes(list, entry))
     puts a screen on the page and leaves alone every part that is already there as it should be, so a change of one
     card replaces that card: the rest keeps its scroll, its focus and a tap that is on its way. The page builds its
     whole screen as before; `fill` compares. What it compares:
     - the children of the place filled, and of every `box(...)` in it (`box` is `h` for a plain container: a list, a
       group of rows, the panes). A box is kept and only its children are swapped, so nothing else may hold on to the box
       itself, and two of its children may not hold on to each other: put such a pair in one `h`.
     - a child stays when its markup and field values are the same. One with buttons in it (handlers given to `h`) is
       still replaced when the page's data changed (`live`'s `state`), as its handlers hold the old data, unless the page
       says what they use: `keep(card, session)` keeps it while that is the same, `keep(el)` whatever changes. A listener
       added without `h` is not seen: use `keep` there too. */
  const HANDLED = new WeakSet(), BOXES = new WeakMap(), USES = new WeakMap(), LOOKS = new WeakMap(), FILLED = new WeakMap();
  function box(spec, attrs, ...kids) {
    const el = spec instanceof Node ? spec : h(spec, attrs, ...kids);
    BOXES.set(el, tagOf(el));
    return el;
  }
  function keepPart(el, uses) {
    if (el instanceof Node) USES.set(el, uses === undefined ? "" : JSON.stringify(uses));
    return el;
  }
  const tagOf = (el) => "<" + el.tagName + [...el.attributes].filter((a) => a.name !== "open" || el.tagName !== "DETAILS").map((a) => ` ${a.name}=${JSON.stringify(a.value)}`).join("") + ">";
  const markupOf = (n) => (n.nodeType === 3 ? JSON.stringify(n.data) : n.nodeType === 1 ? tagOf(n) + [...n.childNodes].map(markupOf).join("") + "</>" : "");
  /* Whether a fold is open is the reader's doing on the screen, not how a part looks: `opened` carries it over where the page
     remembers it (an `ontoggle`), and leaves it as it is elsewhere. */
  function opened(stays, n) {
    const both = [stays, n].map((x) => (x.nodeType !== 1 ? [] : [...(x.tagName === "DETAILS" ? [x] : []), ...(BOXES.has(x) ? [] : x.querySelectorAll("details"))]));
    both[0].forEach((d, i) => { const now = both[1][i]; if (now && HANDLED.has(now) && d.open !== now.open) d.open = now.open; });
  }
  /* How a part looks: its markup, what its fields hold, and what its inner parts say they use. */
  function lookOf(n) {
    if (n.nodeType !== 1) return {look: markupOf(n), handled: false};
    let more = "", handled = false;
    for (const el of [n, ...n.querySelectorAll("*")]) {
      if (HANDLED.has(el) && !USES.has(el)) handled = true;
      if (USES.has(el)) more += "|" + USES.get(el);
      if (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA") more += "|" + (el.type === "checkbox" || el.type === "radio" ? el.checked : el.value);
    }
    return {look: markupOf(n) + more, handled: handled && !USES.has(n)};
  }
  function note(n) {
    if (BOXES.has(n)) { for (const k of n.childNodes) note(k); return; }
    LOOKS.set(n, lookOf(n).look);
  }
  function swap(at, kids, changed) {
    const old = [...at.childNodes], used = new Set(), byLook = new Map();
    for (const o of old) { const l = LOOKS.get(o); if (l !== undefined) { if (!byLook.has(l)) byLook.set(l, []); byLook.get(l).push(o); } }
    const out = kids.map((n) => {
      let stays = null;
      if (BOXES.has(n)) {
        stays = old.find((o) => !used.has(o) && BOXES.get(o) === BOXES.get(n)) || null;
        if (stays) swap(stays, [...n.childNodes], changed); else note(n);
      } else {
        const is = lookOf(n);
        if (!changed || !is.handled) stays = (byLook.get(is.look) || []).find((o) => !used.has(o)) || null;
        if (!stays) LOOKS.set(n, is.look);
      }
      if (stays) { used.add(stays); opened(stays, n); }
      return stays || n;
    });
    for (const o of old) if (!used.has(o)) o.remove();
    let next = at.firstChild;
    for (const n of out) { if (n === next) next = next.nextSibling; else at.insertBefore(n, next); }
  }
  function fill(at, ...kids) {
    const list = [];
    const add = (k) => { if (k === null || k === undefined || k === false || k === "") return; if (Array.isArray(k)) k.forEach(add); else list.push(k instanceof Node ? k : document.createTextNode(String(k))); };
    kids.forEach(add);
    const state = theLive ? theLive.state() : null, changed = state === null || FILLED.get(at) !== state;
    const was = document.activeElement, field = was && was !== document.body && at.contains(was) ? was : null;
    const sel = field && typeof field.selectionStart === "number" ? [field.selectionStart, field.selectionEnd] : null;
    swap(at, list, changed);
    FILLED.set(at, state);
    if (changed && theLive) freshStrips();
    if (field && !field.isConnected) {  // its part was replaced: the same field in the new one
      const label = field.getAttribute("aria-label") || field.getAttribute("name");
      const now = [...at.querySelectorAll(field.tagName.toLowerCase())].find((el) => (field.id ? el.id === field.id
        : label ? (el.getAttribute("aria-label") || el.getAttribute("name")) === label : el.textContent === field.textContent && el.className === field.className));
      if (now) { now.focus({preventScroll: true}); if (sel && now.setSelectionRange) { try { now.setSelectionRange(...sel); } catch (e) { /* not a text field */ } } }
    }
    return at;
  }

  /* One toast at a time, at the bottom: toast("Saved."), toast("Could not save.", {tone: "bad"}),
     toast("Removed.", {action: {label: "Undo", run: fn}}). Returns a function that takes it away. */
  let toastEl = null, toastTimer = 0;
  function toast(text, opts) {
    const o = opts || {};
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    const el = toastEl = h("div.toast" + (o.tone === "bad" ? ".bad" : ""), {role: "status"}, h("span", String(text)));
    const gone = () => { if (toastEl === el) { el.remove(); toastEl = null; } };
    if (o.action && typeof o.action.run === "function") {
      el.append(h("button.quiet.accent", {type: "button", onclick: () => { gone(); o.action.run(); }}, o.action.label || "Undo"));
    }
    document.body.append(el);
    toastTimer = setTimeout(gone, o.ms || (o.action ? 7000 : 3500));
    return gone;
  }

  /* A choice sheet: resolves with the index of the choice that was tapped, or null for none. In the phone app
     it is the app's own sheet; in a browser, the kit's (parts.css `.sheet`).
       sheet({title: "Chicken soup", text: "What now?", choices: ["Cooked it", {label: "Remove", tone: "warn"}]}) */
  function sheet(spec) {
    const s = spec || {};
    const choices = (s.choices || []).map((c) => (typeof c === "string" ? {label: c} : {label: String(c.label), tone: c.tone || null}));
    if (!choices.length) return Promise.resolve(null);
    if (bridge) {
      const id = nextId++;
      const sent = toApp({t: "sheet", id, title: s.title ? String(s.title) : "", text: s.text ? String(s.text) : "",
        choices: choices.map((c) => c.label), warn: choices.map((c, i) => (c.tone === "warn" ? i : -1)).filter((i) => i >= 0)});
      if (sent) return new Promise((done) => waiting.set(id, done));
    }
    return new Promise((done) => {
      const close = (pick) => { back.remove(); document.removeEventListener("keydown", onKey); if (was && was.focus) was.focus(); done(pick); };
      const onKey = (ev) => { if (ev.key === "Escape") close(null); };
      const was = document.activeElement;
      const box = h("div.sheet", {role: "dialog", "aria-modal": "true", "aria-label": s.title || "Choose"},
        s.title ? h("h3", String(s.title)) : null,
        s.text ? h("p.muted", String(s.text)) : null,
        choices.map((c, i) => h("button" + (c.tone === "warn" ? ".secondary.warn-text" : c.tone === "main" ? "" : ".secondary"),
          {type: "button", onclick: () => close(i)}, c.label)),
        h("button.quiet", {type: "button", onclick: () => close(null)}, s.cancel || "Cancel"));
      const back = h("div.sheet-back", {onclick: (ev) => { if (ev.target === back) close(null); }}, box);
      document.body.append(back);
      document.addEventListener("keydown", onKey);
      const first = box.querySelector("button");
      if (first) first.focus();
    });
  }
  /* confirm("Remove this recipe?", {yes: "Remove", warn: true}) -> true or false */
  const confirm = (text, opts) => {
    const o = opts || {};
    return sheet({title: String(text), text: o.text || "", choices: [{label: o.yes || "Yes", tone: o.warn ? "warn" : "main"}],
      cancel: o.no || "Cancel"}).then((pick) => pick === 0);
  };

  /* ---- parts of the grammar every page shares (docs/pages-plan.md "One grammar for every page"), lifted from the
     Money redesign's frame ---- */
  /* An entry's name and key number: hero({kind: "Account", name: "Checking", value: "$1,204.11", sub: "in it now",
     tone: "warn"}). `tag` is the name's heading (h1 on an entry's own screen, h2 inside a card). */
  function hero(spec) {
    const s = spec || {};
    return h("header.bp-hero",
      s.kind ? h("div.bp-kind", String(s.kind)) : null,
      h((s.tag === "h2" || s.tag === "h3" ? s.tag : "h1") + ".bp-name", String(s.name === undefined || s.name === null ? "" : s.name)),
      s.value ? h("div.bp-big" + (s.tone === "warn" ? ".warn-text" : s.tone === "good" ? ".good-text" : ""), String(s.value)) : null,
      s.sub ? h("div.bp-sub", String(s.sub)) : null);
  }
  /* What stands in for content that is still loading: grey lines in a card, announced once as `label`. */
  function placeholder(opts) {
    const o = opts || {}, n = Number.isInteger(o.lines) && o.lines > 0 ? o.lines : 3;
    return h("div.card.bp-wait", {role: "status", "aria-busy": "true", "aria-label": o.label || "Loading"},
      Array.from({length: n}, () => h("span.bp-wait-line", {"aria-hidden": "true"})));
  }
  /* ---- saving (docs/kit.md, "Saving") ----
     change(key, make): what a tap changes in a document. `make(body or null)` gives the new body, or nothing to leave it. It is
     read, changed and written with the version that was read, and done again when somebody wrote meanwhile. Resolves with
     {body, version, changed}. */
  const TRIES = 4, RETRY_MS = 20000, WAIT_MS = 600;  // technical: writes that lost a race; until a failed save is tried again; one save for a run of taps
  const copy = (x) => JSON.parse(JSON.stringify(x));
  const readDoc = async (k) => {
    try { const d = await call(base + "_docs/" + enc(k)); return {body: d.body, version: d.version, updated_at: d.updated_at}; }
    catch (e) { if (e.status === 404) return null; throw e; }
  };
  const putDoc = (k, body, version, last) => call(base + "_docs/" + enc(k), {method: "PUT", body: {body}, ifMatch: version, last});
  async function change(k, make) {
    for (let turn = 1; ; turn++) {
      const now = await readDoc(k), body = make(now ? copy(now.body) : null);
      if (body === undefined || body === null) return {body: now ? now.body : null, version: now ? now.version : 0, changed: false};
      try {
        const got = await putDoc(k, body, now ? now.version : 0);
        reread([k]);
        return {body, version: got.version, changed: true};
      } catch (e) { if (e.code !== "stale" || turn >= TRIES) throw e; }
    }
  }
  /* hold(key, {empty, merge, changed, wait, state, failed}): a document the page keeps in its hands and saves as it changes
     (a game's progress, a text being typed).
       const D = BeaconPage.docs.hold("progress", {empty: {v: 1, rooms: {}},
         merge: (there, mine, base) => body,   // written elsewhere meanwhile: both in one; without it, mine
         changed: (body) => {...}});           // the body is another one now (first read, merged, undone): take it and draw
       await D.ready; ... D.save(body);
     One write at a time, `wait` milliseconds after the last `save`; the last body wins. Nothing is written before Beacon's own
     copy was read, so a page that could not read it never saves over it. A save that failed is kept, said once (`failed(e)`,
     else a toast) and tried again; one that is refused is not. While a save waits the kit does not load a new version, and it
     goes out when the page is hidden. `state()`: "unread", "saved", "waiting", "saving", "unsaved", "refused". */
  const held = new Map();
  function hold(k, spec) {
    if (held.has(k)) throw new Error("already held: " + k);
    const s = spec || {}, empty = copy(s.empty === undefined ? {} : s.empty), wait = Number.isFinite(s.wait) ? s.wait : WAIT_MS;
    let body = copy(empty), agreed = null, version = null, dirty = false, busy = null, reading = null, timer = 0, said = false, state = "unread";
    const tell = (to) => { if (to !== state) { state = to; if (s.state) s.state(to); } };
    /* Beacon's copy under what the page has not saved. Nothing waits between the answer and the end, so what was done meanwhile is in it. */
    function read() {
      if (reading) return reading;
      reading = (async () => {
        // a document nobody wrote yet is looked for in the list: asked for by name it is a 404, which a browser logs as an error
        const some = version || (await call(base + "_docs?prefix=" + enc(k))).keys.some((x) => x.key === k);
        const got = some ? await readDoc(k) : null, there = got ? got.body : null, was = JSON.stringify(body);
        if (there === null) { if (!dirty) body = copy(empty); }
        else if (!dirty) body = copy(there);
        else if (s.merge) body = copy(s.merge(copy(there), copy(body), agreed && copy(agreed)));
        dirty = dirty && JSON.stringify(body) !== JSON.stringify(there);
        agreed = there; version = got ? got.version : 0;
        if (!busy) tell(dirty ? "waiting" : "saved");
        if (JSON.stringify(body) !== was && s.changed) s.changed(copy(body));
      })().finally(() => { reading = null; });
      return reading;
    }
    function send(last) {
      clearTimeout(timer);
      if (busy) return busy;
      if (!dirty || state === "refused") return Promise.resolve();
      busy = (async () => {
        try {
          if (canWrite === null) await firstRead;
          if (!canWrite) { dirty = false; tell("refused"); return; }
          for (let lost = 0; dirty;) {
            if (reading) await reading.catch(() => { /* asked again below */ });  // an older answer must not come in over a newer save
            if (version === null) { await read(); continue; }
            const out = JSON.stringify(body);
            dirty = false; tell("saving");
            try { version = (await putDoc(k, JSON.parse(out), version, last)).version; agreed = JSON.parse(out); lost = 0; }
            catch (e) {
              dirty = true;
              if (e.code !== "stale" || ++lost > TRIES) throw e;
              await read();
            }
          }
          said = false; tell("saved");
        } catch (e) {
          tell(e.link ? "refused" : "unsaved");
          if (!said) { said = true; if (s.failed) s.failed(e); else toast(e.link ? "Not saved: this page is no longer signed in." : "Could not save. It is kept here and tried again.", {tone: "bad"}); }
          if (!e.link) timer = setTimeout(send, RETRY_MS);
        }
      })().finally(() => { busy = null; if (dirty && state === "saved") plan(); });
      return busy;
    }
    const plan = () => { clearTimeout(timer); timer = setTimeout(send, wait); };
    const mine = Object.freeze({
      ready: read().then(() => true, () => false),  // true when it is known what Beacon keeps
      get body() { return copy(body); },
      save(next) {
        if (canWrite === false || state === "refused" || JSON.stringify(next) === JSON.stringify(body)) return;
        body = copy(next); dirty = true;
        if (!busy) { tell("waiting"); plan(); }
      },
      flush: () => send(),
      state: () => state,
    });
    held.set(k, {merge: s.merge ? (there, mine) => s.merge(copy(there), copy(mine), null) : null, waits: () => (dirty || !!busy) && state !== "refused", last: () => { if (dirty) send(true); },
      again: () => { (busy || Promise.resolve()).then(() => (busy ? null : read())).catch(() => { /* what is shown stays */ }); }});
    return mine;
  }
  const reread = (keys) => { for (const k of keys) if (held.has(k)) held.get(k).again(); };
  if (local) local.onChange((k) => { reread([k]); if (theLive) theLive.now(); });

  /* ---- one tap, one undo (docs/kit.md) ----
     tap([{put: key, body, version}, {drop: key, version}, {queue: kind, id, title}, {unqueue: kind, id}]): everything one tap writes,
     all of it or nothing. Resolves with {run, results, undo}; `undo()` takes all of it back, or rejects and changes nothing: `code`
     "started" (a session has the card; details.link), "changed" (details.what), "already_undone". `undo` is null when nothing was written. */
  async function tap(steps) {
    const got = await call(base + "_do", {method: "POST", body: {steps}}), keys = steps.map((x) => x.put || x.drop).filter(Boolean), cards = steps.some((x) => x.queue || x.unqueue);
    const after = () => { reread(keys); return cards ? qRead() : null; };
    await after();
    return Object.freeze({run: got.run, results: got.results, undo: got.run ? async () => {
      try { return await call(base + "_undo/" + enc(got.run), {method: "POST"}); }
      finally { await after(); }  // refused, too: something is not as this page shows it
    } : null});
  }
  /* The toast of a tap, with its Undo: undoToast("Picked, and queued", await tap([...]), {done: () => R.go(...)}). `done` runs after an
     Undo that worked; what stopped one is said here. */
  function undoToast(words, tapped, opts) {
    const o = opts || {};
    return toast(words, tapped && tapped.undo ? {ms: o.ms, action: {label: "Undo", run: async () => {
      try { await tapped.undo(); if (o.done) await o.done(); else toast("Undone."); }
      catch (e) { toast(undoStopped(e), {tone: "bad", ms: 7000}); if (theLive) theLive.now(); }
    }}} : {ms: o.ms});
  }
  const undoStopped = (e) => (e.code === "started" ? "A session has it already, so nothing was undone." : e.code === "changed" ? `Not undone: ${(e.details && e.details.what) || "it"} was changed since.`
    : e.code === "already_undone" ? "That was undone already." : e.code === "no_tap" ? "That can no longer be undone." : "Could not undo it. Try again.");

  /* ---- a file of one's own (docs/kit.md): this page's documents in one file, from a website to Beacon and back ----
     On the gear's sheet, on a website and where tool.json says `own_file`. Loading is one tap, with Undo. */
  const FILE = "beacon-tool", MOST = 200;  // technical: what one tap may write (`taps.MAX_STEPS`)
  async function saveFile() {
    const keys = (await call(base + "_docs?prefix=")).keys.map((x) => x.key).filter((x) => x !== "headline");
    const docs = keys.length ? (await call(base + "_docs?keys=" + keys.map(enc).join(","))).docs : {};
    if (!keys.length) return toast("There is nothing here to save yet.");
    const url = URL.createObjectURL(new Blob([JSON.stringify({format: FILE, v: 1, tool: name, made: dayNow, docs}, null, 1)], {type: "application/json"}));
    const a = h("a", {href: url, download: `${name}-${dayNow}.json`});
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return null;
  }
  async function loadFile(file) {
    let got = null;
    try { got = JSON.parse(await file.text()); } catch (e) { /* said below */ }
    const docs = got && got.format === FILE && got.v === 1 && got.docs && typeof got.docs === "object" ? got.docs : null;
    if (!docs) return toast("That is not a file saved from a page like this.", {tone: "bad"});
    if (got.tool !== name && !oldNames.includes(got.tool)) return toast(`That file is from ${got.tool}, not from ${pageTitle || name}.`, {tone: "bad"});
    const steps = [], has = new Map((await call(base + "_docs?prefix=")).keys.map((x) => [x.key, x.version]));
    for (const [k, body] of Object.entries(docs)) {
      if (k === "headline" || !body) continue;
      const there = has.has(k) ? await readDoc(k) : null, mine = there && held.has(k) && held.get(k).merge ? held.get(k).merge(there.body, body) : body;
      if (!there || JSON.stringify(there.body) !== JSON.stringify(mine)) steps.push({put: k, body: mine, version: there ? there.version : 0});
    }
    if (!steps.length) return toast("Everything in that file is here already.");
    if (steps.length > MOST) return toast(`That file holds ${steps.length} changes; one load takes ${MOST}.`, {tone: "bad"});
    const over = steps.filter((x) => x.version).length, fresh = steps.length - over;
    if (!(await confirm("Load this file?", {yes: "Load", text: [fresh ? `${fresh} new here.` : "", over ? `${over} here ${over === 1 ? "is" : "are"} replaced or added to.` : "", "You can undo it."].filter(Boolean).join(" ")}))) return null;
    try { const t = await tap(steps); if (theLive) await theLive.now(); undoToast("Loaded.", t); }
    catch (e) { toast(e.text || "Could not load it. Nothing was changed.", {tone: "bad"}); }
    return null;
  }

  /* ---- the people (docs/kit.md) ----
     who(key) -> {key, name, colour, known, owner, reader}: a person as `_me` names them; a key nobody has gets its own word and no colour.
     ui.who(el, key): gives an element their colour, `--who`, and `--who-ink` for words on it. */
  const wordOf = (k) => { const w = String(k || "").replace(/-/g, " "); return w ? w[0].toUpperCase() + w.slice(1) : ""; };
  function who(k) {
    const p = people.find((x) => x.key === k);
    return {key: k, name: p ? p.name : wordOf(k), colour: (p && p.colour) || null, known: !!p, owner: !!k && k === ownerKey, reader: !!k && k === readerKey};
  }
  const inkOn = (hex) => {  // black or white, whichever reads better on it
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? "#FFFFFF" : "#0B0C0F";
  };
  const NOBODY = {dark: "#9EA5B2", light: "#5B6270"};
  function paintWho(el, k) {
    const c = who(k).colour || NOBODY;
    el.dataset.who = String(k || "");
    for (const t of ["dark", "light"]) { el.style.setProperty(`--who-${t}`, c[t]); el.style.setProperty(`--who-${t}-ink`, inkOn(c[t])); }
    return el;
  }

  /* ---- Queue this, drawn (`ui.queueThis`) ----
     One read of the page's Queue is shared by every button on it; a tap writes the card, then the read is made again. */
  const qNo = () => Promise.reject(fail(403));
  const queueCard = (kind, item) => (linked || framed) ? qNo()
    : call(base + "_queue/" + enc(kind), {method: "POST", body: {id: item && item.id, title: item && item.title}});
  const queuedRead = () => (linked || framed) ? qNo() : call(base + "_queue");
  const qHub = {q: null, failed: false, link: false, reading: null, subs: new Set()};
  function qRead() {
    if (qHub.reading) return qHub.reading;
    const done = () => { qHub.reading = null; for (const draw of [...qHub.subs]) draw(); };
    return (qHub.reading = queuedRead().then(
      (x) => { qHub.q = x; qHub.failed = qHub.link = false; done(); },
      (e) => { qHub.failed = true; qHub.link = !!(e && e.link); done(); }));
  }
  /* ui.queueThis(kind, {id, title}, {label}) -> an element: a "Queue this" button for a row (a kind of the page's
     queue.json); once that card is queued, "Queued · waits for <cards> / ready to start" with the way to it, Take back while
     nobody started it and, once it is started, its session. Nothing at all where Beacon offers no queue (`_me.can.queue`). */
  function queueThis(kind, item, o) {
    const opts = o || {}, el = h("div.bp-queue");
    let busy = false, seen = false;
    const holder = () => (qHub.q && qHub.q.page && qHub.q.page.title) || "the Queue";
    const draw = () => {
      if (seen && !el.isConnected) { qHub.subs.delete(draw); return; }
      seen = seen || el.isConnected;
      if (!can || !can.queue || qHub.link) { el.replaceChildren(); return; }
      if (!qHub.q && !qHub.reading && !qHub.failed) qRead();
      const cards = (qHub.q && qHub.q.cards) || [], have = cards.find((c) => c.kind === kind && c.id === item.id);
      if (have) {
        const waits = (have.waits_for || []).map((k) => { const c = cards.find((x) => x.key === k); return c ? String(c.title || k) : k; });
        const queued_ = !have.state || have.state === "queued";
        el.replaceChildren(h("span.bp-queue-state", ...(queued_ ? [h("strong", "Queued"), " · " + (waits.length ? "waits for " + waits.join(", ") : "ready to start")] : [h("strong", have.state === "starting" ? "Starting" : "Started")])),
          h("a.link", {href: have.open}, `Open in ${holder()} ›`),
          ...(/^(https?|t3code):\/\//.test(have.link || "") ? [h("a.link", {href: have.link, rel: "noopener"}, "Session ›")] : []),
          ...(queued_ ? [h("button.quiet", {type: "button", disabled: busy, onclick: back}, "Take back")] : []));
        return;
      }
      el.replaceChildren(h("button.quiet.accent", {type: "button", disabled: busy, onclick: add}, opts.label || "Queue this"),
        ...(qHub.failed ? [h("span.muted", " The Queue cannot be read right now.")] : []));
    };
    async function turn(run) { busy = true; draw(); try { await run(); } finally { busy = false; await qRead(); draw(); } }
    const add = () => turn(async () => {
      try {
        const got = await queueCard(kind, item);
        toast(got.created ? `Queued. Start it from ${holder()}.` : "That card is already waiting.");
      } catch (e) {
        toast(e.link ? "Only the owner's own app or browser can queue." : e.code === "bad_id" ? "Beacon did not take that id." : "Could not queue.", {tone: "bad"});
      }
    });
    const back = () => turn(async () => {
      try { undoToast("Taken back.", await tap([{unqueue: kind, id: item.id}])); }
      catch (e) { toast(e.code === "started" ? "A session has it already, so it stays." : "Could not take it back.", {tone: "bad"}); }
    });
    qHub.subs.add(draw);
    draw();
    return el;
  }
  function out(href, words) {
    const slot = h("span.bp-out-slot"), opts = {name: words || ""};
    const draw = () => { const mark = window.BeaconFrame.out(href, opts); if (mark) slot.replaceChildren(mark); };
    if (window.BeaconFrame) draw(); else loadPart("frame").then(draw, () => { /* the row's own words still say it */ });
    return slot;
  }
  /* The one line a list shows when it holds nothing: empty("No sessions are waiting.") */
  const empty = (words) => h("p.bp-empty", String(words));

  /* The router: a page's places and entries as addresses with history.
       const R = BeaconPage.router({
         places: ["now", {at: "accounts", entries: true}, ...],  // `entries`: it has entries, `#accounts/<id>`
         more: ["wishlist", ...],                                  // places a page drew as screens: `route.more` names them
         screens: [{at: "edit", name: "Edit recipe", entries: true}, ...],  // an editor or the like, over whatever place is under it
         old: {forecast: "ahead", spending: ["trends", {seg: "month"}], s: (rest) => "now/" + rest},
         remember: "place",                // keep only the place between visits, not the entry that was open
         sheets: {add: () => ({title: "Add a transaction", body: node})},
         settings: () => ({title: "What to search for", body: node}),   // the page's own rows on the gear's sheet, drawn when it opens
         device: () => [{keep: "sort", label: "Sort people by", choices: [["name", "Name"], ["talked", "Last talked"]], fallback: "name"}],
                                            // what this device keeps (`keep`) that is a setting; without `choices` a switch
         actions: (route) => [{key: "scope", label: "Whose tree", text: "Mine · Proven", icon: "filter", onClick: ({key, route, from}) => ...},
                              {key: "find", label: "Search", icon: "search", on: false, count: 0, onClick: ...}],
                                            // the page's own keys in the bar, left of Refresh (here and in the phone app)
         counts: () => ({buy: 3}),         // a number on a tab, read with the bar (`R.bar()`); 0 or none: no number
         tabs: () => [{at: "queue", name: "Sessions"}],  // this layout's own tabs (a monitor's, say) in place of tool.json's; null: tool.json's
         barTitle: (route) => "Mum's tree",  // the bar's name in place of tool.json's `title`, if the page wants another
         onRoute: (route, prev) => draw(route),
       });
       ...read what the first screen needs...
       R.start();
     The bar over the page is the kit's: its title and tabs come from `title` and `tabs` in tool.json (the first five
     show, the rest are under More), so a place is named there and nowhere else. The address `#settings`, where the page has no
     such place, opens its first screen with the gear's sheet up.
     An address is `#place` or `#place/entry` (an entry's id is the rest of the address). Opening an entry, or one of
     `screens`, adds one history step above its place, so Back steps out of it; switching place replaces the
     step, so Back never walks between places. A sheet is a step too: Back closes it. `go(address)` is the one way
     to move and decides which of those applies; a plain `<a href="#place/entry">` goes through it. `go(address, {over: true})`
     puts an entry or a screen one step above the open one instead of in its place, so Back returns to that one and names it
     (a record from a person, an image from its record). The last address
     and whatever the page keeps with `keep()` (a range, a filter: names and choices, never personal data) come back
     on a cold load from `BeaconPage.store`. A route is {place, entry, more, at, up} (`things` and `thing` are the old words for `entries`
     and `entry`, and still work): `more` names one of `more` or `screens` (then `place` is null), `at` is the address
     without `#`, `up` the place Back leads to (null at a place).
     The bar is the page's to shape: `actions` and `barTitle` are
     read again on every move and on `R.bar()` (after the page changed what they say without a move). A key with `text` is a pill, one
     with only `icon` (search, add, edit, more, menu, filter, check, close, repeat) a round key; at most six. A tap runs its `onClick`
     (`from` is the button on the web, null in the app); in the app the app's bar draws them and a tap comes back as the window event
     `beacon:action` ({detail: {key}}). */
  let theRouter = null;
  function router(spec) {
    if (theRouter) throw new Error("one router a page");
    const s = spec || {};
    const norm = (more) => (p) => (typeof p === "string" ? {at: p, entries: false, more} : {at: String(p.at), name: p.name || "", entries: !!(p.entries || p.things), more});
    const places = (s.places || []).map(norm(false)).concat((s.more || []).map(norm(true))), screens = (s.screens || []).map(norm(true));
    if (!places.length) throw new Error("a router needs a place");
    const home = places[0].at;
    const VIEW = "_view";
    const find = (list, at) => list.find((p) => p.at === at) || null;
    const decode = (x) => { try { return decodeURIComponent(x); } catch (e) { return x; } };
    const encEntry = (t) => String(t).split("/").map(encodeURIComponent).join("/");
    const isKeyLink = (hash) => /(?:^#|&)k=/.test(hash || "");
    const depth = () => (history.state && Number.isInteger(history.state.bp) ? history.state.bp : 0);
    const stamped = () => !!history.state && Number.isInteger(history.state.bp);
    const kept = {};
    const asksSettings = () => /^#settings(\/|$)/.test(location.hash || "") && !parse(location.hash);
    let cur = null, last = home, from = home, came = null, pending = null, sheetOn = null, opener = null, host = null,
      curDepth = 0, saved = "", started = false;

    /* "#accounts/Cash%20App" -> {place: "accounts", entry: "Cash App", more: null, at: "accounts/Cash%20App"}; null
       for an address this page does not have. An old address answers with its new home (and what it keeps). */
    function parse(hash, noOld) {
      const raw = isKeyLink(hash) ? "" : String(hash || "").replace(/^#/, "").split("?")[0];
      const cut = raw.indexOf("/"), headPart = cut < 0 ? raw : raw.slice(0, cut), id = cut < 0 ? "" : decode(raw.slice(cut + 1));
      const tab = find(places, headPart), p = tab || find(screens, headPart);
      if (p) {
        const entry = p.entries && id ? id : null;
        return {place: p.more ? null : p.at, entry, thing: entry, more: p.more ? p.at : null, at: p.at + (entry ? "/" + encEntry(entry) : "")};
      }
      const old = !noOld && s.old && Object.prototype.hasOwnProperty.call(s.old, headPart) ? s.old[headPart] : null;
      if (!old) return null;
      const to = typeof old === "function" ? old(id) : old;
      const r = parse("#" + (Array.isArray(to) ? to[0] : to), true);
      if (r && Array.isArray(to) && to[1] && typeof to[1] === "object") r.keep = to[1];
      return r;
    }
    /* the tab a route is at: its place, or null on one of `screens` */
    const tabOf = (r) => r.place || (find(places, r.more) ? r.more : null);
    /* what Back names where this entry was opened over another one: that one's name */
    const under = () => (history.state && typeof history.state.over === "string" && history.state.over) || "";
    const step = (bp) => (under() ? {bp, over: under()} : {bp});
    const up = (r) => { const tab = tabOf(r); return !tab ? from : r.entry ? tab : null; };
    /* a place's name: tool.json's, else its address in words (a page published before it listed its tabs) */
    const words = (at) => { const w = String(at).replace(/-/g, " "); return w ? w[0].toUpperCase() + w.slice(1) : ""; };
    /* the tabs of this layout: the page's own choice (`tabs`), else tool.json's */
    const tabsNow = () => { let own = null; try { own = typeof s.tabs === "function" ? s.tabs() : null; } catch (e) { console.error(e); } return Array.isArray(own) ? own : pageTabs; };
    const label = (at) => (tabsNow().find((t) => t.at === at) || pageTabs.find((t) => t.at === at) || {}).name || (find(screens, at) || {}).name || words(at);
    const routeNow = () => Object.assign({}, cur, {up: up(cur)});
    /* Where the reader is, for the app's bar: the page's title, the place's name, the address, and whether a sheet is up. */
    let told = "";
    /* ---- the page's own keys and name in the bar (`actions`, `barTitle`) ---- */
    const KEY = /^[a-z0-9][a-z0-9_-]{0,39}$/, MAX_KEYS = 6;  // technical: one bar's width on a phone
    let keysNow = [], titleNow = "";
    function readBar() {
      const route = cur ? routeNow() : null;
      let list = [];
      try { list = typeof s.actions === "function" && route ? s.actions(route) : []; } catch (e) { console.error(e); }
      keysNow = (Array.isArray(list) ? list : []).filter((a) => a && KEY.test(String(a.key)) && typeof a.label === "string" && a.label.trim())
        .slice(0, MAX_KEYS).map((a) => ({key: String(a.key), label: a.label.trim(), icon: typeof a.icon === "string" ? a.icon : "",
          text: typeof a.text === "string" ? a.text.trim() : "", on: a.on === true ? true : a.on === false ? false : null,
          count: Number.isInteger(a.count) && a.count > 0 ? a.count : 0, onClick: typeof a.onClick === "function" ? a.onClick : null}));
      let t = "";
      try { t = typeof s.barTitle === "function" && route ? s.barTitle(route) : ""; } catch (e) { console.error(e); }
      titleNow = typeof t === "string" ? t.trim() : "";
    }
    function runKey(k, from) {
      const a = started && keysNow.find((x) => x.key === k);
      if (!a || !a.onClick) return;
      try { a.onClick({key: k, route: routeNow(), from: from || null}); } catch (e) { console.error(e); }
    }
    window.addEventListener("beacon:action", (ev) => { const d = ev && ev.detail; if (d && typeof d.key === "string") runKey(d.key, null); });
    const wire = (a) => Object.assign({key: a.key, label: a.label}, a.icon ? {icon: a.icon} : null, a.text ? {text: a.text} : null,
      a.on !== null ? {on: a.on} : null, a.count ? {count: a.count} : null);
    function tell() {
      if (!bridge || !cur || !whoKnown) return;  // the names come with the sign-in check, which says this again
      const m = {t: "place", title: pageTitle, label: label(tabOf(cur) || cur.more), at: cur.at, up: under() || label(up(cur) || ""), sheet: !!sheetOn};
      if (keysNow.length) m.keys = keysNow.map(wire);
      if (titleNow) m.bar_title = titleNow;
      const v = JSON.stringify(m);
      if (v !== told) { told = v; toApp(m); }
    }

    /* ---- what the device remembers: the last address and the page's own choices ---- */
    function remember() {
      const v = JSON.stringify({place: from, at: s.remember === "place" ? from : cur.at, keep: kept});
      if (v !== saved) { saved = v; store.set(VIEW, JSON.parse(v)); }
    }
    function keep(k, v) {
      if (v === null || v === undefined) delete kept[k];
      else if (typeof v === "string" || typeof v === "boolean" || (typeof v === "number" && Number.isFinite(v))) kept[k] = v;
      else return false;
      if (cur) remember();
      return true;
    }

    /* ---- the address changed, or should be drawn again ---- */
    function emit() {
      let r = parse(location.hash);
      if (asksSettings()) setTimeout(openSettings, 0);
      const known = !!r;
      if (!r) r = parse("#" + last, true) || parse("#" + home, true);  // a key link, or an address the page no longer has
      if (location.hash !== "#" + r.at && (known || !isKeyLink(location.hash))) history.replaceState(history.state, "", "#" + r.at);
      if (r.keep) { for (const [k, v] of Object.entries(r.keep)) keep(k, v); delete r.keep; }
      const prev = cur ? routeNow() : null;
      cur = r;
      curDepth = depth();
      if (tabOf(r)) from = last = tabOf(r);
      const want = (history.state && history.state.sheet) || null;
      if (want !== sheetOn) { sheetOn = want; drawSheet(false); }
      remember();
      const moved = !prev || prev.at !== r.at;
      let y = 0;
      if (came && came.at === r.at) { y = came.y; came = null; }
      if (!prev && resumed) y = resumed.y;
      /* beside the open entry the list stays where it is (the wide layout shows both) */
      const beside = prev && tabOf(r) && tabOf(prev) === tabOf(r) && !!document.querySelector(".bp-panes") &&
        window.matchMedia && matchMedia("(min-width: 1100px)").matches;
      // after a new version loaded off screen: its later reads may put a line above, so he finds the scroll he left
      const again = resumed && document.visibilityState === "hidden";
      const settle = () => { if (again) window.scrollTo(0, resumed.y); else if (moved && !beside) window.scrollTo(0, y); sayReady(); };
      readBar();
      tell();
      drawBar();
      let out;
      try { out = typeof s.onRoute === "function" ? s.onRoute(routeNow(), prev) : null; } catch (e) { console.error(e); }
      if (typeof s.actions === "function" || typeof s.barTitle === "function") { readBar(); tell(); drawBar(); }  // what the screen just set
      if (theLive) theLive.drew();
      if (out && typeof out.then === "function") out.then(settle, settle); else settle();
    }

    /* ---- moving about ---- */
    /* A place: never a new entry. From an entry or a sheet, first step back down to the place's own step. */
    function toPlace(k) {
      const to = "#" + k, d = depth();
      came = null;
      if (d > 0) {
        pending = {at: 0, run: () => { if (location.hash !== to) history.replaceState({bp: 0}, "", to); emit(); }};
        history.go(-d);
        return;
      }
      if (location.hash !== to || !stamped()) history.replaceState({bp: 0}, "", to);
      emit();
      window.scrollTo(0, 0);
    }
    function go(address, how) {
      const r = parse("#" + String(address === undefined || address === null ? "" : address).replace(/^#/, ""));
      if (!r || !started) return false;
      if (r.keep) for (const [k, v] of Object.entries(r.keep)) keep(k, v);  // an old address brings its choices
      if (!r.entry && tabOf(r)) { toPlace(tabOf(r)); return true; }
      /* an entry, or one of `screens`: one step above its place */
      const to = "#" + r.at, d = depth(), base = tabOf(r) || from;
      if (location.hash === to && !sheetOn) return true;
      if (location.hash === to) { closeSheet(); return true; }
      const atPlace = cur && !up(cur);
      if (how && how.over && d > 0 && !atPlace && !sheetOn && base === from) {
        history.pushState({bp: d + 1, over: label(cur.more || tabOf(cur))}, "", to);
        emit();
      } else if (d === 0 && atPlace) {
        came = {at: cur.at, y: window.scrollY};
        if (tabOf(cur) !== base) history.replaceState({bp: 0}, "", "#" + base);
        history.pushState({bp: 1}, "", to);
        emit();
      } else if (d === 0 || base === from) {  // another entry of the same place, or a link that opened on an entry
        history.replaceState(step(d), "", to);
        emit();
      } else {  // an entry of another place: down to the place's step, change the place, open the entry
        pending = {at: 0, run: () => { history.replaceState({bp: 0}, "", "#" + base); history.pushState({bp: 1}, "", to); emit(); }};
        history.go(-d);
      }
      return true;
    }
    /* Out of an entry or one of `screens`: the step below when this page added one, else its place. */
    function back() {
      if (depth() > 0) history.back();
      else toPlace((cur && up(cur)) || home);
    }
    /* A step the browser added itself (the address bar, old code setting location.hash): it gets its depth, and
       the grammar then decides where it belongs. */
    function adopt() {
      const r = parse(location.hash), was = curDepth, atPlace = cur && !up(cur);
      history.replaceState({bp: was + 1}, "", location.href);
      if (!r) { if (asksSettings()) setTimeout(openSettings, 0); toPlace(last); return; }
      if (!r.entry && tabOf(r)) { toPlace(tabOf(r)); return; }
      if (was === 0 && atPlace && (tabOf(r) || from) === from) { came = {at: cur.at, y: window.scrollY}; emit(); return; }
      pending = {at: was, run: () => go(r.at)};
      history.go(-1);
    }
    function sync() {
      if (!started) return;
      if (pending) {  // a step down is on its way: act when it has arrived, not on an event from before it
        if (depth() !== pending.at || !stamped()) return;
        const run = pending.run;
        pending = null;
        run();
        return;
      }
      if (!stamped()) { adopt(); return; }
      const want = (history.state && history.state.sheet) || null;
      if (cur && location.hash === "#" + cur.at && want === sheetOn && depth() === curDepth) return;
      const closed = sheetOn && !want;
      emit();
      if (closed && opener && opener.isConnected) opener.focus();
    }
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    document.addEventListener("click", (ev) => {  // a plain link to one of the page's addresses
      if (!started || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      const a = ev.target && ev.target.closest ? ev.target.closest("a[href^='#']") : null;
      if (!a || !parse(a.getAttribute("href"))) return;
      ev.preventDefault();
      go(a.getAttribute("href"));
    });

    /* ---- a sideways swipe: the next tab, or the one before ----
       Off inside an entry, under a sheet, and where what is touched moves sideways itself: a box that scrolls sideways, a field, whatever
       takes the finger for its own use (`touch-action: none` or `pan-y`: the chart, the floor plan), or anything in
       `[data-sideways]`. */
    const SWIPE = {far: 60, ms: 700, edge: 24};  // technical: how far and how fast; the screen's edge is the phone's own Back
    let finger = null;
    const tabSwipes = () => started && cur && !sheetOn && !up(cur);
    function movesSideways(n) {
      for (; n && n.nodeType === 1 && n !== document.body; n = n.parentElement) {
        if (n.matches("input, textarea, select, dialog") || n.getAttribute("data-sideways") !== null || n.isContentEditable) return true;
        const css = getComputedStyle(n);
        if (/^(none|pan-y|pan-up|pan-down)/.test(css.touchAction || "")) return true;
        if (/auto|scroll/.test(css.overflowX || "") && n.scrollWidth > n.clientWidth + 1) return true;
      }
      return document.documentElement.scrollWidth > window.innerWidth + 1;
    }
    document.addEventListener("touchstart", (ev) => {
      const t = ev.touches && ev.touches.length === 1 ? ev.touches[0] : null;
      finger = t && tabSwipes() && t.clientX > SWIPE.edge && t.clientX < window.innerWidth - SWIPE.edge && !movesSideways(ev.target)
        ? {x: t.clientX, y: t.clientY, at: Date.now()} : null;
    }, {passive: true});
    document.addEventListener("touchcancel", () => { finger = null; }, {passive: true});
    document.addEventListener("touchend", (ev) => {
      const f = finger, t = ev.changedTouches && ev.changedTouches[0];
      finger = null;
      if (!f || !t || ev.defaultPrevented || !tabSwipes() || Date.now() - f.at > SWIPE.ms) return;
      const dx = t.clientX - f.x, dy = t.clientY - f.y;
      if (Math.abs(dx) < SWIPE.far || Math.abs(dx) < 2 * Math.abs(dy)) return;
      const tabs = barTabs(), to = tabs[tabs.findIndex((x) => x.on) + (dx < 0 ? 1 : -1)];
      if (to && tabs.some((x) => x.on)) go(to.href);
    }, {passive: true});

    /* The app's Back, when its bar says Back goes to a place of this page, or a sheet is up. */
    window.addEventListener("beacon:back", () => { if (!started) return; if (sheetOn) closeSheet(); else if (cur && up(cur)) back(); });

    /* ---- sheets over the page (More, and the page's own): each is a history step, so Back closes it ---- */
    function openSheet(kind) {
      if (!started || sheetOn || (kind !== "more" && kind !== "settings" && !(s.sheets && typeof s.sheets[kind] === "function"))) return;
      opener = document.activeElement;
      sheetOn = kind;
      history.pushState({...step(depth() + 1), sheet: kind}, "", location.href);
      curDepth = depth();
      drawSheet(true);
      tell();
    }
    function closeSheet() {
      if (history.state && history.state.sheet) history.back();
      else { sheetOn = null; drawSheet(false); tell(); }
    }
    const moreBody = () => h("div.bp-rows", barTabs().slice(window.BeaconFrame.shown()).map((t) => h("a.bp-row", {href: t.href, "aria-current": t.on ? "page" : null},
      h("span.bp-row-main", h("span.bp-row-title", t.label), t.about ? h("span.bp-row-detail", t.about) : null),
      h("span.bp-chev", {"aria-hidden": "true"}, "›"))));
    function drawSheet(focus) {
      if (!host) { host = h("div.bp-sheets"); document.body.append(host); }
      let made = null;
      if (sheetOn === "settings") {
        host.replaceChildren();
        if (!window.BeaconSettings) { loadPart("settings").then(() => { if (sheetOn === "settings") drawSheet(focus); }, closeSheet); return; }  // a reload with it up
        const device = (typeof s.device === "function" ? s.device() : []).map((d) => {
          const now = Object.prototype.hasOwnProperty.call(kept, d.keep) ? kept[d.keep] : d.fallback;
          return Object.assign({}, d, {value: d.choices ? now : !!now, set: (v) => { keep(d.keep, d.choices ? v : v ? "1" : null); emit(); }});
        });
        const panel = settingsPanel(closeSheet, {device, own: typeof s.settings === "function" && !linked ? s.settings() : null});
        host.append(panel);
        if (focus) panel.bpFocus();
        return;
      }
      if (sheetOn === "more") made = {title: "More", body: moreBody()};
      else if (sheetOn && s.sheets && typeof s.sheets[sheetOn] === "function") made = s.sheets[sheetOn](routeNow());
      host.replaceChildren();
      if (!made) return;
      const title = String(made.title || "");
      host.append(h("div.sheet-back", {onclick: (ev) => { if (ev.target === ev.currentTarget) closeSheet(); }},
        h("div.sheet.bp-sheet", {role: "dialog", "aria-modal": "true", "aria-label": title,
          onkeydown: (ev) => { if (ev.key === "Escape") closeSheet(); }},
          h("div.bp-sheet-head", h("h2", title), h("button.secondary.bp-close", {type: "button", onclick: closeSheet}, "Close")),
          made.body)));
      if (focus) { const b = host.querySelector(".bp-close"); if (b) b.focus(); }
    }

    /* ---- the parts a page puts on screen ---- */
    /* The wide layout: the place's list in the middle and the open entry on its right. On a phone the open entry
       takes the screen. panes(list, entry): `entry` is null when none is open. */
    const panes = (list, entry) => box("div.bp-panes" + (entry ? ".has-entry.has-thing" : ""), box("section.bp-list", list),
      entry ? box("section.bp-pane", entry) : null);

    /* The first screen: the address asked for, else the one last used on this device (an entry is put back above its
       place, so Back steps out of it). */
    function start() {
      if (started) return;
      started = true;
      try { history.scrollRestoration = "manual"; } catch (e) { /* the browser keeps its own */ }
      // a section whose id is the address (`#now`) would be scrolled to once the page has loaded, under the bar
      if (document.readyState !== "complete") window.addEventListener("load", () => setTimeout(() => window.scrollTo(0, 0), 0), {once: true});
      const v = store.get(VIEW, null) || {};
      if (v.keep && typeof v.keep === "object") for (const [k, val] of Object.entries(v.keep)) keep(k, val);
      if (typeof v.place === "string" && find(places, v.place)) last = from = v.place;
      const r = parse(location.hash), wants = asksSettings();
      if (r) {
        if (!stamped()) history.replaceState({bp: 0}, "", "#" + r.at);
      } else if (!isKeyLink(location.hash)) {  // a key link keeps its address until the reader moves
        const was = typeof v.at === "string" && s.remember !== "place" ? parse("#" + v.at, true) : null;
        history.replaceState({bp: 0}, "", "#" + last);
        if (was && up(was)) history.pushState({bp: 1}, "", "#" + was.at);
      }
      emit();
      if (wants) openSettings();
    }

    /* What the bar shows: the tabs tool.json lists (a page published before it listed any: its places), the one that is open
       marked, also while one of its entries is open. */
    function barTabs() {
      const r = cur || parse(location.hash) || parse("#" + ((store.get(VIEW, null) || {}).place || ""), true) || parse("#" + home), on = tabOf(r) || from;
      const said = tabsNow().filter((t) => find(places, t.at));
      let n = {};
      try { n = (typeof s.counts === "function" && s.counts()) || {}; } catch (e) { console.error(e); }
      return (said.length ? said : places.map((p) => ({at: p.at, name: label(p.at)}))).map((t) => ({label: t.name, about: t.about || "", href: "#" + t.at, count: n[t.at] || 0,
        on: on === t.at, entry: !!up(r), onClick: () => { if (!go(t.at)) location.hash = "#" + t.at; }}));
    }
    routerTell = tell;
    routerSettings = () => { if (started) openSheet("settings"); return started; };  // not started: the page's own data did not come
    routerBar = () => {
      const tabs = barTabs(), r = cur && up(cur);
      return Object.assign({tabs, top: tabs[0] ? {href: tabs[0].href, onClick: tabs[0].onClick} : null,
        back: r && !bridge ? {label: under() || label(r), onClick: back} : null, onMore: started ? () => openSheet("more") : null,
        keys: keysNow.map(wire), onKey: runKey}, titleNow ? {title: titleNow} : null);
    };
    drawBar();

    theRouter = Object.freeze({
      start, go, back, panes, keep,
      /* what the page kept with keep(), or `fallback` */
      kept: (k, fallback) => (Object.prototype.hasOwnProperty.call(kept, k) ? kept[k] : fallback),
      /* where the reader is: {place, entry, more, at, up} */
      route: () => (cur ? routeNow() : null),
      /* address("accounts", "Cash App") -> "#accounts/Cash%20App" */
      address: (place, entry) => "#" + place + (entry === undefined || entry === null || entry === "" ? "" : "/" + encEntry(entry)),
      label,
      /* open one of the page's own sheets (spec `sheets`), "settings" or "more"; close whichever is open */
      sheet: openSheet, closeSheet,
      /* draw the current screen again (new data), without moving */
      redraw: () => { if (started) emit(); },
      /* read `actions` and `barTitle` again and draw the bar (here, or the app's), without drawing the screen */
      bar: () => { if (!started) return; readBar(); tell(); drawBar(); },
    });
    return theRouter;
  }

  /* ---- the page's line on Home (review R33): the page says what is worth knowing now, Beacon only shows it ---- */
  async function headline(text, opts) {
    const o = opts || {};
    const body = {v: 1};  // `place`: the address (without #) the line opens, one the page lists in its tool.json
    if (typeof text === "string" && text.trim()) {
      body.text = text.trim();
      if (o.tone === "warn" || o.tone === "good") body.tone = o.tone;
      if (typeof o.until === "string") body.until = o.until;
      if (typeof o.place === "string" && o.place.replace(/^#/, "")) body.place = o.place.replace(/^#/, "");
    }
    // `act` {label, place, days}: the block's one button on Home, only when there is something to do; with `days` it holds that long
    // from today, so it can outlive a line that is only true today, or stand without one
    if (o.act && o.act.label) body.act = {label: o.act.label, place: String(o.act.place || "").replace(/^#/, "") || null, ...(o.act.days && dayNow ? {until: new Date(Date.parse(dayNow) + o.act.days * 864e5).toISOString().slice(0, 10)} : {})};
    const same = JSON.stringify(body);
    if (linked || framed || store.get("_headline") === same) return false;  // the owner's session writes it, once per change
    try { await call(base + "_docs/headline", {method: "PUT", body: {body}}); store.set("_headline", same); return true; }
    catch (e) { return false; }  // a card line is never worth an error on the page
  }

  async function readWho() {
    const m = await readMe();
    if (firstVersion === null && m.version) firstVersion = m.version;
    return m;
  }
  const me = () => { const first = firstMe; firstMe = null; return first || readWho(); };
  firstMe = readWho();
  const firstRead = firstMe;
  firstMe.catch(() => { /* signed out or offline: the page says so when it asks */ });

  window.BeaconPage = Object.freeze({
    get name() { return name; }, get hasKey() { return linked && !local; }, framed,
    /* On a website, without Beacon (local.js). */
    local: !!local,
    /* {page, title, version, reader, owner, people, today, write, session, read_only, can: {ask, buttons, queue, start}} */
    me,
    who,
    docs: Object.freeze({
      /* one document's body, or null when there is none */
      get: async (k) => { try { return (await call(base + "_docs/" + enc(k))).body; } catch (e) { if (e.status === 404) return null; throw e; } },
      /* {body, version, updated_at}, or null when there is none: keep `version` for a careful put */
      read: readDoc,
      /* What a tap changes, and a document the page keeps and saves as it goes: `change` and `hold` above. */
      change, hold,
      /* {key: body or null} */
      getMany: async (keys) => (await call(base + "_docs?keys=" + keys.map(enc).join(","))).docs,
      /* Some fields of many documents in one read: {key: {field: value}}, for a list that needs no whole body.
         opts: {where, not}, each {field: value or list of values}. Part of a document: `read` it before a `put`. */
      pick: async (prefix, fields, opts) => (await call(base + "_docs?prefix=" + enc(prefix || "") + "&fields=" + fields.map(enc).join(",")
        + (opts && opts.where ? "&where=" + enc(JSON.stringify(opts.where)) : "")
        + (opts && opts.not ? "&where_not=" + enc(JSON.stringify(opts.not)) : ""))).fields,
      /* [{key, version, updated_at, size}] of the documents whose key starts with prefix */
      list: async (prefix) => (await call(base + "_docs?prefix=" + enc(prefix || ""))).keys,
      /* Replace one document: {key, version, created, updated_at}. With `version` (the one read; 0 when there was
         none) a change made meanwhile is not overwritten: the put rejects with `code` "stale" and
         `details.version`; read again, merge, put again. Without it the last write wins. */
      put: (k, body, version) => putDoc(k, body, version),
    }),
    /* Everything one tap writes, in one go and with one Undo: see `tap` above. */
    tap,
    /* A reader file (tool.json `reader`): the page's own data file, served only to someone who may open the page. */
    file: (path) => call(base + "_files/" + String(path).split("/").map(enc).join("/")),
    /* Start an AI button (`_me.can.buttons`) and wait for it: resolves with {key}, the document the answer was written to. Rejects with
       an Error whose `code` says why: `limit` (today's cap; `details` {per_day, of, resets}), `busy` (another action
       is running), `exists`, `not_configured`, `bad_input`, `payload_too_large`, `failed` (`reason`: a fixed
       phrase), `restarted`; or `link` true when this reader may not start one. */
    action: (n, input) => runAction(n, input),
    /* {state: idle | running | done | failed, key, message, left_today, per_day, resets} */
    actionState: (n) => (linked || framed) ? Promise.reject(fail(403)) : call(base + "_actions/" + enc(n)),
    /* A button's answer was taken (the draft saved, the text copied): counted beside its taps. */
    actionUsed: (n) => { if (!linked && !framed) call(base + "_actions/" + enc(n) + "/used", {method: "POST"}).catch(() => {}); },
    /* Queue a session card from the page's queue.json (`docs/claude-buttons.md`, "Queue a card"): {id, title} only.
       Resolves with {key, created (false: that card was already waiting, unchanged), state, needs (the cards it waits
       for), lock, open (the card on the page that holds the Queue), link (the session, once started), command}. Rejects with `code`
       `bad_id`, `bad_input`, `not_configured`, or `link` true when this reader may not queue. Nothing starts. */
    queue: queueCard,
    /* {cards: [{key, title, state, lock, open, link?, thread?, started_at?, waits_for, kind?, id?}], locks}: this page's
       cards that are not done (with the kind and id it queued), and any other not-done card holding one of its locks. */
    queued: queuedRead,
    /* Beacon's own API (`/v1/...`) or another page's documents (`/p/<page>/_docs...`), as the owner's signed-in session
       only, and only the calls this page lists under `api` in its tool.json (else `code` "page_fence").
       opts: {method, body, ifMatch, headers: {"Idempotency-Key", "X-Beacon-Edited-At"}}. A failed call rejects with
       an Error carrying `status`, `code`, `details`, `text` (Beacon's message) and `link` (401 or 403). */
    api: (path, opts) => {
      if (linked || framed) return Promise.reject(fail(403));
      if (typeof path !== "string" || !(path.startsWith("/v1/") || path.startsWith("/p/"))) return Promise.reject(new Error("path"));
      return call(base + "_api" + path, opts);
    },
    /* fn({away: milliseconds, refresh}) each time the page is shown again (a kept view in the app, a tab brought
       back): the place to read fresh data. `refresh` is true when the page was pulled down in the app: read now,
       however short the time away (`away` is then a day). `live` does this for a page; new published files are taken
       once the page is off screen. */
    onShow: (fn) => { if (typeof fn === "function") showFns.push(fn); },
    /* The page's one refresh (shown again, pulled down, every app.poll_seconds), which draws only what changed: see `live` above. */
    live, fresh,
    store,
    headline,
    /* The phone app, when the page is open inside it. */
    app: Object.freeze({
      inApp: !!bridge,
      version: typeof appInfo.version === "string" ? appInfo.version : null,
      /* A tap one can feel: "tap" (a choice), "tick" (done), "good", "warn". Nothing outside the app. */
      haptic: (kind) => { toApp({t: "haptic", kind: String(kind || "tap")}); },
      /* The first screen is drawn: the app's placeholder goes. A page with a router need not call it (the router
         says so after its first draw); the app stops waiting by itself a moment after the files are in. */
      ready: sayReady,
      /* open({page: "kitchen", at: "r/chili"} | {todo: id} | {project: id} | {record: "thing", id} | {capture: "text"} | {pile: "suggested"} |
         {settings: "things"}): see `openInApp`. */
      open: openInApp,
    }),
    /* "dark" or "light": the app's look inside the app, the device's elsewhere. kit.css follows it by itself. */
    theme: () => root.dataset.theme || (window.matchMedia && matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"),
    motif: () => root.dataset.motif || "purple",
    style: () => root.dataset.style || "card-stock",
    /* The gear's sheet, as a tap on the gear opens it. */
    settings: openSettings,
    about, ask,
    chart,
    series: Object.freeze({points: seriesPoints}),
    /* queueThis(kind, {id, title}, {label}): the Queue this button for a row, with what it says once queued. */
    /* out("/p/money#bills"): the mark a row that leaves the page carries in place of ›: the target's dot and name, and ↗.
       `words`: the name to show, when it is not the page's. */
    ui: Object.freeze({h, box, keep: keepPart, fill, toast, sheet, confirm, hero, placeholder, empty, out, queueThis, table, undoToast, who: paintWho}),
    /* The page's places and entries as addresses with history, and the parts drawn from them: see `router` above. */
    router,
  });
})();
