/* The gear's settings sheet (docs/kit.md "Settings from every page"): one page's Settings, what this device keeps for itself, the
   page's own rows, the rest of the page's Settings, and every Setting with a search. The same file draws it on a tool's page
   (page.js opens it), in the web app (/app/) and as the phone app's settings screen (/app/settings.html).

     BeaconSettings.panel({
       page, title,                     // "money", "Money": whose sheet it is
       api(path, {method, body, ifMatch}),  // a promise; a failed call rejects with {status, code, text, details}. Left out: a key
                                        //   link, which reaches no Setting and sees only this device's rows
       all: true,                       // this caller may change every page's Settings (the web app); a page only its own
       href: (page) => "/app/#settings/" + page, go: (page) => ...   // where another page's Settings are changed
       device: [{label, help, choices: [[value, label]], value, set(value)}],   // what the page keeps on this device
       own: {title, body: node},        // rows of the page's own (a document of the tool)
       app: {send(message)},            // inside the phone app
       local: true,                     // on a website, without Beacon
       file: {save(), load(file)},      // this page's documents to a file and back
       close(), changed(key, value), view(name),
       full: true,                      // a whole screen, not a sheet over a page
     })  -> the element to put on the page; it reads its own data.

   Text goes in as text (textContent), never as HTML. */
(() => {
  "use strict";
  if (window.BeaconSettings) return;
  const LOOK = window.BeaconLocal ? window.BeaconLocal.look : "beacon.look";  // "dark" or "light": this browser's own choice, for every page (page.js and frame.js apply it)
  const read = new Map();  // page -> its rows as last read, shown greyed when Beacon cannot be reached

  function el(tag, cls, attrs, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "checked" || k === "disabled" || k === "selected") n[k] = v;
      else n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const k of kids.flat(Infinity)) if (k !== null && k !== undefined && k !== false && k !== "") n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return n;
  }
  const same = (a, b) => canon(a) === canon(b);
  const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)
    ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));
  const day = (at) => new Date(at).toLocaleDateString("en-US", {month: "short", day: "numeric", year: "numeric"});
  const moment = (at) => `${day(at)}, ${new Date(at).toLocaleTimeString("en-US", {hour: "numeric", minute: "2-digit"})}`;
  function clock(t) {  // "16:00" -> "4:00 PM"
    const m = /^(\d\d):(\d\d)$/.exec(t);
    return m ? `${(Number(m[1]) + 11) % 12 + 1}:${m[2]} ${Number(m[1]) < 12 ? "AM" : "PM"}` : String(t);
  }
  const dollars = (v) => "$" + (v / 1000).toLocaleString("en-US", {minimumFractionDigits: v % 1000 ? 2 : 0, maximumFractionDigits: 2});
  const count = (n, unit) => (unit === "%" ? `${n}%` : !unit ? String(n) : `${n.toLocaleString("en-US")} ${n === 1 && unit.endsWith("s") && unit !== "minutes before" ? unit.slice(0, -1) : unit}`);

  /* A value in words, as its control means it. */
  function say(c, v) {
    if (v === null || v === undefined) return "nothing";
    const named = (x) => ((c.choices || []).find((y) => y.value === x) || {label: String(x)}).label;
    switch (c.type) {
      case "switch": return v ? "On" : "Off";
      case "whole": return typeof v === "number" ? count(v, c.unit) : String(v);
      case "money": return typeof v === "number" ? dollars(v) : String(v);
      case "time": return v ? clock(v) : "Not set";
      case "pick": return v === "" ? named("") : named(v);
      case "some": case "list": return Array.isArray(v) ? (v.length ? v.map(named).join(", ") : "None") : String(v);
      case "hours": return v.start === v.end ? "None" : `${clock(v.start)} to ${clock(v.end)}`;
      case "notices": return (c.choices || []).filter((x) => v[x.value] && v[x.value].on).map((x) => x.label).join(", ") || "None";
      case "text": return String(v) || "Nothing";
      case "layout": return (v.phone || []).map(named).join(", ") || "Nothing";
      default: return typeof v === "string" ? v : JSON.stringify(v);
    }
  }

  // ---- the controls: each gives `save` the whole new value ----
  const range = (c, money) => {
    const w = (n) => (money ? dollars(n) : n.toLocaleString("en-US"));
    return c.max === null || c.max === undefined ? `${w(c.min)} or more` : `${w(c.min)} to ${w(c.max)}`;
  };
  function numberBox(label, v, c, off, save, refuse) {
    const money = c.type === "money", box = el("input", "bp-set-number", {type: "number", inputmode: money ? "decimal" : "numeric", step: money ? "0.01" : "1",
      "aria-label": label, value: money ? String(v / 1000) : String(v), disabled: off, onchange: () => {
        const n = box.value.trim() === "" ? NaN : Math.round(Number(box.value) * (money ? 1000 : 1)), whole = money || Number.isInteger(Number(box.value));
        if (!Number.isFinite(n) || !whole || n < c.min || (Number.isFinite(c.max) && n > c.max)) { refuse(`${money ? "An amount" : "A whole number"}, ${range(c, money)}.`); return; }
        if (n !== v) save(n);
      }});
    return el("span", "bp-set-amount", {}, money ? "$" : null, box, !money && c.unit ? el("span", "bp-set-unit", {}, c.unit) : null);
  }
  const switchBox = (label, on, off, save) => el("button", "bp-set-switch" + (on ? " on" : ""), {type: "button", role: "switch", "aria-checked": String(!!on),
    "aria-label": label, disabled: off, onclick: () => save(!on)}, el("span", "bp-set-knob", {"aria-hidden": "true"}));
  const timeBox = (label, v, off, save) => {
    const box = el("input", "bp-set-time", {type: "time", "aria-label": label, value: v, disabled: off, onchange: () => { if (box.value !== v) save(box.value); }});
    return box;
  };
  const pickBox = (label, choices, v, off, save) => {
    const box = el("select", "bp-set-pick", {"aria-label": label, disabled: off, onchange: () => save(box.value)},
      choices.map((c) => el("option", "", {value: c.value, selected: c.value === v}, c.label)));
    return box;
  };

  function control(r, off, save, refuse) {
    const c = r.control, v = r.value, label = r.label;
    switch (c.type) {
      case "switch": return {side: switchBox(label, v, off, save)};
      case "whole": case "money": return {side: numberBox(label, v, c, off, save, refuse)};
      case "time": return {side: el("span", "bp-set-amount", {}, timeBox(label, v, off, (t) => (t || c.empty ? save(t) : refuse("A time, such as 7:00 AM."))),
        c.empty && v ? el("button", "bp-set-quiet", {type: "button", disabled: off, onclick: () => save("")}, "Clear") : null)};
      case "pick": {
        const box = pickBox(label, c.choices, v, off, save);
        return c.choices.some((x) => x.label.length > 18) ? {under: el("div", "bp-set-hours", {}, box)} : {side: box};  // a long choice gets a line of its own
      }
      case "some": return {under: el("div", "bp-set-chips", {role: "group", "aria-label": label}, c.choices.map((x) => {
        const on = v.includes(x.value);
        return el("button", "bp-set-chip" + (on ? " on" : ""), {type: "button", "aria-pressed": String(on), disabled: off, "data-k": x.value,
          onclick: () => save(c.choices.map((y) => y.value).filter((y) => (y === x.value ? !on : v.includes(y))))}, x.label);
      }))};
      case "list": {
        const box = el("input", "bp-set-text", {type: "text", "aria-label": `Add to ${label}`, placeholder: "Add one", autocapitalize: "off", spellcheck: "false",
          "data-k": "add", disabled: off, onkeydown: (ev) => { if (ev.key === "Enter") { ev.preventDefault(); add(); } }});
        const add = () => { const t = box.value.trim(); if (!t) return; if (v.includes(t)) { refuse("It is on the list already."); return; } save([...v, t]); };
        return {under: el("div", "bp-set-list", {}, el("div", "bp-set-chips", {}, v.map((x) => el("span", "bp-set-chip in", {}, x,
          el("button", "bp-set-x", {type: "button", "aria-label": `Take out ${x}`, disabled: off, onclick: () => save(v.filter((y) => y !== x))}, "×")))),
          el("div", "bp-set-add", {}, box, el("button", "bp-set-quiet", {type: "button", disabled: off, onclick: add}, "Add")))};
      }
      case "hours": return {under: el("div", "bp-set-hours", {}, timeBox("From", v.start, off, (t) => t && save(Object.assign({}, v, {start: t}))), el("span", "", {}, "to"),
        timeBox("Until", v.end, off, (t) => t && save(Object.assign({}, v, {end: t}))))};
      case "notices": return {under: el("div", "bp-set-notices", {}, c.choices.map((x) => {
        const one = v[x.value] || {on: false}, put = (more) => save(Object.assign({}, v, {[x.value]: Object.assign({}, one, more)}));
        return [el("div", "bp-set-line", {}, el("span", "", {}, x.label), switchBox(x.label, one.on, off, (on) => put({on}))),
          c.lead && c.lead.of === x.value && one.on ? el("div", "bp-set-line in", {}, el("span", "", {}, "Told"),
            numberBox(`${x.label}: minutes before`, one.lead_minutes, c.lead, off, (n) => put({lead_minutes: n}), refuse)) : null];
      }))};
      case "text": {
        const box = el("input", "bp-set-text", {type: "text", "aria-label": label, autocapitalize: "off", spellcheck: "false", value: v, disabled: off,
          onchange: () => { if (box.value !== v) save(box.value.trim()); }});
        return {under: box};
      }
      case "layout": {  // Home's blocks on the phone, then the pinned pages' own; an older Beacon sends no pages
        const pages = c.pages || [], order = [...(v.pages || []).filter((x) => pages.some((p) => p.value === x)), ...pages.map((p) => p.value).filter((x) => !(v.pages || []).includes(x))];
        const known = v.phone.filter((x) => c.choices.some((y) => y.value === x)), gone = c.choices.map((x) => x.value).filter((x) => !v.phone.includes(x));
        const up = (list, i) => { const to = [...list]; to.splice(i - 1, 0, ...to.splice(i, 1)); return to; };
        const line = (label, key, on, turn, raise) => el("div", "bp-set-line", {}, el("span", "", {}, label), el("span", "bp-set-amount", {},
          raise ? el("button", "bp-set-quiet", {type: "button", "aria-label": `Move ${label} up`, disabled: off, "data-k": "up-" + key, onclick: raise}, "Up") : null, switchBox(label, on, off, turn)));
        const put = (more) => save(Object.assign({}, v, more));
        return {under: el("div", "bp-set-notices", {},
          known.map((x) => line(say({type: "pick", choices: c.choices}, x), x, true, () => put({phone: v.phone.filter((y) => y !== x)}), v.phone.indexOf(x) ? () => put({phone: up(v.phone, v.phone.indexOf(x))}) : null)),
          gone.map((x) => line(say({type: "pick", choices: c.choices}, x), x, false, () => put({phone: [...v.phone, x]}))),
          pages.length ? el("p", "bp-set-note", {}, "Your pages, on every screen. Pin one to have it here.") : null,
          order.map((x, i) => { const hidden = (v.off || []).includes(x); return line(pages.find((p) => p.value === x).label, x, !hidden,
            () => put({off: hidden ? v.off.filter((y) => y !== x) : [...(v.off || []), x]}), i ? () => put({pages: up(order, i)}) : null); }))};
      }
      default: return {under: el("ul", "bp-set-shown", {}, (c.shown || []).map((x) => el("li", "", {}, x)))};
    }
  }

  // ---- the sheet ----
  function panel(o) {
    const S = {all: o.start === "all", more: false, q: "", groups: null, whole: null, failed: false};
    const body = el("div", "bp-set-body"), head = el("div", "bp-set-head");
    const sheet = el("section", "bp-set", {role: o.full ? null : "dialog", "aria-label": `${o.title} settings`, tabindex: "-1"}, head, body);
    const mine = (r) => !r.locked && (o.all || r.page === o.page);
    const here = o.app ? "On this phone" : "In this browser";

    /* One Setting. It redraws itself after a write, so nothing else on the sheet moves. */
    function row(r, opts) {
      const x = opts || {}, may = mine(r) && !x.stale, fixed = r.control.type === "fixed";
      const said = el("p", "bp-set-said", {role: "alert", hidden: !x.said}, x.said || "", x.back !== undefined && may
        ? el("button", "bp-set-quiet", {type: "button", onclick: () => save(x.back)}, "Put it back") : null);
      const refuse = (words) => swap(r, words);
      let box = null;
      function swap(next, words, back) {
        const at = box.contains(document.activeElement) ? document.activeElement.getAttribute("data-k") || "" : null;
        const made = row(next, {said: words || "", back, open: x.open, name: x.name});
        box.replaceWith(made);
        box = made;
        if (at === null) return;
        const again = [...made.querySelectorAll("button"), ...made.querySelectorAll("input"), ...made.querySelectorAll("select")]
          .filter((n) => !n.classList.contains("bp-set-name"));
        const to = again.find((n) => at && n.getAttribute("data-k") === at) || again[0];
        if (to) to.focus();
      }
      async function write(how) {
        box.classList.add("busy");
        const was = r.value;
        try {
          const now = await o.api(`/v1/settings/${r.key}`, Object.assign({ifMatch: r.version}, how));
          const next = Object.assign({}, r, {value: now.value, version: now.version, at: now.set_at, by: "you",
            changed: "default" in r && !same(now.value, r.default)});
          next.reset = next.changed && !fixed;
          Object.assign(r, next);  // the copy in memory, for the next time the sheet opens
          if (how.method === "DELETE") swap(r, "Back to normal.", was); else swap(r);
          if (o.app) o.app.send({t: "settings"});  // the phone reads its own copy again
          if (o.changed) o.changed(r.key, r.value);
        } catch (e) {
          const cur = e && e.status === 409 && e.details && e.details.current;
          if (cur) Object.assign(r, {value: cur.value, version: cur.version, at: cur.set_at, by: "someone else", changed: "default" in r && !same(cur.value, r.default)});
          swap(r, cur ? "It was changed somewhere else meanwhile. This is what it is now." : e && e.status ? e.text || "Beacon did not take it." : "Beacon can't be reached. Nothing was changed.");
        }
      }
      const save = (v) => write({method: "PUT", body: {value: v, reason: `On the ${o.title} sheet`}});
      const c = may || fixed ? control(r, !may, save, refuse) : {under: el("p", "bp-set-value", {}, say(r.control, r.value))};
      const past = el("div", "bp-set-past", {hidden: !x.open});
      const name = el("button", "bp-set-name", {type: "button", "aria-expanded": String(!!x.open), title: "What it was before",
        onclick: () => { x.open = !x.open; past.hidden = !x.open; name.setAttribute("aria-expanded", String(x.open)); if (x.open) history(r, past); }}, r.label);
      box = el("div", "bp-set-row" + (x.stale ? " stale" : ""), {"data-key": r.key},
        el("div", "bp-set-top", {}, el("div", "bp-set-words", {}, name, x.name ? el("span", "bp-set-of", {}, x.name) : null, el("p", "bp-set-help", {}, r.help)), c.side || null),
        c.under || null,
        r.locked ? el("p", "bp-set-note", {}, "🔒 " + r.locked + (r.locked.endsWith("set") ? ` ${r.key}` : "")) : fixed && mine(r) ? el("p", "bp-set-note", {}, "Ask for a change in a chat or a session.") : null,
        r.changed ? el("p", "bp-set-note", {}, (r.at ? `Changed ${day(r.at)} by ${r.by}. ` : "") + (fixed || r.control.type === "notices" ? "" : `Normally ${say(r.control, r.default)}. `),
          may && r.reset ? el("button", "bp-set-quiet", {type: "button", "data-k": "reset", onclick: () => write({method: "DELETE"})}, "Reset") : null) : null,
        said, past);
      if (x.open) history(r, past);
      return box;
    }

    async function history(r, at) {
      at.replaceChildren(el("p", "bp-set-note", {}, "Reading…"));
      let h;
      try { h = await o.api(`/v1/settings/${r.key}/history`); } catch (e) { at.replaceChildren(el("p", "bp-set-note", {}, "Beacon can't be reached.")); return; }
      const words = (v) => (r.control.type === "fixed" ? "" : say(r.control, v));
      const lines = h.changes.map((c) => {
        const to = words(c.to), from = words(c.from);
        return el("li", "", {}, `${moment(c.at)}, ${c.by}: `, c.first ? `starts at ${to || "its default"}` : to ? (from === to ? "the same value" : `${from} → ${to}`) : "changed");
      });
      at.replaceChildren(lines.length ? el("ul", "bp-set-shown", {}, lines) : el("p", "bp-set-note", {}, `Not changed in the last ${h.keep_days} days.`),
        el("p", "bp-set-key", {}, r.key));
    }

    // ---- this device ----
    function deviceRow(d) {
      const save = (v) => { d.set(v); d.value = v; box.replaceWith(deviceRow(d)); };
      const c = d.choices ? pickBox(d.label, d.choices.map(([value, label]) => ({value, label})), d.value, false, save) : switchBox(d.label, d.value, false, save);
      const box = el("div", "bp-set-row", {}, el("div", "bp-set-top", {}, el("div", "bp-set-words", {}, el("span", "bp-set-name", {}, d.label), d.help ? el("p", "bp-set-help", {}, d.help) : null), c));
      return box;
    }
    function lookRow() {
      const choices = [["", o.app ? "As the phone" : "As the device"], ["dark", "Dark"], ["light", "Light"]];
      if (o.app) {
        const now = window.BeaconLook;  // the app keeps it up to date
        if (typeof now !== "string") return null;  // an app from before it could be asked
        return {label: "Dark or light", help: "The whole app, on this phone.", choices, value: now === "phone" ? "" : now, set: (v) => o.app.send({t: "look", look: v || "phone"})};
      }
      let was = "";
      try { was = localStorage.getItem(LOOK) || ""; } catch (e) { return null; }
      return {label: "Dark or light", help: o.local ? "On this site, in this browser." : "Every Beacon page in this browser.", choices, value: was, set: (v) => {
        try { if (v) localStorage.setItem(LOOK, v); else localStorage.removeItem(LOOK); } catch (e) { /* this page only */ }
        if (v) document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme;
      }};
    }
    function device() {
      const rows = [lookRow(), ...(o.device || [])].filter(Boolean).map(deviceRow);
      if (o.app) rows.push(link("App updates, alerts, sync, sign out", "This phone's own screen", null, () => o.app.send({t: "open", settings: "phone"})));
      return section(here, rows, ...fileRows());
    }
    /* what this page keeps, to a file and back (page.js, "a file of one's own") */
    function fileRows() {
      if (!o.file) return [];
      const pick = el("input", "", {type: "file", accept: ".json,application/json", hidden: true, onchange: () => { const f = pick.files[0]; if (f) { o.close(); o.file.load(f); } }});
      return [link("Save a copy to a file", `What ${o.title} keeps for you${o.local ? ", which is only in this browser" : ""}`, null, () => o.file.save()), link("Load a copy", "From a file saved here or elsewhere", null, () => pick.click()), pick];
    }

    // ---- what the sheet is made of ----
    const section = (title, ...kids) => el("div", "bp-set-group", {}, title ? el("h3", "bp-set-title", {}, title) : null, ...kids);
    /* Rows under their section's heading, in the server's order; a lone section needs none. */
    function sections(rows, made) {
      const by = new Map();
      for (const r of rows) { if (!by.has(r.section)) by.set(r.section, []); by.get(r.section).push(made(r)); }
      return [...by].map(([title, kids]) => section(by.size > 1 ? title : null, kids));
    }
    const link = (words, about, href, run) => el(href ? "a" : "button", "bp-set-link", {href, type: href ? null : "button", onclick: run ? (ev) => { ev.preventDefault(); run(); } : null},
      el("span", "bp-set-words", {}, el("span", "bp-set-linkname", {}, words), about ? el("span", "bp-set-help", {}, about) : null), el("span", "bp-set-arrow", {"aria-hidden": "true"}, href || o.app ? "↗" : "›"));
    const elsewhere = (page, words, about) => link(words, about, o.href ? o.href(page) : null, o.go ? () => o.go(page) : null);
    const fold = (words, n, open, fill) => {
      const inside = el("div", "bp-set-inside"), d = el("details", "bp-set-fold", {}, el("summary", "", {}, words, n === null ? null : el("span", "bp-set-count", {}, String(n))), inside);
      let filled = false;
      const show = () => { if (d.open && !filled) { filled = true; fill(inside); } };
      d.addEventListener("toggle", show);
      if (open) { d.open = true; show(); }
      return d;
    };
    async function readGroups(page) {
      const got = await o.api("/v1/settings/sheet" + (page ? `?page=${encodeURIComponent(page)}` : ""));
      for (const g of got.groups) read.set(g.page, g);
      if (page && !got.groups.length) read.set(page, {page, title: got.title, rows: []});
      return got.groups;
    }
    const waiting = () => el("p", "bp-set-note", {role: "status"}, "Reading…");
    const unreachable = (again) => el("div", "bp-set-group", {}, el("p", "bp-set-note", {role: "alert"}, "Needs Beacon, which can't be reached right now."),
      el("button", "bp-set-quiet", {type: "button", onclick: again}, "Try again"));

    function drawHead() {
      head.replaceChildren(...[S.all ? el("button", "bp-set-quiet bp-set-back-key", {type: "button", onclick: () => show(false)}, "‹ " + o.title) : null,
        el("h2", "", {}, S.all ? "All settings" : `${o.title} settings`),
        o.full ? null : el("button", "bp-set-quiet bp-set-close", {type: "button", onclick: () => o.close()}, "Close")].filter(Boolean));
      head.hidden = !!o.full && !S.all;  // the app's own bar says the name
    }
    function show(all) {
      S.all = all;
      S.q = "";
      draw();
      if (o.view) o.view(all ? "all" : "page");
      sheet.scrollTop = 0;
      const first = head.querySelector("button");
      if (first) first.focus(); else sheet.focus();
    }
    function draw() {
      drawHead();
      if (!o.api) { body.replaceChildren(device()); return; }
      if (S.all) drawAll(); else drawPage();
    }

    async function drawPage() {
      const at = el("div", "", {}, waiting());
      body.replaceChildren(at);
      let stale = false, g;
      try { await readGroups(o.page); } catch (e) {
        if (e && e.status) { at.replaceChildren(el("p", "bp-set-note", {role: "alert"}, e.text || "Beacon did not answer."), device()); return; }
        stale = true;
      }
      g = read.get(o.page);
      if (S.all) return;
      const rows = g ? g.rows : [], shown = rows.filter((r) => r.show === "page"), rest = rows.filter((r) => r.show !== "page");
      const list = (some) => sections(some, (r) => row(r, {stale}));
      at.replaceChildren(...[
        stale ? unreachable(drawPage) : null,
        shown.length ? el("p", "bp-set-note bp-set-lead", {}, "Same on every device. Tap a name to see what it was before.") : stale || o.own ? null : el("p", "bp-set-note bp-set-lead", {}, "This page has no settings of its own."),
        ...list(shown),
        o.own ? section(o.own.title, o.own.body) : null,
        device(),
        rest.length ? fold(o.page === "app" ? "More for Beacon" : `More for ${o.title}`, rest.length, false, (in_) => in_.append(...list(rest))) : null,
        o.page === "app" ? null : o.all ? fold("Beacon: notices, look, widgets", null, false, async (in_) => {
          in_.append(waiting());
          try { await readGroups("app"); } catch (e) { in_.replaceChildren(unreachable(() => drawPage())); return; }
          in_.replaceChildren(...sections(read.get("app").rows.filter((r) => r.show === "page"), (r) => row(r)));
        }) : elsewhere("app", "Beacon", "Notices, look, widgets"),
        link("All settings", "Every page's, with a search", null, () => show(true)),
      ].filter(Boolean));
    }

    async function drawAll() {
      const list = el("div", "bp-set-all"), box = el("input", "bp-set-text bp-set-search", {type: "search", placeholder: "Find a setting", "aria-label": "Find a setting",
        spellcheck: "false", autocapitalize: "off", oninput: () => { S.q = box.value; found(); }});
      body.replaceChildren(box, list);
      list.append(waiting());
      let groups;
      try { groups = await readGroups(null); } catch (e) { list.replaceChildren(unreachable(drawAll)); return; }
      if (!S.all) return;
      const away = (g) => (o.all || g.page === o.page ? null : elsewhere(g.page, `Change ${g.title}'s settings`, null));
      function found() {
        const words = S.q.toLowerCase().split(/\s+/).filter(Boolean);
        if (!words.length) {
          list.replaceChildren(...groups.map((g) => fold(g.title, g.rows.length, g.page === o.page, (in_) => in_.append(...[away(g), ...sections(g.rows, (r) => row(r))].filter(Boolean)))));
          return;
        }
        const hits = groups.map((g) => ({g, rows: g.rows.filter((r) => { const t = `${r.label} ${r.help} ${r.key} ${g.title}`.toLowerCase(); return words.every((w) => t.includes(w)); })})).filter((x) => x.rows.length);
        list.replaceChildren(...(hits.length ? hits.map(({g, rows}) => section(g.title, away(g), rows.map((r) => row(r)))) : [el("p", "bp-set-note", {}, "Nothing by that name.")]));
      }
      found();
      if (!o.app) box.focus();  // on the phone the keyboard would cover the list
    }

    draw();
    sheet.addEventListener("keydown", (ev) => {  // the page's own keys (j, e, /) stay out of it
      if (ev.key === "Escape" && !o.full) { ev.preventDefault(); o.close(); }
      if (!ev.ctrlKey && !ev.metaKey) ev.stopPropagation();
    });
    sheet.bpPage = () => { if (S.all) { show(false); return true; } return false; };
    if (o.full) { sheet.classList.add("full"); return sheet; }
    const back = el("div", "bp-set-back", {onclick: (ev) => { if (ev.target === back) o.close(); }}, sheet);
    back.bpFocus = () => { const b = head.querySelector(".bp-set-close"); if (b) b.focus(); };
    return back;
  }

  window.BeaconSettings = Object.freeze({panel});
})();
