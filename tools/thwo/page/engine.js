// The machine: a word is a row of segments, a law is a function that changes some of them, an order of laws is a history.
// Nothing here knows the page. `rooms.js` holds the words; the tests run every order of every room.
//
// How a word is written: "[bʰ]réh₂[t]ēr". What is in brackets is live (a law may change it, and it is judged); the rest is scenery, kept so
// that a law can look at what stands beside a sound.
(function (root, make) {
  if (typeof module === "object" && module.exports) module.exports = make();
  else root.Engine = make();
})(typeof self === "undefined" ? this : self, () => {
  "use strict";
  const PIECE = /[^\p{M}ʰʷː₁₂₃][\p{M}ʰʷː₁₂₃]*/gu;
  const nfd = (s) => s.normalize("NFD"), nfc = (s) => s.normalize("NFC");
  const bare = (s) => nfd(s).replace(/\p{M}/gu, "");
  const RING = "\u0325", ACUTE = "\u0301", MACRON = "\u0304";

  // ---- words ---------------------------------------------------------------------------------------------------------------
  function parse(text) {
    const segs = [];
    let live = 0;
    for (const m of text.matchAll(/\[([^\]]*)\]|([^[\]]+)/g)) {
      if (m[1] !== undefined) segs.push({s: nfc(m[1]), live: live++, born: nfc(m[1])});
      else for (const p of m[2].match(PIECE) || []) segs.push({s: nfc(p), live: -1});
    }
    return segs;
  }
  const copy = (segs) => segs.map((x) => ({...x}));
  const say = (segs) => segs.map((x) => (x.s === "∅" ? "" : x.s)).join("");
  const lives = (segs) => segs.filter((x) => x.live >= 0).map((x) => x.s);

  const isVowel = (x) => !!x && (/^[aeiouæœəʌɔɛ]/i.test(bare(x.s)) || nfd(x.s).includes(RING));
  const isLong = (x) => isVowel(x) && nfd(x.s).includes(MACRON);
  const stressed = (x) => isVowel(x) && nfd(x.s).includes(ACUTE);
  const before = (segs, i) => segs[i - 1] || null;
  const after = (segs, i) => segs[i + 1] || null;
  const letters = (x) => (x ? bare(x.s) : "");
  const voiceless = (x) => /^(p|t|k|f|þ|h|s|x)/.test(letters(x)) && !/^h[₁₂₃]/.test(x.s);

  // The series a sound was born into: its colour on the page, whatever it turns into.
  const BORN = {p: "t", t: "t", k: "t", "ḱ": "t", "kʷ": "t", pp: "t", tt: "t", b: "d", d: "d", g: "d", "ǵ": "d", "gʷ": "d",
    "bʰ": "h", "dʰ": "h", "gʰ": "h", "ǵʰ": "h", s: "s", ss: "s", "þ": "h", f: "h", h: "h", z: "s"};
  const series = (born) => BORN[nfc(born).toLowerCase()] || "x";

  // ---- laws ----------------------------------------------------------------------------------------------------------------
  // A law's `run(segs)` answers [{i, to}] for what it changes and [{i, kept}] for a sound it wanted and could not have (kept: why).
  const swap = (map, keep) => (segs) => {
    const out = [];
    segs.forEach((x, i) => {
      if (x.live < 0 || !(x.s in map)) return;
      const why = keep && keep(segs, i, x);
      out.push(why ? {i, kept: why} : {i, to: map[x.s]});
    });
    return out;
  };
  const sheltered = (segs, i) => {
    const b = before(segs, i);
    if (b && b.s === "s") return "safe behind s";
    return voiceless(b) ? `safe behind ${b.s}` : "";
  };
  const TK = {p: "f", t: "þ", k: "h", "ḱ": "h", "kʷ": "hw"}, DG = {b: "p", d: "t", g: "k", "ǵ": "k", "gʷ": "kw"},
    BH = {"bʰ": "b", "dʰ": "d", "gʰ": "g", "ǵʰ": "g"};
  const breathy = (s) => /ʰ$/.test(s) || s === "h";

  const RUN = {
    // Germanic
    grimm1: swap(TK, sheltered),
    grimm2: swap(DG),
    grimm3: swap(BH),
    grimm: (segs) => [...swap(TK, sheltered)(segs), ...swap(DG)(segs), ...swap(BH)(segs)],
    verner: swap({f: "b", "þ": "d", h: "g", s: "z"}, (segs, i) => {
      for (let j = i - 1; j >= 0; j--) if (isVowel(segs[j])) return stressed(segs[j]) ? "the stress is right before it" : "";
      return "it starts the word";
    }),
    stress: (segs) => {
      const first = segs.findIndex(isVowel);
      return segs.flatMap((x, i) => {
        if (!isVowel(x)) return [];
        const has = stressed(x), want = i === first;
        if (has === want) return [];
        const flat = nfd(x.s).replace(ACUTE, "");
        return [{i, to: nfc(want ? flat + ACUTE : flat)}];
      });
    },
    zr: swap({z: "r"}),
    // Latin
    sz: swap({s: "z"}, (segs, i) => {
      if (!before(segs, i)) return "it starts the word";
      if (!after(segs, i)) return "it ends the word";
      return isVowel(before(segs, i)) && isVowel(after(segs, i)) ? "" : "a consonant stands beside it";
    }),
    ss: swap({ss: "s"}, (segs, i) => {
      const b = before(segs, i), bb = segs[i - 2];
      return isLong(b) || (isVowel(b) && isVowel(bb)) ? "" : "the vowel before it is short";
    }),
    // Greek
    unvoice: swap({"bʰ": "pʰ", "dʰ": "tʰ", "gʰ": "kʰ", "ǵʰ": "kʰ"}),
    sh: swap({s: "h"}, (segs, i) => (i === 0 && isVowel(after(segs, i)) ? "" : "not at the start before a vowel")),
    clip: (segs) => segs.flatMap((x, i) => (x.live >= 0 && /ʰ$/.test(x.s) && letters(after(segs, i)) === "s"
      ? [{i, to: {b: "p", d: "t", g: "k", "ǵ": "k"}[x.s.slice(0, -1)] || x.s.slice(0, -1)}] : [])),
    grassmann: (segs) => {
      const at = segs.flatMap((x, i) => (x.live >= 0 && breathy(x.s) ? [i] : []));
      return at.slice(0, -1).map((i) => ({i, to: segs[i].s === "h" ? "∅" : segs[i].s.slice(0, -1)}));
    },
    // High German
    german: (segs) => segs.flatMap((x, i) => {
      if (x.live < 0) return [];
      if (x.s === "pp") return [{i, to: "pf"}];
      if (x.s === "tt") return [{i, to: "tz"}];
      if (!/^[ptk]$/.test(x.s)) return [];
      const b = before(segs, i);
      if (letters(b) === "s") return [{i, kept: "safe behind s"}];
      if (x.s === "t" && letters(after(segs, i)) === "r") return [{i, kept: "safe before r"}];
      if (isVowel(b)) return [{i, to: {p: "ff", t: "ss", k: "ch"}[x.s]}];
      return x.s === "k" ? [{i, kept: "only the far south shifted this one"}] : [{i, to: {p: "pf", t: "z"}[x.s]}];
    }),
    dt: swap({d: "t", dd: "tt"}),
    thd: swap({"þ": "d"}),
    arrive: () => [],
  };

  // One word through one order. Each stage: {law, off, segs, did: [{i, from, to}], kept: [{i, why}], here}. `joins` names the law that
  // brings the word in; until that law has had its turn the word is not there.
  function run(word, laws, order, off) {
    let segs = parse(word.start), here = !word.joins;
    const stages = [];
    for (const id of order) {
      const idle = !!(off && off.has(id)), stage = {law: id, off: idle, did: [], kept: [], here: false};
      segs = copy(segs);
      if (!idle) {
        if (word.joins === id) { here = true; stage.joined = true; }
        if (here) {
          for (const e of RUN[laws[id].run](segs)) {
            if (e.kept) stage.kept.push({i: e.i, why: e.kept});
            else { stage.did.push({i: e.i, from: segs[e.i].s, to: e.to}); }
          }
          for (const d of stage.did) segs[d.i].s = d.to;
        }
      }
      stage.here = here;
      stage.segs = segs;
      stages.push(stage);
    }
    return stages;
  }
  const same = (a, b) => { const n = (s) => (s === "ß" ? "ss" : s === "θ" ? "þ" : s.toLowerCase()); return n(a) === n(b); };
  // Which live sounds came out as recorded: [true, false], and `ok` for all of them.
  function judge(word, stages) {
    const last = stages[stages.length - 1], want = lives(parse(word.end));
    const got = last ? lives(last.segs) : lives(parse(word.start)), here = last ? last.here : !word.joins;
    const marks = want.map((w, i) => here && same(w, got[i] || ""));
    // A word marked `front` is known to have ended up stressed on its first syllable; writing does not show it, verse does.
    const lean = !!word.front && here && last.segs.findIndex(stressed) !== last.segs.findIndex(isVowel);
    return {marks, want, got, here, lean, ok: marks.every(Boolean) && !lean};
  }
  const score = (room, order, off) => room.words.map((w) => judge(w, run(w, room.laws, order, off)).ok);

  function orders(ids) {
    if (ids.length < 2) return [ids];
    return ids.flatMap((id, i) => orders([...ids.slice(0, i), ...ids.slice(i + 1)]).map((rest) => [id, ...rest]));
  }
  // What a room's words prove: every order that works, the pairs no working order turns round (with the words that would come out wrong),
  // and the pairs the words leave open.
  function proof(room) {
    const ids = Object.keys(room.laws), all = orders(ids).map((o) => ({o, ok: score(room, o)}));
    const good = all.filter((r) => r.ok.every(Boolean)).map((r) => r.o);
    const first = (o, a, b) => o.indexOf(a) < o.indexOf(b);
    const fixed = [], open = [];
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => {
      const ab = good.every((o) => first(o, a, b)), ba = good.every((o) => first(o, b, a));
      if (ab !== ba) fixed.push(ab ? [a, b] : [b, a]);
      else open.push([a, b]);
    }));
    const has = (a, b) => fixed.some(([x, y]) => x === a && y === b);
    const near = fixed.filter(([a, b]) => !ids.some((c) => has(a, c) && has(c, b)));
    const links = near.map(([a, b]) => {  // turn just this pair round in a working order where the two stand side by side
      const o = good.find((g) => g.indexOf(b) - g.indexOf(a) === 1), t = o && o.map((x) => (x === a ? b : x === b ? a : x));
      const ok = t ? score(room, t) : [];
      return {a, b, order: t, words: room.words.filter((_, i) => ok[i] === false)};
    });
    return {total: all.length, good, links, open};
  }

  // ---- your own words: spelling in, spelling out ---------------------------------------------------------------------------------
  const GROUPS = ["tch", "sch", "sh", "ch", "ck", "th", "ph", "bh", "dh", "gh", "qu", "wh", "pp", "tt", "kk", "bb", "dd", "gg", "ss", "zz", "ff"];
  const HEAR = {th: "þ", ph: "f", ck: "k", kk: "k", bh: "bʰ", dh: "dʰ", gh: "gʰ", bb: "b", gg: "g", dd: "d", ff: "f", zz: "z", q: "k"};
  const SPELL = {"þ": "th", hw: "wh", kw: "qu", "bʰ": "bh", "dʰ": "dh", "gʰ": "gh", "ß": "ss", "∅": ""};
  function hear(word) {
    const segs = [];
    for (let i = 0, n = 0; i < word.length;) {
      const low = word.toLowerCase();
      let g = GROUPS.find((x) => low.startsWith(x, i)) || low[i];
      if (g === "qu") g = "q";
      const raw = word.slice(i, i + g.length);
      let s = HEAR[g] || g;
      if (g === "gh" && i > 0) s = "";  // night, though: silent, or an f nobody can predict
      if (g === "c") s = /[eiy]/.test(low[i + 1] || "") ? "" : "k";
      if (g === "k" && i === 0 && low[1] === "n") s = "";
      const live = /^(p|t|k|b|d|g|f|þ|h|s|z|pp|tt|ss|bʰ|dʰ|gʰ)$/.test(s);
      segs.push({s: live ? s : raw, raw, live: live ? n++ : -1, born: live ? s : ""});
      i += g.length;
    }
    return segs;
  }
  function spell(x) {
    if (x.live < 0 || x.s === x.born) return x.raw;
    return SPELL[x.s] === undefined ? x.s : SPELL[x.s];
  }
  // A text through a list of laws (one may stand in it more than once): [{raw, now, changed, series}], joined it is the new text.
  function shift(text, runs) {
    return (text.match(/\p{L}+|\P{L}+/gu) || []).flatMap((part) => {
      if (!/^\p{L}/u.test(part)) return [{raw: part, now: part, changed: false}];
      const segs = hear(part);
      for (const r of runs) for (const e of RUN[r](segs)) if (e.to !== undefined) segs[e.i].s = e.to;
      const out = segs.map(spell), loud = part.length > 1 && part === part.toUpperCase() && part !== part.toLowerCase();
      if (loud) out.forEach((s, i) => { out[i] = s.toUpperCase(); });
      else if (part[0] !== part[0].toLowerCase()) { const i = out.findIndex(Boolean); if (i >= 0) out[i] = out[i][0].toUpperCase() + out[i].slice(1); }
      return segs.map((x, i) => ({raw: x.raw, now: out[i], changed: out[i].toLowerCase() !== x.raw.toLowerCase(), series: x.live < 0 ? "x" : series(x.born)}));
    });
  }

  // ---- rebuilding a parent from its daughters ---------------------------------------------------------------------------------------
  // `sets`: rows {id, d: {it, es, ...: sound or null}}; `guess`: {row id: parent sound}. `at`: where in the word it stands.
  // A daughter may not turn one parent sound in one place into two.
  function laws(sets, langs, guess) {
    const made = {}, clashes = [];
    for (const l of langs) {
      const by = {};
      for (const r of sets) {
        const p = guess[r.id], s = r.d[l];
        if (!p || !s) continue;
        const m = (by[p + " " + r.at] = by[p + " " + r.at] || {parent: p, at: r.at, outs: {}});
        (m.outs[s] = m.outs[s] || []).push(r.id);
      }
      made[l] = Object.values(by).map((m) => ({...m, both: Object.values(by).some((n) => n !== m && n.parent === m.parent)}));
      for (const m of made[l]) if (Object.keys(m.outs).length > 1) clashes.push({lang: l, ...m});
    }
    return {made, clashes};
  }

  /* "Your words" from two devices, {text, runs}: `was` is what they last agreed on. What only one of them changed is taken; of a text both changed,
     both stay, one under the other. */
  function bothWords(there, mine, was) {
    const pick = (k, both) => {
      const [a, b, c] = [there[k], mine[k], was[k]].map((x) => JSON.stringify(x));
      return a === undefined || a === c ? mine[k] : b === undefined || b === c || a === b ? there[k] : both(there[k], mine[k]);
    };
    return {...there, ...mine, runs: pick("runs", (_, b) => b),
      text: pick("text", (a, b) => (!b.trim() || a.includes(b) ? a : !a.trim() || b.includes(a) ? b : a + "\n" + b))};
  }

  return {bothWords, parse, say, lives, series, isVowel, run, judge, score, orders, proof, shift, hear, laws, RUN, same};
});
