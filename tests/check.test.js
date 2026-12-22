const test = require("node:test"), assert = require("node:assert");
const SLP = require("../docs/assets/app.js"), CHECK = require("../docs/assets/check.js");
const kinds = (serial, health, cycles, rec = {}) => CHECK.compare({ serial: "4F20", health: 87, cycles: 380, ...rec }, { serial, health, cycles }).map(r => r.kind);

test("numbers are read the way reports print them", () => {
  for (const [t, n] of [["41,440 mWh", 41440], ["87 %", 87], ["87,6", 87.6], [" 380 ", 380], ["0", 0], ["", null], ["-", null], ["abc", null]]) assert.equal(SLP.num(t), n, t);
});
test("serial", () => {
  for (const s of ["4F20", "4f2o", "PF-3X4F20", " 4f20 "]) assert.deepEqual(kinds(s, 87, 380), ["match"], s);
  assert.deepEqual(kinds("9999", 87, 380), ["serial"]);
  assert.deepEqual(kinds("F20", 87, 380), ["partial"]);
});
test("battery limits", () => {
  assert.deepEqual(kinds("4F20", 82, 380), ["match"]);
  assert.deepEqual(kinds("4F20", 81.9, 380), ["worse"]);
  assert.deepEqual(kinds("4F20", 78, 480), ["match"]);
  assert.deepEqual(kinds("4F20", 77.9, 480), ["worse"]);
  assert.deepEqual(kinds("4F20", 87, 379), ["battery"]);
  assert.deepEqual(kinds("4F20", 100, 5), ["battery"]);
});
test("missing answers never give green", () => {
  assert.deepEqual(kinds("", 87, 380), ["partial"]); assert.deepEqual(kinds("4F20", null, 380), ["partial"]);
  assert.deepEqual(kinds("4F20", 70, null), ["lower"]); assert.deepEqual(kinds("4F20", 70, 500, { cycles: null }), ["lower"]);
  assert.deepEqual(kinds("4F20", 86, null), ["match"]);
  assert.deepEqual(kinds("9999", 60, 380), ["serial", "worse"]);
});
test("a mistyped battery number is ignored, not matched", () => {
  assert.deepEqual(kinds("4F20", 877, 380), ["partial"]); assert.deepEqual(kinds("4F20", 0, 380), ["partial"]);
});
test("a lot of extra use never excuses a worn battery", () => {
  assert.deepEqual(kinds("4F20", 70, 700, { health: 95, cycles: 100 }), ["worse", "used"]);
  assert.deepEqual(kinds("4F20", 55, 1200, { health: 99, cycles: 5 }), ["worse", "used"]);
  assert.deepEqual(kinds("4F20", 65, 810), ["worse", "used"]);
  assert.deepEqual(kinds("4F20", 86, 481), ["used"]); assert.deepEqual(kinds("4F20", 86, 480), ["match"]);
});
test("thousands marks from other countries", () => {
  for (const t of ["41 440 mWh", "41\u00a0440", "41\u202f440", "41’440", "41'440", "41.440", "41,440"]) assert.equal(SLP.whole(t), 41440, t);
  assert.equal(SLP.whole("1.041"), 1041); assert.equal(SLP.num("87.625"), 87.625); assert.equal(SLP.num("41 440 mWh"), 41440);
});
test("swapped capacities are noticed", () => {
  assert.equal(SLP.swapped(45000, 38250), true); assert.equal(SLP.swapped(38250, 45000), false); assert.equal(SLP.swapped(47000, 45000), false);
});
test("the end of a pasted serial number is kept, not the start", () => {
  assert.equal(SLP.lastFour("PF3A-4f2k."), "4F2K"); assert.equal(SLP.lastFour("4f2k"), "4F2K"); assert.equal(SLP.lastFour(""), "");
});
