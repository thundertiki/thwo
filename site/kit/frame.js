/* The bar over every page and the mark on every link that leaves it (docs/kit.md "The bar and its tabs"). The same file
   draws them on a tool's page, where the kit loads it, and in the web app (/app/), which loads it from index.html.

     BeaconFrame.bar(spec, old)  -> <header class="bp-bar">: where Back goes, the page's name, its tabs (five, then More),
       Refresh, the gear and what the web adds. With `old` (the bar on screen) it takes that one's place, or leaves it
       alone when nothing on it changed.
         title, top: {href, onClick}        the name; a tap on it goes to the first tab
         back: {label, href, onClick}       left out where Back leaves the page for nowhere (Home, the phone app)
         tabs: [{label, about, href, on, entry, count, onClick}]   `entry`: something inside the tab is open
         onMore()                           opens the page's own More sheet; without it the bar shows its own
         onRefresh()                        reads again; a promise keeps the button busy until it ends
         gear: {onClick}                    the page's settings, in the top right
         keys: [{key, label, icon, text, on, count}], onKey(key, node)   the page's own keys, left of Refresh: one with `text` is a
                                            pill (with its icon, if it has one), one with only an icon a round key; `on` lights it
         extra: [node], extraKey            what stands after the gear, and a word that changes when it does
     BeaconFrame.out(href, {name})  -> <span class="bp-out">: the dot and name of where a link goes, and ↗. Null for a link
       that stays on this page.
     BeaconFrame.pages(list)  the pages (`pages` of the rail), so a link knows its page's name and colour.

   Text goes in as text (textContent), never as HTML. */
(() => {
  "use strict";
  if (window.BeaconFrame) return;
  const local = window.BeaconLocal || null;  // a website, without Beacon (local.js)
  try {  // the look this browser was given on the settings sheet (settings.js); inside the phone app the app's counts
    const look = localStorage.getItem(local ? local.look : "beacon.look");
    if (!window.BeaconApp && (look === "dark" || look === "light")) document.documentElement.dataset.theme = look;
  } catch (e) { /* the device's own */ }
  const ROW = 5;  // the tabs that fit one fixed row on a phone; a monitor shows as many as its bar holds (`fit`); the rest are under More
  let seen = ROW;
  const SVG_NS = "http://www.w3.org/2000/svg";
  const str = (v) => (typeof v === "string" ? v : "");

  function el(tag, cls, attrs, ...kids) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    return n;
  }
  const ICONS = {
    refresh: ["M19.5 12a7.5 7.5 0 1 1-2.2-5.3", "M19.5 4v4h-4"],
    gear: ["M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z", "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M5.6 18.4l2.2-2.2M16.2 7.8l2.2-2.2"],
    // the icons a page's own key may name (the phone app has the same: PageBridge.KEY_ICONS); "*" is a filled dot
    search: ["M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z", "M15.5 15.5 20 20"],
    add: ["M12 5v14", "M5 12h14"],
    edit: ["M4 20h4L19 9l-4-4L4 16v4Z", "M13.5 6.5l4 4"],
    more: ["*M12 4.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z", "*M12 10.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z", "*M12 16.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"],
    menu: ["M4 7h16", "M4 12h16", "M4 17h16"],
    filter: ["M4 6h16", "M7 12h10", "M10 18h4"],
    check: ["M5 12.5l4.5 4.5L19 7.5"],
    close: ["M6 6l12 12", "M18 6 6 18"],
    repeat: ["M17 3l3 3-3 3", "M4 11V9a3 3 0 0 1 3-3h13", "M7 21l-3-3 3-3", "M20 13v2a3 3 0 0 1-3 3H4"],
  };
  function icon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    for (const d of ICONS[name]) {
      const p = document.createElementNS(SVG_NS, "path");
      p.setAttribute("d", d.replace(/^\*/, ""));
      if (d[0] === "*") { p.setAttribute("fill", "currentColor"); p.setAttribute("stroke", "none"); }
      svg.append(p);
    }
    return svg;
  }

  /* A link, or a button when there is no address. A plain tap runs `to.onClick`; a tap with a key held stays the browser's. */
  function control(cls, key, to, attrs, ...kids) {
    const href = str(to.href), run = typeof to.onClick === "function" ? to.onClick : null;
    return el(href ? "a" : "button", cls, Object.assign({"data-k": key, href: href || null, type: href ? null : "button",
      onclick: run ? (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
        ev.preventDefault();
        run();
      } : null}, attrs), ...kids);
  }

  // ---- More, where the page has no sheet of its own ----
  let more = null, opener = null;
  function closeMore() {
    if (!more) return;
    more.remove();
    more = null;
    if (opener && opener.isConnected) opener.focus();
  }
  function openMore(tabs) {
    closeMore();
    opener = document.activeElement;
    const rows = tabs.map((t) => control("bp-more-row" + (t.on ? " on" : ""), null,
      {href: t.href, onClick: typeof t.onClick === "function" ? () => { closeMore(); t.onClick(); } : null}, {"aria-current": t.on ? "page" : null},
      el("span", "bp-more-name", {}, t.label), t.count ? el("span", "bp-tab-count", {}, t.count) : null,
      t.about ? el("span", "bp-more-about", {}, t.about) : null));
    more = el("div", "bp-more-back", {onclick: (ev) => { if (ev.target === more || ev.target.closest("a")) closeMore(); },
      onkeydown: (ev) => { if (ev.key === "Escape") { ev.stopPropagation(); closeMore(); } }},
      el("div", "bp-more-sheet", {role: "dialog", "aria-modal": "true", "aria-label": "More"}, rows));
    document.body.append(more);
    if (rows[0]) rows[0].focus();
  }

  /* How many tabs show: on a monitor as many as the bar holds at their whole names, the rest under More. */
  function fit(nav, tabs) {
    const all = [...nav.querySelectorAll(".bp-tab:not(.bp-bar-more)")], more = nav.querySelector(".bp-bar-more");
    if (!more) { seen = tabs.length; return; }
    let n = Math.min(ROW, tabs.length);
    if (window.matchMedia("(min-width: 1100px)").matches) {
      nav.classList.add("measure");
      const gap = 4, wide = all.map((t) => t.offsetWidth + gap), room = nav.clientWidth, sum = (k) => wide.slice(0, k).reduce((a, b) => a + b, 0);
      nav.classList.remove("measure");
      n = tabs.length;
      if (sum(n) > room) while (n > 1 && sum(n) + 110 > room) n -= 1;  // 110: More with a tab's name in it
    }
    seen = n;
    const under = tabs.slice(n).find((t) => t.on);
    all.forEach((t, i) => { t.hidden = i >= n; });
    more.hidden = n >= tabs.length;
    more.classList.toggle("on", !!under);
    more.setAttribute("aria-label", under ? `More: ${under.label}` : "More");
    more.replaceChildren(el("span", "bp-tab-name", {}, under ? under.label : "More"), under ? " ▾" : "");
  }

  // ---- the bar ----
  function bar(spec, old) {
    const s = spec || {}, tabs = Array.isArray(s.tabs) ? s.tabs : [], b = s.back && str(s.back.label) ? s.back : null;
    const keys = (Array.isArray(s.keys) ? s.keys : []).filter((k) => k && str(k.key) && str(k.label));
    const said = JSON.stringify([s.title, s.top && s.top.href, b && [b.label, b.href], tabs.map((t) => [t.label, t.about, t.href, t.on, t.entry, t.count]),
      !!s.onMore, !!s.onRefresh, !!s.gear, str(s.extraKey), keys.map((k) => [k.key, k.label, k.icon, k.text, k.on, k.count])]);
    if (old && old.isConnected && old.bpSaid === said) return old;
    const rest = tabs.slice(ROW), under = rest.find((t) => t.on);
    const count = (t) => (t.count ? el("span", "bp-tab-count", {}, t.count) : null);
    const name = s.top ? control("bp-bar-top", "top", s.top, {}, str(s.title)) : str(s.title);
    const refresh = typeof s.onRefresh === "function" ? el("button", "bp-bar-key", {type: "button", "data-k": "refresh", title: "Refresh", "aria-label": "Refresh",
      onclick: async (ev) => {
        const me = ev.currentTarget;
        if (me.classList.contains("busy")) return;
        me.classList.add("busy");
        try { await s.onRefresh(); } catch (e) { console.error(e); }
        me.classList.remove("busy");
      }}, icon("refresh")) : null;
    /* the page's own keys: a pill when it has words to show, else a round key with its icon (an icon not known shows the label) */
    const own = keys.map((k) => {
      const ic = ICONS[str(k.icon)] && k.icon !== "refresh" && k.icon !== "gear" ? k.icon : "", words = str(k.text) || (ic ? "" : k.label);
      return el("button", (words ? "bp-bar-pill" : "bp-bar-key") + " bp-bar-own" + (k.on ? " on" : ""), {type: "button", "data-k": "key-" + k.key,
        title: k.label, "aria-label": k.label, "aria-pressed": k.on === true || k.on === false ? String(k.on) : null,
        onclick: (ev) => { if (typeof s.onKey === "function") s.onKey(k.key, ev.currentTarget); }},
        ic ? icon(ic) : null, words ? el("span", "bp-bar-pill-text", {}, words) : null,
        k.count ? el("span", "bp-tab-count", {}, String(k.count)) : null);
    });
    const made = el("header", "bp-bar" + (b ? "" : " no-back") + (own.length ? " has-keys" : ""), {"aria-label": "Page"},
      b ? control("bp-bar-back", "back", b, {}, "‹ " + b.label) : null,
      el("h1", "bp-bar-name", {}, name),
      tabs.length > 1 ? el("nav", "bp-bar-tabs", {"aria-label": str(s.title) || "Tabs"},
        tabs.map((t, i) => control("bp-tab" + (t.on ? " on" : "") , "tab" + i, t, {"aria-current": t.on ? (t.entry ? "true" : "page") : null}, el("span", "bp-tab-name", {}, t.label), count(t))),
        rest.length ? el("button", "bp-tab bp-bar-more" + (under ? " on" : ""), {type: "button", "data-k": "more", "aria-haspopup": "dialog",
          "aria-label": under ? `More: ${under.label}` : "More", onclick: () => (typeof s.onMore === "function" ? s.onMore() : openMore(tabs.slice(seen)))},
          el("span", "bp-tab-name", {}, under ? under.label : "More"), under ? " ▾" : null) : null) : null,
      el("div", "bp-bar-side", {}, own, refresh,
        s.gear ? control("bp-bar-key bp-bar-gear", "gear", s.gear, {title: "Settings", "aria-label": `${str(s.title)} settings`.trim()}, icon("gear")) : null,
        s.extra || []));
    made.bpSaid = said;
    const nav = made.querySelector(".bp-bar-tabs");
    if (nav && rest.length) {
      nav.querySelectorAll(".bp-tab:not(.bp-bar-more)").forEach((t, i) => { t.hidden = i >= ROW; });
      if (typeof ResizeObserver === "function") {  // once it stands on the page, and when the window changes
        new ResizeObserver(() => { if (nav.isConnected) fit(nav, tabs); }).observe(nav);
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (nav.isConnected) fit(nav, tabs); });
      }
    }
    if (old && old.isConnected) {
      const held = document.activeElement && old.contains(document.activeElement) ? document.activeElement.getAttribute("data-k") : null;
      old.replaceWith(made);
      const again = held ? [...made.querySelectorAll("a"), ...made.querySelectorAll("button")].find((n) => n.getAttribute("data-k") === held) : null;
      if (again) again.focus();  // a redraw keeps the keyboard's place
    }
    return made;
  }

  // ---- a link that leaves the page ----
  let known = new Map();  // a tool's name -> {label, motif}
  function pages(list) {
    known = new Map((Array.isArray(list) ? list : []).filter((p) => p && str(p.slug)).map((p) => [p.slug, {label: str(p.label), motif: str(p.motif)}]));
  }
  const APP = {todo: "To-dos", suggested: "Home", decide: "Home", add: "Home", project: "Projects", "project-list": "Projects", today: "Home"};
  function out(href, opts) {
    let u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    const here = new URL(location.href);
    if (u.origin === here.origin && u.pathname.replace(/\/+$/, "") === here.pathname.replace(/\/+$/, "")) return null;
    const slug = u.origin === here.origin && u.pathname.startsWith("/p/") ? u.pathname.split("/")[2] : "", page = known.get(slug);
    const name = str(opts && opts.name) || (page && page.label) || (slug ? slug[0].toUpperCase() + slug.slice(1).replace(/-/g, " ")
      : u.origin === here.origin && !local ? APP[u.hash.slice(1).split("/")[0]] || "Beacon" : u.hostname.replace(/^www\./, ""));
    const motif = page ? page.motif : u.origin === here.origin && !local ? "purple" : "none";
    return el("span", "bp-out", {}, el("span", "bp-dot", {"data-motif": motif || "purple", "aria-hidden": "true"}), el("span", "bp-out-name", {}, name),
      el("span", "bp-out-arrow", {"aria-hidden": "true"}, "↗"));
  }

  window.BeaconFrame = Object.freeze({bar, out, pages, ROW, shown: () => seen});
})();
