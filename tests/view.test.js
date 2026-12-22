const test = require("node:test"), assert = require("node:assert");
const SLP = require("../docs/assets/app.js"), VIEW = require("../docs/assets/view.js");
const NASTY = `"><img src=x onerror=go()>');go('`;

test("contact links are email or https only", () => {
  assert.equal(SLP.contactHref("desk@school.org"), "mailto:desk@school.org");
  assert.equal(SLP.contactHref("https://school.org/help"), "https://school.org/help");
  for (const bad of ["javascript:go()", "http://x.org", "a@b.org?bcc=c@d.org", NASTY, "", undefined]) assert.equal(SLP.contactHref(bad), null);
});
test("code hidden in a passport stays text", () => {
  const html = VIEW.passport({ id: NASTY, model: NASTY, refurbished_on: NASTY, battery: { health: NASTY, cycles: NASTY, source: NASTY },
    wipe: { method: NASTY, date: NASTY }, repairs: [{ part: NASTY, detail: NASTY, date: NASTY }], checks: [{ name: NASTY, result: NASTY }],
    fixer: { name: NASTY, role: NASTY, note: NASTY }, history: [{ date: NASTY, event: NASTY }],
    help: { desk: NASTY, battery_guide: "javascript:go()", battery_note: NASTY } }, "");
  assert.doesNotMatch(html, /<img|<script|javascript:|<[^>]*\son\w+=/i);
});
