const test = require("node:test"), assert = require("node:assert");
const SLP = require("../docs/assets/app.js"), VIEW = require("../docs/assets/view.js");
const NASTY = `"><img src=x onerror=go()>');go('`;
const BAD_CODE = /<img|<script|javascript:|<[^>]*\son\w+=/i;
const REC = { id: "SLP-1", serial: "4F2K", model: "Lenovo 100e", date: "2026-12-22", health: 87, cycles: 380, source: "ChromeOS Diagnostics", typed: true,
  repairs: [{ text: "Fixed a hinge", genuine: false }], checks: ["Ports"], wipe: "Powerwash", shop: "A Desk", fixer: "Sam", contact: "desk@school.org", note: "Hi" };

test("contact links are email or https only", () => {
  assert.equal(SLP.contactHref("desk@school.org"), "mailto:desk@school.org");
  assert.equal(SLP.contactHref("https://school.org/help"), "https://school.org/help");
  for (const bad of ["javascript:go()", "http://x.org", "a@b.org?bcc=c@d.org", NASTY, "", undefined]) assert.equal(SLP.contactHref(bad), null);
});
test("code hidden in a passport stays text", () => {
  const record = { id: NASTY, serial: NASTY, model: NASTY, date: NASTY, health: NASTY, cycles: NASTY, source: NASTY, typed: true, wipe: NASTY,
    repairs: [{ text: NASTY, genuine: true }], checks: [NASTY], shop: NASTY, fixer: NASTY, contact: "javascript:go()", note: NASTY };
  assert.doesNotMatch(VIEW.passport(record, ""), BAD_CODE);
  for (const kind of ["listed", "unlisted", "nolist", "impostor"])
    assert.doesNotMatch(VIEW.result({ level: "amber", kind, name: NASTY }, { record, code: NASTY }), BAD_CODE);
});
test("a passport only repeats what the shop says", () => {
  const html = VIEW.passport(REC, "");
  assert.doesNotMatch(html, /measured, not typed|verified|Read directly/i);
  assert.match(html, /The shop says it was erased/); assert.match(html, /Typed in by the shop/);
  assert.match(VIEW.passport({ ...REC, typed: false }, ""), /The shop says this came from the Health Check tool/);
  assert.doesNotMatch(html, /Genuine part/); assert.match(html, /mailto:desk@school\.org/);
});
test("no cycle count means no forecast", () => {
  const html = VIEW.passport({ ...REC, cycles: null }, "");
  assert.match(html, /not reported/i); assert.doesNotMatch(html, /school year/);
  assert.match(VIEW.passport({ ...REC, cycles: null, health: 70 }, ""), /should be replaced/);
});
test("a worn battery with 0 cycles is not called like-new", () => {
  assert.equal(SLP.forecast({ health: 85, cycles: 0 }).status, "unknown");
  assert.equal(SLP.forecast({ health: 99, cycles: 0 }).status, "new");
});
test("results use the agreed wording", () => {
  const text = (kind, name) => VIEW.result({ level: "x", kind, name }, { record: { shop: "B Desk" }, code: "K7QF-2M9X-R4TD" });
  assert.match(text("listed", "A Desk"), /Signed by A Desk/);
  assert.match(text("unlisted"), /We don't know this shop[\s\S]*B Desk[\s\S]*K7QF-2M9X-R4TD[\s\S]*Not confirmed/);
  assert.match(text("nolist"), /Signed, but we couldn't check the shop list/);
  assert.match(text("impostor"), /uses the name of a shop we know, but that shop didn't sign it/);
  assert.match(text("changed"), /changed or cut off after it was signed/);
  assert.match(text("unsigned"), /Nobody signed this\. Anyone could have made it/);
  assert.match(text("unreadable"), /This passport can't be read/);
});
test("the check links don't replace the address, which holds the passport", () => {
  assert.doesNotMatch(VIEW.result({ level: "green", kind: "listed", name: "A" }, { record: REC }) + VIEW.passport(REC, "", true), /href="#/);
});
test("only the sample offers made-up laptops to try", () => {
  assert.match(VIEW.passport(REC, "", true), /A swapped laptop/); assert.doesNotMatch(VIEW.passport(REC, ""), /A swapped laptop/);
});
test("a buyer is told not to ask the forger", () => {
  const html = VIEW.result({ level: "amber", kind: "unlisted" }, { record: REC, code: "K7QF-2M9X-R4TD" });
  assert.match(html, /Find the shop's phone number or website yourself/); assert.match(html, /Don't use a contact from this page/);
});
test("a cut-off link that can't be read says so", () => {
  assert.match(VIEW.result({ level: "red", kind: "unreadable" }, {}), /cut off/);
});
