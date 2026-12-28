// Thwo (AGENTS.md): sound laws as brass plates on a machine, words as rows of type that run through them.
//   The works   five rooms (rooms.js), each a set of laws to put in order until the words come out as they were written down
//   Rebuild     the same thing backwards: four daughters, and the parent sound behind each row
//   Your words  any text through any laws
//   Notes       letters, terms, what is simplified, sources
(() => {
  "use strict";
  const P = BeaconPage, E = window.Engine, R = window.Rooms, h = P.ui.h, toast = P.ui.toast;
  const app = document.getElementById("app");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let me = null, progress = {v: 1, rooms: {}, rebuild: null}, savedProgress = null, savedWords = null;  // saved...: the documents the kit holds (BeaconPage.docs.hold)
  const state = {};  // room id -> {order, off, open, before}
  const proofs = new Map();
  const proofOf = (room) => { if (!proofs.has(room.id)) proofs.set(room.id, E.proof(room)); return proofs.get(room.id); };
  const of = (room) => (state[room.id] = state[room.id] || {order: [...room.start], off: new Set(), open: null, strike: true});
  const keep = () => { if (savedProgress) savedProgress.save(progress); };
  const merge = (there, mine) => {  // two devices, or a file loaded: every order found on either
    const rooms = {...(there.rooms || {})};
    for (const [id, r] of Object.entries(mine.rooms || {})) rooms[id] = {...r, found: [...new Set([...((rooms[id] && rooms[id].found) || []), ...r.found])]};
    return {...mine, rooms, rebuild: mine.rebuild || there.rebuild || null};
  };
  const done = (id) => progress.rooms[id] || null;
  const today = () => (me && me.today) || new Date().toLocaleDateString("en-CA");
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const count = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;

  function put(...parts) {  // draw the screen, and keep the keyboard where it was
    const held = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.k : null;
    app.replaceChildren(...parts.filter(Boolean));
    if (!held) return;
    // The key that was pressed may be gone or at the end of its way: then its twin on the same plate, or what the machine offers next.
    const near = [held, /-1$/.test(held) ? held.replace(/-1$/, "1") : held.replace(/1$/, "-1"), "see", "lid", "show"];
    const again = near.map((k) => app.querySelector(`[data-k="${CSS.escape(k)}"]`)).find((el) => el && !el.disabled);
    if (again) again.focus({preventScroll: true});
  }

  // ---- type ---------------------------------------------------------------------------------------------------------------------------
  const sort = (x, more) => h("span.sort", {class: `in-${E.series(x.born)} ${more || ""}`}, x.s === "∅" ? "∅" : x.s);
  // A word as type: live sounds are blocks in the colour of the series they were born into, the rest is plain. `marks`: which live sounds are right.
  function word(segs, {hit, marks, born, plain} = {}) {
    return h("span.word", {"aria-label": E.say(segs) || "nothing"}, segs.map((x, i) => {
      if (x.live < 0) return h("span.sc", {class: hit && hit.has(i) ? "hit" : ""}, x.s);
      const y = born ? {...x, born: born[x.live]} : x;
      return sort(y, [hit && hit.has(i) ? "hit" : "", marks ? (marks[x.live] ? "" : "wrong") : "", plain ? "flat" : ""].join(" "));
    }));
  }
  const bornOf = (w) => E.lives(E.parse(w.start));

  // ---- a room --------------------------------------------------------------------------------------------------------------------------
  function commit(room, order) {
    const st = of(room);
    st.order = order; st.strike = true;
    drawRoom(room);
    celebrate(room);
  }
  function celebrate(room) {
    const st = of(room), ok = E.score(room, st.order, st.off).every(Boolean);
    if (!ok || st.off.size) return;
    const key = st.order.join(" "), old = done(room.id) || {day: today(), found: []}, first = !done(room.id);
    if (old.found.includes(key)) return;
    progress.rooms[room.id] = {...old, found: [...old.found, key]};
    keep();
    drawRoom(room);
    if (!first) toast(`Another order that works: ${progress.rooms[room.id].found.length} of ${proofOf(room).good.length}`);
  }
  function move(room, id, to) {
    const o = of(room).order.filter((x) => x !== id);
    o.splice(Math.max(0, Math.min(o.length, to)), 0, id);
    commit(room, o);
  }

  function plate(room, id, i, n) {
    const st = of(room), law = room.laws[id], off = st.off.has(id);
    const step = (d, label, glyph) => h("button.step", {type: "button", class: d < 0 ? "back" : "on", "aria-label": `${law.name}: ${label}`, title: cap(label), disabled: i + d < 0 || i + d >= n,
      dataset: {k: `${id}${d}`}, onclick: () => move(room, id, i + d)}, glyph);
    const el = h("div.plate", {class: off ? "off" : "", role: "group", "aria-label": `${law.name}, place ${i + 1} of ${n}`, dataset: {id}},
      h("div.grip", {title: "Drag to another place"}, h("h3", law.name), h("p.sign", law.sign)),
      h("p.says", law.says),
      h("div.keys", step(-1, "earlier", "‹"),
        h("button.power", {type: "button", "aria-pressed": String(!off), dataset: {k: id + "power"}, onclick: () => {
          off ? st.off.delete(id) : st.off.add(id); st.strike = true; drawRoom(room); celebrate(room);
        }}, off ? "Lifted off" : "In place"),
        step(1, "later", "›")));
    drag(room, el, id);
    return el;
  }

  /* A plate is dragged along the rail (or, where the plates are stacked, up and down): the others make room, and the machine runs when it is let go. */
  function drag(room, el, id) {
    const grip = el.querySelector(".grip");
    grip.addEventListener("pointerdown", (ev) => {
      if (ev.button || !ev.isPrimary) return;
      const all = [...el.parentElement.children].filter((x) => x.classList.contains("plate")), from = all.indexOf(el), box = all.map((x) => x.getBoundingClientRect());
      const flat = Math.abs(box[0].top - box[box.length - 1].top) < 4, size = flat ? "width" : "height", side = flat ? "left" : "top";
      const pitch = box.length > 1 ? Math.abs(box[1][side] - box[0][side]) : box[0][size], start = flat ? ev.clientX : ev.clientY;
      let to = from, moved = false;
      try { grip.setPointerCapture(ev.pointerId); } catch (e) { /* the pointer is gone already */ }
      const shiftBy = (x, d) => { x.style.transform = d ? (flat ? `translateX(${d}px)` : `translateY(${d}px)`) : ""; };
      const onMove = (e) => {
        const d = (flat ? e.clientX : e.clientY) - start;
        if (!moved && Math.abs(d) < 5) return;
        if (!moved) { moved = true; el.classList.add("held"); el.parentElement.classList.add("moving"); }
        shiftBy(el, d);
        const mid = box[from][side] + box[from][size] / 2 + d;
        to = 0;
        box.forEach((b, i) => { if (i !== from && mid > b[side] + b[size] / 2) to++; });
        all.forEach((x, i) => { if (i !== from) shiftBy(x, i > from && i <= to ? -pitch : i < from && i >= to ? pitch : 0); });
      };
      const end = (e) => {
        grip.removeEventListener("pointermove", onMove); grip.removeEventListener("pointerup", end); grip.removeEventListener("pointercancel", end);
        el.parentElement && el.parentElement.classList.remove("moving");
        el.classList.remove("held"); all.forEach((x) => shiftBy(x, 0));
        if (moved && e.type === "pointerup" && to !== from) move(room, id, to);
      };
      grip.addEventListener("pointermove", onMove); grip.addEventListener("pointerup", end); grip.addEventListener("pointercancel", end);
    });
  }

  function stageCell(w, s, i, strike) {
    if (!s.here) return h("span.cell.none", {title: "Not in the language yet"});
    const hit = new Set(s.did.map((d) => d.i));
    if (s.joined && !hit.size) return h("span.cell.struck", {class: strike ? "c" + i : ""}, word(s.segs, {plain: true}));
    if (hit.size) return h("span.cell.struck", {class: strike ? "c" + i : ""}, word(s.segs, {hit, plain: true}));
    if (s.kept.length && !s.off) return h("span.cell.track", h("span.safe", {title: cap(s.kept[0].why)}));
    return h("span.cell.track");
  }

  function trail(room, w, stages) {  // what happened to one word, in words
    const line = (s) => {
      const law = room.laws[s.law];
      const what = s.off ? "Lifted off, so nothing happens."
        : !s.here ? "The word is not in the language yet."
          : s.joined ? "The word arrives."
            : s.did.length ? [s.did.map((d, i) => [i ? ", " : "", h("b", d.from), " becomes ", h("b", d.to === "∅" ? "nothing" : d.to)]), "."]
              : s.kept.length ? [s.kept.map((k, i) => [i ? "; " : "", h("b", s.segs[k.i].s), " stays: ", k.why]), "."]
                : "Nothing here for it to change.";
      return h("li", {class: s.did.length || s.joined ? "" : "idle"}, h("span.t-law", law.name), h("span.t-what", what), h("span.t-form", s.here ? word(s.segs, {plain: true}) : ""));
    };
    return h("div.trail", h("ol", stages.map(line)),
      w.kin ? h("p.kin", h("b", "Compare: "), w.kin) : null, w.note ? h("p", w.note) : null);
  }

  const SHORT = {"Old English": "OE", "Old High German": "OHG"};
  const mixed = (room) => room.words.some((w) => w.lang !== room.words[0].lang);
  function rowOf(room, w, st) {
    const stages = E.run(w, room.laws, st.order, st.off), j = E.judge(w, stages), last = stages[stages.length - 1], open = st.open === w.id;
    const end = E.parse(w.end), born = bornOf(w);
    return h("div.row", {class: `${j.ok ? "ok" : "no"} ${open ? "open" : ""}`},
      h("button.line", {type: "button", "aria-expanded": String(open), dataset: {k: "w-" + w.id}, onclick: () => { st.open = open ? null : w.id; st.strike = false; drawRoom(room); }},
        h("span.means", w.means),
        h("span.start", {class: w.joins ? "away" : "", title: w.joins ? "A word from outside: it is not in the language until it arrives" : null}, word(E.parse(w.start))),
        stages.map((s, i) => stageCell(w, s, i, st.strike)),
        h("span.out", {class: st.strike ? "c" + stages.length : ""}, j.here ? word(last.segs, {marks: j.marks}) : h("span.missing", "never arrives"),
          j.lean ? h("span.lean", "wrong stress") : null),
        h("span.want", word(end, {born, plain: true}), w.script ? h("span.script", {lang: "grc"}, w.script) : null,
          mixed(room) ? h("span.lang", {title: w.lang}, SHORT[w.lang] || w.lang) : null),
        h("span.mark", {"aria-label": j.ok ? "comes out as written" : "does not match"}, j.ok ? "✓" : "✗")),
      open ? trail(room, w, stages) : null);
  }

  // The sentence a room prints: what your language would sound like if history had run in this order.
  const EN = {"þ": "th", hw: "wh", kw: "qu", "bʰ": "bh", "dʰ": "dh", "gʰ": "gh", "ǵʰ": "gh", "ǵ": "g", "ḱ": "k", ss: "s"}, DE = {"þ": "th", "ß": "ss"};
  function printed(room, order, off) {
    const p = room.print, to = p.spell === "de" ? DE : EN;
    const parts = p.parts.map((x) => {
      if (typeof x === "string") return {text: x};
      const w = room.words.find((y) => y.id === x[0]), stages = E.run(w, room.laws, order, off), segs = stages.length ? stages[stages.length - 1].segs : E.parse(w.start);
      const s = E.lives(segs)[x[1]], want = E.lives(E.parse(w.end))[x[1]];
      return {text: to[s] === undefined ? s : to[s], wrong: !E.same(s, want), live: true};
    });
    const first = parts.find((x) => x.text);
    if (first) first.text = cap(first.text);
    return parts;
  }
  function paper(room, st) {
    if (!room.print) return null;
    const parts = printed(room, st.order, st.off), text = parts.map((x) => x.text).join("");
    return h("figure.paper", h("figcaption", `${room.print.title}, with the plates in this order`),
      h("p", {lang: room.print.spell === "de" ? "de" : "en"}, parts.map((x) => (x.wrong ? h("mark", x.text) : x.text))),
      h("button.copy", {type: "button", dataset: {k: "copy"}, onclick: () => copy(`${room.print.title.replace("Your", "My")}, if the sounds had shifted in this order: ${text}`)}, "Copy the sentence"));
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast("Copied"); } catch (e) { toast("This browser did not allow copying"); }
  }

  function proofCard(room) {
    const p = proofOf(room), got = done(room.id), found = got ? got.found.length : 0, n = (id) => room.laws[id].name;
    const show = (l) => {
      const w = l.words[0], segs = E.run(w, room.laws, l.order).at(-1).segs, also = l.words.slice(1).map((x) => x.short || x.means);
      return h("li", h("b", n(l.a)), " came before ", h("b", n(l.b)), ". Turned round, ", h("i", w.short || w.means), " comes out as ", word(segs, {marks: E.judge(w, E.run(w, room.laws, l.order)).marks}),
        also.length ? [`. ${also.length === 1 ? "One more goes" : `${also.length} more go`} wrong with it: `, h("i", also.slice(0, 4).join(", ")), also.length > 4 ? " and others." : "."] : ". It is the only word here that shows it.");
    };
    return h("section.proof",
      h("h2", "What the words prove"),
      h("p", `There are ${p.total} orders. ${p.good.length === 1 ? "One gives" : `${["", "One", "Two", "Three", "Four", "Five", "Six"][p.good.length] || p.good.length} give`} every word as it was written. `,
        p.good.length > 1 ? (found ? `You have found ${found}.` : "You have not found one yourself yet.") : ""),
      h("ul", p.links.map(show)),
      p.open.length ? h("p.open", "These words cannot decide ", p.open.map(([a, b], i) => [i ? (i === p.open.length - 1 ? ", or " : ", ") : "", "whether ", h("b", n(a)), " or ", h("b", n(b)), " came first"]), ".") : null);
  }

  function inks(room) {  // which colour is which, for the sounds this room has
    const born = room.words.flatMap(bornOf), used = ["t", "d", "h", "s"].filter((s) => born.some((b) => E.series(b) === s));
    if (used.length < 2) return null;
    const names = {t: "p t k", d: "b d g", h: born.includes("þ") ? "þ" : "bʰ dʰ gʰ", s: "s"};
    return h("p.inks", "Colour is where a sound began: ", used.map((s) => [h("span.sort", {class: "in-" + s}, names[s]), " "]), "One letter in two colours is two sounds that merged.");
  }

  function roomNav(room) {
    return h("nav.rooms", {"aria-label": "Rooms"}, R.list.map((r) => h("a", {href: "#works/" + r.id, "aria-current": r.id === room.id ? "page" : null},
      h("span", r.name), done(r.id) ? h("span.tick", {"aria-label": "solved"}, "✓") : null)));
  }

  // Plates over the words, each above the change it makes, where there is room for them; else beside or before the words (style.css).
  const fits = (n) => app.clientWidth >= (n > 4 ? 1330 : 1110);
  window.addEventListener("resize", () => { const m = app.querySelector(".machine"); if (m) m.classList.toggle("wide", fits(m.querySelectorAll(".plate").length)); });

  function drawRoom(room) {
    const st = of(room), ids = st.order, ok = E.score(room, ids, st.off), right = ok.filter(Boolean).length, all = right === ok.length, solved = done(room.id) || st.shown;
    const next = R.list[R.list.indexOf(room) + 1];
    put(roomNav(room),
      h("header.head", h("h1", room.ask), h("div", h("p.brief", room.brief), h("p.when", room.when))),
      h("section.machine", {class: `n${ids.length} ${all ? "all" : ""} ${fits(ids.length) ? "wide" : ""}`, "aria-label": "The machine", dataset: {sideways: ""}},
        h("div.score", h("p.tally", {"aria-live": "polite"}, h("strong", String(right)), ` of ${count(ok.length, "word")} come out as written`),
          h("div.tools",
            h("button.plain", {type: "button", dataset: {k: "reset"}, onclick: () => { st.off.clear(); commit(room, [...room.start]); }}, "Start over"),
            all ? h("button.main", {type: "button", dataset: {k: "see"}, onclick: () => app.querySelector(".after").scrollIntoView({behavior: still.matches ? "auto" : "smooth"})}, "See what it proves")
              : h("button.plain", {type: "button", dataset: {k: "show"}, onclick: () => { st.off.clear(); st.shown = true; st.order = [...proofOf(room).good[0]]; st.strike = true; drawRoom(room); }}, "Show me how"))),
        paper(room, st),
        h("div.bed",
          h("p.keysline", room.keys.map(([k, v]) => h("span", h("b", k), " ", v))),
          h("div.plates", h("p.col.c-from", room.from), ids.map((id, i) => plate(room, id, i, ids.length)), h("p.col.c-out", "Comes out as"), h("p.col.c-to", room.to)),
          h("div.rows", room.words.map((w) => rowOf(room, w, st)))),
        inks(room)),
      h("div.after",
        solved ? h("section.solved", h("h2", "What happened"), h("p", room.solved),
          next ? h("a.main", {href: "#works/" + next.id}, `Next: ${next.name}`) : h("a.main", {href: "#rebuild"}, "Next: run it backwards")) : null,
        solved ? proofCard(room) : h("section.proof.shut", h("h2", "What the words prove"), h("p", "Once every word comes out right, the machine tries all the other orders and tells you which words rule them out.")),
        h("section.cards", room.more.map((c) => h("article", h("h2", c.title), h("p", c.text))))));
    st.strike = false;
  }

  // ---- Rebuild ---------------------------------------------------------------------------------------------------------------------------
  const D = R.daughters, codes = D.langs.map((l) => l[0]);
  const bench = {brush: "kt", guess: {}, lid: false, grouped: false};
  const pattern = (r) => codes.map((l) => r.d[l]).join("|");
  function verdict() {
    const {made, clashes} = E.laws(D.rows, codes, bench.guess), byParent = {}, waste = [];
    for (const r of D.rows) if (bench.guess[r.id]) (byParent[pattern(r)] = byParent[pattern(r)] || new Set()).add(bench.guess[r.id]);
    for (const [p, set] of Object.entries(byParent)) if (set.size > 1) waste.push({rows: D.rows.filter((r) => pattern(r) === p && bench.guess[r.id]), parents: [...set]});
    return {made, clashes, waste, full: D.rows.every((r) => bench.guess[r.id])};
  }
  const bracket = (text) => (text ? h("span.word", E.parse(text).map((x) => (x.live < 0 ? h("span.sc", x.s) : h("span.sort.flat.in-x", x.s)))) : h("span.missing", "no heir"));
  function drawRebuild() {
    const v = verdict(), bad = new Set(v.clashes.flatMap((c) => Object.values(c.outs).flat())), odd = new Set(v.waste.flatMap((w) => w.rows.map((r) => r.id)));
    const ready = v.full && !v.clashes.length && !v.waste.length, name = Object.fromEntries(D.langs);
    const rows = bench.grouped ? [...D.rows].sort((a, b) => (pattern(a) < pattern(b) ? -1 : pattern(a) > pattern(b) ? 1 : 0)) : D.rows;
    const hits = D.rows.filter((r) => bench.guess[r.id] === r.is).length, heard = D.rows.find((r) => r.id === bench.open);
    const paint = (r) => { if (bench.lid) return; if (bench.guess[r.id] === bench.brush) delete bench.guess[r.id]; else bench.guess[r.id] = bench.brush; keepRebuild(); drawRebuild(); };
    const say = (r) => (bad.has(r.id) ? "clash" : odd.has(r.id) ? "odd" : "");
    put(h("header.head", h("h1", "Four daughters, one lost parent"), h("div",
        h("p.brief", "Pretend Latin was never written down. All you have is four languages that descend from it. Pick a sound from the tray and give it to every row you think it stands behind."),
        h("p.when", "The rule of the game is the rule of the science: in each daughter, one parent sound in one position has one outcome."))),
      h("section.table", {dataset: {sideways: ""}},
        h("div.tray", {role: "radiogroup", "aria-label": "Parent sound"}, D.tray.map((s) => h("button.pick", {type: "button", role: "radio", "aria-checked": String(bench.brush === s), dataset: {k: "b-" + s}, onclick: () => { bench.brush = s; drawRebuild(); }}, "*" + s))),
        h("div.d-tools",
          h("button.plain", {type: "button", dataset: {k: "group"}, onclick: () => { bench.grouped = !bench.grouped; drawRebuild(); }}, bench.grouped ? "Shuffle the rows again" : "Put matching rows together"),
          h("button.plain", {type: "button", dataset: {k: "clear"}, onclick: clearParents}, "Clear the parents"),
          h("button.main", {type: "button", disabled: !ready && !bench.lid, dataset: {k: "lid"}, onclick: () => { bench.lid = !bench.lid; keepRebuild(); drawRebuild(); }}, bench.lid ? "Cover the Latin" : "Uncover the Latin")),
        h("div.d-rows", {class: bench.lid ? "lid" : ""},
          h("div.d-row.d-head", h("span", "Meaning"), D.langs.map(([, n]) => h("span", n)), h("span", "Parent"), h("span", "Latin")),
          rows.map((r) => h("div.d-row", {class: say(r)},
            h("button.d-line", {type: "button", dataset: {k: "r-" + r.id}, "aria-label": `${r.means}: ${codes.map((l) => (r.w[l] || "none").replace(/[[\]]/g, "")).join(", ")}. Parent: ${bench.guess[r.id] || "not given"}`, onclick: () => paint(r)},
              h("span.means", r.means), D.langs.map(([l, n]) => h("span.d-w", {dataset: {l: n}}, bracket(r.w[l]))),
              h("span.d-p", bench.guess[r.id] ? h("span.sort.in-d", "*" + bench.guess[r.id]) : h("span.hole", "?")),
              h("span.d-l", {dataset: {l: "Latin"}}, bench.lid ? h("span", {class: bench.guess[r.id] === r.is ? "yes" : "nope"}, bracket(r.latin)) : h("span.cover", ""))),
            bench.lid && r.note ? h("p.d-note", r.note) : null)))),
      h("section.findings",
        h("div.laws", D.langs.map(([l, n]) => h("article", h("h3", n),
          v.made[l].length ? h("ul", v.made[l].map(({parent, at, both, outs}) => h("li", {class: Object.keys(outs).length > 1 ? "clash" : ""}, `*${parent}${both ? ` ${at}` : ""} > ${Object.keys(outs).map((o) => (o === "∅" ? "nothing" : o)).join(", ")}`)))
            : h("p", "No laws yet.")))),
        h("div.verdict", {"aria-live": "polite"},
          bench.lid ? [h("h2", hits === D.rows.length ? "Every parent sound is right" : `${hits} of ${D.rows.length} are what Latin had`),
            h("p", hits === D.rows.length ? "Each of the four lost something, and between them they had kept enough. No daughter still says kt, and you put it back." : "Your laws hold together, but that is not enough. When several parents would fit, a linguist also asks which changes are common in the world. A stop such as kt easily softens or takes on the sound beside it; the way back is rare. Cover the Latin and try the likelier parent."),
            h("p", "One thing no amount of care would bring back: the h of hominem, man. Italian uomo, Spanish hombre, French homme and Romanian om all lost its sound, and the two that write an h learned to from Latin books. Whatever every daughter lost is gone, so a reconstruction is always less than the language was.")]
            : v.clashes.length ? v.clashes.map((c) => h("p.bad", `${name[c.lang]} would have to turn *${c.parent} ${c.at === "inside" ? "inside a word" : "at the start of a word"} into ${Object.keys(c.outs).map((o) => (o === "∅" ? "nothing" : o)).join(" and into ")}. One sound in one place cannot do that, so these rows had more than one parent.`))
              : v.waste.length ? v.waste.map((w) => h("p.bad", `${w.rows.map((r) => r.means).join(", ")}: the daughters agree in every language, so nothing shows that ${w.parents.map((p) => "*" + p).join(" and ")} were ever different. One sound will do.`))
                : ready ? h("p.good", "No clashes, and nothing wasted. Your parent language works. Uncover the Latin.")
                  : h("p", Object.keys(bench.guess).length ? "So far it holds together. Read along a row before you decide: what matters is the pattern across all four, not which daughter shouts loudest." : "Start with night, milk and eight. Read each row across, and look for others with the same four sounds."))),
      h("section.cards",
        h("article", h("h2", "Why resemblance is not enough"), h("p", "Latin habēre and German haben, both to have, look like twins and are not related: by Grimm's chain, a German h goes back to k, and the Latin relative is capere, to seize. A row that keeps its pattern is worth more than a pair that looks alike.")),
        h("article", h("h2", "What to hear in the letters"), h("p", "Spanish ch is as in church, French ch as in machine. The h of harina and humo was once said and is now silent. The t of nuit and lait is only written today. Spelling is a photograph of an older sound, and here that helps you.")),
        h("article", h("h2", "Position matters"), h("p", "The t of rota stood alone between vowels, the tt of mittere was long, and the t of septem had company. A daughter may treat each differently, and did. That is why the tray has all three."))));
  }
  const keepRebuild = () => { progress.rebuild = {guess: bench.guess, lid: bench.lid}; keep(); };
  function clearParents() {
    const was = {guess: bench.guess, lid: bench.lid}, set = (to) => { bench.guess = {...to.guess}; bench.lid = to.lid; keepRebuild(); if (app.querySelector(".d-rows")) drawRebuild(); };
    set({guess: {}, lid: false});
    if (Object.keys(was.guess).length) toast("Parents cleared.", {action: {label: "Undo", run: () => set(was)}});
  }

  // ---- Your words --------------------------------------------------------------------------------------------------------------------------
  const B = R.bench, FIRST = {text: B.texts[0], runs: ["a", "b", "c"]}, mine = {...FIRST}, LONG = 5000;  // LONG: two devices' texts, one under the other, fit
  const keepWords = () => { if (savedWords) savedWords.save({v: 1, ...mine}); };
  const ink = (parts) => parts.map((x) => (x.changed ? h("span", {class: "ch in-" + x.series}, x.now) : x.now));
  function galley() {
    const runs = mine.runs.map((id) => B.laws[id].run), end = E.shift(mine.text, runs), text = end.map((x) => x.now).join("");
    return [h("figure.paper.big", h("figcaption", mine.runs.length ? "Off the press" : "No plates in the press"), h("p", ink(end)),
        h("button.copy", {type: "button", dataset: {k: "copy-w"}, onclick: () => copy(text)}, "Copy it")),
      h("ol.galley", mine.runs.map((id, i) => {
        const law = B.laws[id], change = (d) => { const o = [...mine.runs]; o.splice(i, 1); if (d !== null) o.splice(i + d, 0, id); mine.runs = o; keepWords(); refresh(); };
        const was = E.shift(mine.text, runs.slice(0, i)).map((x) => x.now).join(""), is = E.shift(mine.text, runs.slice(0, i + 1)).map((x) => x.now).join("");
        return h("li", h("div.g-law", h("b", law.name), h("span.sign", law.sign)),
          h("p", is === was ? h("span.idle", "Nothing left for it to change.") : is),
          h("div.g-keys", h("button.step", {type: "button", disabled: !i, "aria-label": law.name + ": earlier", dataset: {k: `g${i}-`}, onclick: () => change(-1)}, "‹"),
            h("button.step", {type: "button", disabled: i === mine.runs.length - 1, "aria-label": law.name + ": later", dataset: {k: `g${i}+`}, onclick: () => change(1)}, "›"),
            h("button.plain", {type: "button", "aria-label": "Take out " + law.name, dataset: {k: `g${i}x`}, onclick: () => change(null)}, "Take out")));
      }))];
  }
  function refresh() {
    const held = document.activeElement && document.activeElement.dataset.k, box = app.querySelector(".g-box");
    if (!box) return;
    box.replaceChildren(...galley());
    const again = held && app.querySelector(`[data-k="${CSS.escape(held)}"]`);
    if (again && again !== document.activeElement) again.focus({preventScroll: true});
  }
  function takeSet(runs) {
    const was = mine.runs, set = (to) => { mine.runs = [...to]; keepWords(); refresh(); };
    set(runs);
    if (was.length && was.join(" ") !== runs.join(" ")) toast("Plates replaced.", {action: {label: "Undo", run: () => set(was)}});
  }
  function drawWords() {
    const area = h("textarea", {id: "text", rows: "3", maxlength: String(LONG), dataset: {k: "text"}, value: mine.text, oninput: (e) => { mine.text = e.target.value; keepWords(); refresh(); }});
    area.spellcheck = false;
    const setText = (t) => { mine.text = t; area.value = t; keepWords(); refresh(); };
    put(h("header.head", h("h1", "What would it do to your name?"), h("div",
        h("p.brief", "Type anything and put plates in the press. A name works well, and so does a line you know by heart."),
        h("p.when", "It works from spelling, so it guesses at the sounds: a c is taken for k unless e, i or y follows, and the gh in night is left alone."))),
      h("section.press",
        h("div.feed", h("label", {for: "text"}, "Your text"), area,
          h("p.tries", h("span", "Or take a line: "), B.texts.map((t, i) => h("button.link", {type: "button", dataset: {k: "t" + i}, onclick: () => setText(t)}, t)))),
        h("div.g-box", galley()),
        h("div.feed.f-plates",
          h("h2", "Whole histories"), h("div.sets", B.sets.map((s) => h("button.plain", {type: "button", dataset: {k: "s-" + s.id}, onclick: () => takeSet(s.runs)}, s.name))),
          h("h2", "Single plates"), h("div.shelf", Object.entries(B.laws).map(([id, l]) => h("button.mini", {type: "button", dataset: {k: "l-" + id}, onclick: () => {
            if (mine.runs.length >= 12) return toast("The press holds twelve plates");
            mine.runs = [...mine.runs, id]; keepWords(); refresh();
          }}, h("b", l.name), h("span.sign", l.sign)))),
          h("p.small", "A plate can go in twice. Run Grimm's chain again and again and see what is left: after a few turns nearly everything has become a hiss, and there is nothing left to shift."))));
  }

  // ---- Notes --------------------------------------------------------------------------------------------------------------------------------
  const TERMS = [
    ["Sound law", "A change that hits every word with a certain sound in a certain place, at a certain time. Words do not get to opt out one by one."],
    ["Phoneme", "A sound that can tell two words apart. English p and b are two phonemes, because pin and bin are two words."],
    ["Allophone", "One of several versions of a phoneme, chosen by its surroundings. The p of pin has a puff of air and the p of spin has not. No English word depends on it, so few speakers notice."],
    ["Merger", "Two sounds become one. From then on nothing in the sound says which was which. Only related forms that still differ, or a sister language that kept them apart, can tell."],
    ["Cognates", "Words in different languages that descend from one word: father, pater and pitár. Loans are not cognates, however alike they look."],
    ["Correspondence set", "The same row of sounds turning up again and again across related words, such as Italian tt, Spanish ch, French t, Romanian pt. The row is the evidence. Resemblance is not."],
    ["Reconstruction", "The parent sound that explains a row with the fewest and most ordinary changes. It carries an asterisk because nobody recorded it."],
    ["Relative chronology", "Knowing that one change came before another without knowing the date of either. It is what every room here is about."],
  ];
  const BOOKS = [
    ["Winfred P. Lehmann (ed.), A Reader in Nineteenth-Century Historical Indo-European Linguistics", "Grimm, Grassmann and Verner in English, free online", "https://lrc.la.utexas.edu/books/reader"],
    ["Wiktionary's reconstructions", "Where most single forms here can be looked up, with references", "https://en.wiktionary.org/wiki/Category:Proto-Indo-European_lemmas"],
    ["Verner's law, Wikipedia", "Has the Verner-before-Grimm view", "https://en.wikipedia.org/wiki/Verner%27s_law"],
    ["High German consonant shift, Wikipedia", "The dates and how far each step spread", "https://en.wikipedia.org/wiki/High_German_consonant_shift"],
    ["Kyle Gorman on Latin rhotacism", "Exceptions such as miser, taken seriously", "https://wellformedness.com/papers/gorman-2012.pdf"],
    ["Lapis Satricanus, Livius.org", "The stone that says Valesiosio", "https://www.livius.org/pictures/italy/borgo-le-ferriere-satricum/satricum-the-lapis-satricanus/"],
  ];
  function drawNotes() {
    const seen = new Map(R.list.flatMap((r) => r.keys));
    put(h("header.head", h("h1", "Notes"), h("div", h("p.brief", "How to read the letters, what the words mean, and where the machine is simpler than history was."))),
      h("div.notes", h("div",
        h("section", h("h2", "Reading the letters"), h("dl.abc", [...seen].map(([k, v]) => h("div", h("dt", k), h("dd", v))))),
        h("section", h("h2", "What is simplified"), h("ul",
          h("li", "Only the sounds on coloured type are judged. Vowels and endings changed too, by laws that are not on these machines."),
          h("li", "Starting forms are trimmed to what a room needs. A handbook would give some of them more endings, more laryngeals or a question mark."),
          h("li", "Verner's plate writes b, d and g for sounds that were at first softer, more like v and the th of this."),
          h("li", "A real law takes generations and moves through a country village by village. The plate comes down all at once."),
          h("li", "\"What the words prove\" means these words, with the laws worded this way. Other evidence can settle what they leave open."))),
        h("section", h("h2", "The type"), h("p", "Titles are in Besley, after the Clarendon that Robert Besley's foundry brought out in 1845, when this science was young. Words are in a cut of Gentium, drawn so that every language written in Latin or Greek letters could be printed in it. Both are free under the SIL Open Font License."))),
        h("div", h("section", h("h2", "Terms"), h("dl", TERMS.map(([k, v]) => h("div", h("dt", k), h("dd", v))))),
        h("section", h("h2", "The name"), h("p", "In the first room, let the second plate fall before the first. The word for two then starts with the sound of three, and in your English it would be thwo.")),
        h("section", h("h2", "Where to read on"), h("ul.books", BOOKS.map(([t, d, u]) => h("li", h("a", {href: u, rel: "noreferrer"}, t), h("span", d))))))));
  }

  // ---- start --------------------------------------------------------------------------------------------------------------------------------
  function draw(route) {
    if (route.place === "rebuild") return drawRebuild();
    if (route.place === "words") return drawWords();
    if (route.place === "notes") return drawNotes();
    const room = R.byId(route.entry) || R.list.find((r) => !done(r.id)) || R.list[0];
    drawRoom(room);
  }
  /* What is kept, as far as it still holds: an order that no longer works is dropped. */
  function takeProgress(p) {
    const rooms = {};
    for (const r of R.list) {
      const got = p.rooms && p.rooms[r.id], found = got && Array.isArray(got.found) ? got.found.filter((o) => proofOf(r).good.some((g) => g.join(" ") === o)) : [];
      if (found.length) rooms[r.id] = {day: String(got.day || ""), found};
    }
    progress = {v: 1, rooms, rebuild: null};
    bench.guess = {}; bench.lid = false;
    if (p.rebuild && p.rebuild.guess) {
      for (const r of D.rows) if (D.tray.includes(p.rebuild.guess[r.id])) bench.guess[r.id] = p.rebuild.guess[r.id];
      const v = verdict(); bench.lid = !!p.rebuild.lid && v.full && !v.clashes.length && !v.waste.length;
      progress.rebuild = {guess: bench.guess, lid: bench.lid};
    }
  }
  function takeWords(w) {
    if (typeof w.text !== "string") return;
    mine.text = w.text.slice(0, LONG);
    if (Array.isArray(w.runs)) mine.runs = w.runs.filter((id) => B.laws[id]).slice(0, 12);
  }
  (async () => {
    // on the website a room was once `#grimm`; those links still open it
    const router = P.router({places: [{at: "works", entries: true}, "rebuild", "words", "notes"], old: Object.fromEntries(R.list.map((r) => [r.id, "works/" + r.id])), onRoute: draw});
    const taken = (take) => (body) => { take(body); router.redraw(); };  // read, or saved by another device meanwhile
    savedProgress = P.docs.hold("progress", {empty: progress, merge, changed: taken(takeProgress)});
    savedWords = P.docs.hold("words", {empty: {v: 1, ...mine}, merge: (there, own, base) => E.bothWords(there, own, base || FIRST), changed: taken(takeWords)});
    [me] = await Promise.all([P.me().catch(() => null), savedProgress.ready, savedWords.ready]);  // it can be played without either
    router.start();
  })();
})();
