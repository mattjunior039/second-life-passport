const test = require("node:test"), assert = require("node:assert");
const PASS = require("../docs/assets/passport.js");
const REC = { id: "SLP-0042", serial: "4F2K", model: "Lenovo 100e", date: "2026-12-22", health: 87.6, cycles: 380, source: "ChromeOS Diagnostics",
  typed: true, repairs: [{ text: "Fixed two keys", genuine: true }], checks: ["Display", "Ports"], wipe: "Powerwash", shop: "Escuela Nº 5 修理",
  fixer: "Sam", contact: "desk@school.org", note: "Works well 👍" };

test("a signed passport opens unchanged", async () => {
  for (const cycles of [380, 0, null]) {
    const r = { ...REC, cycles }, o = await PASS.open(await PASS.sign(r, await PASS.newKeys()));
    assert.equal(o.state, "signed"); assert.deepEqual(o.record, r); assert.match(o.code, /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){2}$/);
  }
});
test("changing any byte is caught", async () => {
  const p = Buffer.from(await PASS.sign(REC, await PASS.newKeys()), "base64url");
  for (let i = 0; i < p.length; i++) { const q = Buffer.from(p); q[i] ^= 1; assert.notEqual((await PASS.open(q.toString("base64url"))).state, "signed", `byte ${i}`); }
});
test("a cut-off link is 'changed', junk is 'unreadable'", async () => {
  const p = await PASS.sign(REC, await PASS.newKeys());
  assert.equal((await PASS.open(p.slice(0, -8))).state, "changed");
  for (const bad of ["", "abc", "%%%", null, "A".repeat(4001)]) assert.equal((await PASS.open(bad)).state, "unreadable");
});
test("records that break the rules can't be signed", async () => {
  const k = await PASS.newKeys(), rep = t => ({ text: t, genuine: false });
  for (const bad of [{ serial: "4F" }, { health: 0 }, { health: 121 }, { health: NaN }, { cycles: -1 }, { cycles: undefined }, { model: "" }, { shop: " .- " },
    { note: "x".repeat(141) }, { repairs: Array(5).fill(rep("a")) }, { repairs: [rep("x".repeat(61))] }, { checks: ["Made up"] },
    { shop: "x".repeat(41) }, { model: "x".repeat(41) }, { fixer: "x".repeat(31) }, { model: "\ud800" }, { date: "yesterday" }])
    await assert.rejects(PASS.sign({ ...REC, ...bad }, k), Error, JSON.stringify(bad));
});

// Someone with their own key can sign anything, so open() can't trust a good signature alone.
async function signRaw(json) {
  const zlib = require("node:zlib"), k = await PASS.newKeys();
  const body = zlib.deflateRawSync(json), ecdsa = { name: "ECDSA", hash: "SHA-256" };
  const sig = await crypto.subtle.sign(ecdsa, k.privateKey, Buffer.concat([Buffer.from("SLP2"), body]));
  return Buffer.concat([Buffer.from(await crypto.subtle.exportKey("raw", k.publicKey)), Buffer.from(sig), body]).toString("base64url");
}
test("a good signature on bad data is unreadable", async () => {
  for (const json of [JSON.stringify("x".repeat(30000)), "{}", "null", "[]", '{"v":3}', "not json"])
    assert.equal((await PASS.open(await signRaw(json))).state, "unreadable", json.slice(0, 20));
});
test("shop and model names can't imitate the page's own result", async () => {
  const keys = await PASS.newKeys();
  for (const model of ["✅ Signed by A Desk", "⛔ X", "⚠️ X", "X” is real “"]) {
    await assert.rejects(PASS.sign({ ...REC, model }, keys)); await assert.rejects(PASS.sign({ ...REC, shop: model }, keys));
  }
  await PASS.sign({ ...REC, note: "I said “push gently” ✅" }, keys);
});
