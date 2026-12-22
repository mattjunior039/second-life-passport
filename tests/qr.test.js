const test = require("node:test"), assert = require("node:assert");
const SLP = require("../docs/assets/app.js"), PASS = require("../docs/assets/passport.js");

test("a full passport still fits a code phones can scan", async () => {
  const words = ["Replaced the cracked left hinge and tightened both hinge screws", "Swapped keyboard after liquid spill and tested all of its keys",
    "Fitted a new charging port because the old one was very loose", "Cleaned the fan, changed thermal paste, checked temperatures"];
  const record = { id: "SLP-7K3PX", serial: "4F2K", model: "Lenovo 100e Chromebook Gen 3", date: "2026-12-22", health: 87.6, cycles: 380, source: "ChromeOS Diagnostics",
    typed: true, repairs: words.map(w => ({ text: w.slice(0, 60), genuine: true })), checks: PASS.CHECKS, wipe: "ChromeOS Powerwash", shop: "Lincoln High Repair Desk",
    fixer: "Sam", contact: "repairdesk@lincolnhigh.example.org",
    note: "We tested this laptop for three days in our school library. The camera cover is stiff, so push gently. Email us if anything at all acts up!!".slice(0, 140) };
  const link = "https://mattjunior039.github.io/second-life-passport/p/#s=" + await PASS.sign(record, await PASS.newKeys());
  const { squares, svg } = SLP.qr(link);
  assert.ok(squares <= 101, `${squares} squares`); assert.match(svg, /^<svg/);
});
