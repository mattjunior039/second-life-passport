const test = require("node:test"), assert = require("node:assert");
const PASS = require("../docs/assets/passport.js");
const shops = [{ name: "Lincoln High Repair Desk", keys: ["K1", "K2"] }];
const by = (publicKey, shop) => ({ state: "signed", publicKey, record: { shop } });
const kind = (o, s = shops) => { const v = PASS.verdict(o, s); return `${v.level} ${v.kind}`; };

test("verdicts", () => {
  assert.deepEqual(PASS.verdict(by("K2", "Anything"), shops), { level: "green", kind: "listed", name: "Lincoln High Repair Desk" });
  assert.equal(kind(by("X", "Other Desk")), "amber unlisted");
  assert.equal(kind(by("X", "lincoln-high  REPAIR desk")), "red impostor");
  assert.equal(kind(by("K1", "Lincoln High Repair Desk"), null), "amber nolist");
  assert.equal(kind({ state: "changed" }), "red changed");
  assert.equal(kind({ state: "unsigned" }), "red unsigned");
  assert.equal(kind({ state: "unreadable" }), "red unreadable");
  assert.equal(kind(by("X", "修理店"), [{ name: "学校", keys: ["K"] }]), "amber unlisted");
});
test("the published samples give the promised results", async () => {
  const list = require("../docs/data/shops.json"), p = require("../docs/data/passports.json");
  const of = async id => PASS.verdict(await PASS.open(p[id]), list).kind;
  assert.equal(await of("SLP-0042"), "listed"); assert.equal(await of("edited"), "changed"); assert.equal(await of("impostor"), "impostor");
});
test("shop names that differ only in vowel signs are different shops", () => {
  const kind = (listed, shop) => PASS.verdict({ state: "signed", publicKey: "new", record: { shop } }, [{ name: listed, keys: ["old"] }]).kind;
  assert.equal(kind("कला", "कील"), "unlisted"); assert.equal(kind("ร้านดี", "ร้านดู"), "unlisted"); assert.equal(kind("कला", " कला "), "impostor");
});
