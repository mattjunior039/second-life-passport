const test = require("node:test"), assert = require("node:assert"), fs = require("node:fs"), path = require("node:path");
const REPORT = require("../docs/assets/report.js");
const file = name => fs.readFileSync(path.join(__dirname, "reports", name), "utf8");

test("a Windows battery report", () => {
  const r = REPORT.read(file("windows.html"));
  assert.equal(r.kind, "windows"); assert.equal(r.health, 85); assert.equal(r.cycles, null); assert.equal(r.made, "2025-12-15");
  assert.equal(r.model, "LENOVO Sample 14"); assert.equal(r.history.length, 67);
  assert.deepEqual(r.history[0], { date: "2024-09-09", health: 97 });
});
test("a Chromebook diagnostics log", () => {
  const { history, ...r } = REPORT.read(file("chromebook.txt").replace(/\n/g, "\r\n"));
  assert.deepEqual(r, { kind: "chromebook", health: 87, cycles: 392, made: null, model: "Lenovo 100e Chromebook Gen 3" }); assert.deepEqual(history, []);
});
test("text copied from a Mac", () => {
  const r = REPORT.read(file("mac.txt"));
  assert.equal(r.kind, "mac"); assert.equal(r.health, 90); assert.equal(r.cycles, 218);
});
test("two batteries are added together", () => {
  const two = file("windows.html").replace(/(DESIGN CAPACITY<\/span><\/td><td>45,000 mWh\s*<\/td>)/, "$1<td>15,000 mWh</td>")
    .replace(/(FULL CHARGE CAPACITY<\/span><\/td><td>38,250 mWh\s*<\/td>)/, "$1<td>9,750 mWh</td>").replace(/(CYCLE COUNT<\/span><\/td><td>)-/, "$1120</td><td>340");
  const r = REPORT.read(two); assert.equal(r.health, 80); assert.equal(r.cycles, 340);
});
test("a count of 0 on a worn battery means it wasn't counted", () => {
  assert.equal(REPORT.read(file("chromebook.txt").replace("Cycle Count: 392", "Cycle Count: 0")).cycles, null);
  assert.equal(REPORT.read(file("mac.txt").replace("218", "0").replace("90%", "100%")).cycles, 0);
});
test("anything else is refused, never guessed", () => {
  for (const bad of ["", "hello", "<html></html>", "Cycle Count: 5", "Battery report", file("chromebook.txt").replace("3667", "0"), file("windows.html").replace("45,000 mWh", "-"), "x".repeat(6e6)])
    assert.equal(REPORT.read(bad), null, bad.slice(0, 20));
});
test("hidden code in a report comes out as plain text or not at all", () => {
  const r = REPORT.read(file("windows.html").replace("LENOVO Sample 14", "<img src=x onerror=go()>X&amp;Y"));
  assert.equal(r.model, "X&Y");
});
test("what the history shows, in points", () => {
  const { history } = REPORT.read(file("windows.html"));
  assert.deepEqual(REPORT.change(history), { from: "2024-09-09", to: "2025-12-15", lost: 11.3, replaced: null });
});
test("too little history says nothing", () => {
  const { history } = REPORT.read(file("windows.html"));
  assert.equal(REPORT.change(history.slice(0, 8)), null); assert.equal(REPORT.change([]), null);
});
test("a new battery starts a new history", () => {
  const { history } = REPORT.read(file("windows.html")), swapped = history.map((h, i) => i < 40 ? { ...h, health: h.health - 30 } : h);
  const c = REPORT.change(swapped); assert.equal(c.replaced, history[40].date); assert.equal(c.from, history[40].date); assert.ok(c.lost > 3 && c.lost < 7, String(c.lost));
  assert.equal(REPORT.change(history.map((h, i) => i < 63 ? { ...h, health: 60 } : h)).replaced, history[63].date, "even when it is too new for a trend");
});
test("a battery that is only half described is refused", () => {
  const two = (design, full) => file("windows.html").replace(/(DESIGN CAPACITY<\/span><\/td><td>45,000 mWh\s*<\/td>)/, `$1<td>${design}</td>`).replace(/(FULL CHARGE CAPACITY<\/span><\/td><td>38,250 mWh\s*<\/td>)/, `$1<td>${full}</td>`);
  for (const [design, full] of [["0 mWh", "15,000 mWh"], ["-", "15,000 mWh"], ["15,000 mWh", "-"]]) assert.equal(REPORT.read(two(design, full)), null, design + " " + full);
  assert.equal(REPORT.read(two("-", "-")).health, 85, "an empty second slot is fine");
});
test("a Mac that asks for service never looks healthy", () => {
  const r = REPORT.read(file("mac.txt").replace("Normal", "Service Recommended").replace("90%", "96%"));
  assert.equal(r.service, true); assert.equal(require("../docs/assets/app.js").outlook(r.health, r.cycles, r.service).status, "bad");
  assert.equal(REPORT.read(file("mac.txt")).service, false);
});
test("two Macs pasted together are refused", () => { assert.equal(REPORT.read(file("mac.txt") + file("mac.txt").replace("90%", "62%")), null); });
test("an empty line never borrows the next one", () => {
  const r = REPORT.read(file("chromebook.txt").replace("Name: Lenovo 100e Chromebook Gen 3", "Name: ").replace("Count: 392", "Count: "));
  assert.equal(r.model, ""); assert.equal(r.cycles, null);
});
test("impossible health is refused, like everywhere else on the site", () => {
  assert.equal(REPORT.read(file("windows.html").replace("38,250 mWh", "63,000 mWh")), null);
});
test("odd spaces inside numbers are still spaces", () => {
  for (const space of ["&nbsp;", "&#160;", "\u00a0", "\ufffd"]) assert.equal(REPORT.read(file("windows.html").replace("38,250 mWh", `38${space}250 mWh`).replace("45,000 mWh", `45${space}000 mWh`)).health, 85, space);
});
test("one bad reading is not a new battery", () => {
  const { history } = REPORT.read(file("windows.html"));
  for (const i of [0, 1, 30, 64, 65]) assert.equal(REPORT.change(history.map((h, n) => n === i ? { ...h, health: 55 } : h)).replaced, null, "week " + i);
  assert.equal(REPORT.change(history.map((h, n) => n === 66 ? { ...h, health: 110 } : h)).replaced, null, "last week");
});
