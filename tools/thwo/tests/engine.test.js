const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("../page/engine.js"), R = require("../page/rooms.js");
const ROOM = (id) => R.byId(id), W = (room, id) => ROOM(room).words.find((w) => w.id === id);
const out = (room, id, order) => E.say(E.run(W(room, id), ROOM(room).laws, order).at(-1).segs);

for (const room of R.list) {
  test(`${room.id}: some order gives every recorded word, and the opening order does not`, () => {
    const p = E.proof(room);
    assert.ok(p.good.length > 0 && p.good.length < p.total, `${p.good.length} of ${p.total}`);
    assert.ok(E.score(room, room.start).some((ok) => !ok));
    assert.deepEqual([...room.start].sort(), Object.keys(room.laws).sort());
  });
  test(`${room.id}: every law is needed, and every word is well written`, () => {
    const good = E.proof(room).good[0];
    for (const id of Object.keys(room.laws)) assert.ok(E.score(room, good, new Set([id])).some((ok) => !ok), `${id} could be left out`);
    for (const w of room.words) assert.equal(E.lives(E.parse(w.start)).length, E.lives(E.parse(w.end)).length, w.id);
    for (const part of room.print ? room.print.parts : []) if (Array.isArray(part)) assert.ok(W(room.id, part[0]) && E.lives(E.parse(W(room.id, part[0]).start)).length > part[1], String(part));
  });
  test(`${room.id}: each fixed pair has a word that shows it`, () => {
    for (const l of E.proof(room).links) assert.ok(l.words.length, `${l.a} before ${l.b}`);
  });
}
test("how many orders each room allows", () => {
  const n = Object.fromEntries(R.list.map((r) => { const p = E.proof(r); return [r.id, [p.good.length, p.total]]; }));
  assert.deepEqual(n, {grimm: [1, 6], verner: [2, 24], latin: [6, 24], greek: [6, 24], german: [3, 120]});
});
test("words typed on two devices: neither is lost", () => {
  const was = {v: 1, text: "Father", runs: ["a", "b"]}, w = (text, runs) => ({v: 1, text, runs: runs || was.runs}), both = (there, mine) => E.bothWords(there, mine, was);
  assert.equal(both(w("Phone"), w("Monitor")).text, "Phone\nMonitor");
  assert.deepEqual(both(w("Phone"), w("Father", ["c"])), w("Phone", ["c"]));  // one typed, the other changed the plates
  assert.deepEqual(both(w("Father", ["c"]), w("Monitor")), w("Monitor", ["c"]));
  assert.equal(both(w("Phone\nMonitor"), w("Monitor")).text, "Phone\nMonitor");  // joined already: not twice
  assert.equal(both(w(""), w("Monitor")).text, "Monitor");
});
test("wrong orders give the famous wrong words", () => {
  assert.match(out("grimm", "two", ["grimm2", "grimm1", "grimm3"]), /^þ/);
  assert.match(out("verner", "father", ["stress", "grimm", "verner", "zr"]), /^fəþ|^fə́þ/);
  assert.equal(out("latin", "causa", ["ss", "sz", "zr", "loan"]), "caura");
  assert.equal(out("greek", "hairs", ["grassmann", "unvoice", "sh", "clip"]), "dríkʰes");
  assert.match(out("german", "door", ["traders", "dt", "german", "thd", "monks"]), /^z/);
});
test("a pair of daughters that split one parent sound clash", () => {
  const rows = R.daughters.rows, langs = R.daughters.langs.map((l) => l[0]);
  const right = Object.fromEntries(rows.map((r) => [r.id, r.is]));
  assert.equal(E.laws(rows, langs, right).clashes.length, 0);
  assert.deepEqual(E.laws(rows, langs, {...right, seven: "kt"}).clashes.map((c) => c.lang), ["es"]);
  assert.equal(E.laws(rows, langs, {...right, flour: "p", smoke: "p"}).clashes.length, 0, "one sound may go two ways in two places");
  for (const r of rows) assert.ok(["inside", "at the start"].includes(r.at), r.id);
  for (const r of rows) for (const [l] of R.daughters.langs) assert.equal(!!r.w[l], r.d[l] !== null, r.id + l);
});
test("your own words", () => {
  const go = (t, ...runs) => E.shift(t, runs).map((x) => x.now).join("");
  assert.equal(go("Bed", "grimm1", "grimm2"), "Pet");
  assert.equal(go("To be or not to be", "grimm1", "grimm2", "grimm3"), "Tho pe or noth tho pe");
  assert.equal(go("water", "german"), "wasser");
  assert.equal(go("night, stone", "grimm1"), "nighth, stone");
  assert.equal(go("rose", "sz", "zr"), "rore");
  assert.equal(go("", "grimm1"), "");
  assert.equal(go("Thomas and PETER", "german", "dt", "thd"), "Domas ant PFESSER");
  assert.equal(go("O'Brien 🎉 Ça", "grimm2"), "O'Prien 🎉 Ça");
});
