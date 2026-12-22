# Signed Passports Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Passports that can't be quietly changed, and a check that lets a buyer compare one with the laptop in front of them.

**Architecture:** Still a static site on GitHub Pages. Shared logic lives in small plain-script files under `docs/assets/`, each usable from both the
browser and Node. Signing uses the browser's own Web Crypto. Pages keep no inline code.

**Tech Stack:** HTML, CSS, plain JavaScript, Web Crypto (ECDSA P-256), IndexedDB, the QR library already in `docs/assets/vendor/`, `node --test`.

**Spec:** `design/2026-12-21-signed-passports.md`

## Global Constraints

- No new packages, no server, no accounts.
- Everything in `docs/` is published. Plans, tests and tools stay outside it.
- Module pattern, as in `app.js`: `const NAME = (() => {…})(); if (typeof module !== "undefined") module.exports = NAME;`
- Every page has this in `<head>`, and no inline scripts or `on…=` attributes:
  `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">`
- Limits: link 4,000 characters, unpacked data 20 KB, 4 repairs of 60 characters, note 140 characters, QR 101 squares at error correction `L`.
  Model, shop, wipe and source: 40 characters each. Fixer: 30. Contact: 80. Serial: exactly 4 letters or numbers. Health: above 0, up to 120.
- Text on pages is plain English. The page never says a reading or a wipe is proven.
- Commits carry no AI co-author line. Pushing and publishing need Matthew's OK each time.
- No new features after Friday 25 December.

## Review Focus

1. **Numbers pasted from the Windows report** ("41,440 mWh", "87 %") are read correctly. Test in Task 4.
2. **A buyer types the whole serial number, in lower case, or O for 0.** It still matches. Test in Task 4.
3. **A chat app cuts the end off a long link.** The page says "changed or cut off", not "forged". Test in Task 2.
4. **Names and notes with accents, emoji or non-Latin letters** survive signing, and two different non-Latin shop names are not treated as the
   same. Tests in Tasks 2 and 3.
5. **A browser with storage blocked or without the needed features** gets a clear message instead of a dead button. Checked in Tasks 3 and 5.

## Files

| File | Job |
|---|---|
| `docs/assets/app.js` | Keep `healthFrom`, `forecast`, `esc`, `siteRoot`. Add `num`, `contactHref`, `qr`. Remove the old registry, fingerprint, encode and decode code. |
| `docs/assets/passport.js` (new) | `PASS`: pack, sign, open, shop code, verdict |
| `docs/assets/check.js` (new) | `CHECK`: compare a passport with a laptop |
| `docs/assets/keys.js` (new) | `KEYS`: the shop's name, contact and key pair in IndexedDB |
| `docs/assets/view.js` (new) | `VIEW`: turns a passport and verdict into HTML |
| `docs/p/page.js`, `docs/create/page.js` (new) | Page behaviour, moved out of the HTML |
| `docs/data/shops.json`, `docs/data/passports.json` (new) | Listed shops; signed samples by ID |
| `tools/build-sample.js` (new) | Makes those two files. Replaces `tools/build-registry.js`. |
| `tests/*.test.js` (new) | Run with `node --test tests/*.test.js` |

---

### Task 1: Close the code-running hole

This task can be published by itself.

**Files:** Create `docs/assets/view.js`, `docs/p/page.js`, `docs/create/page.js`, `tests/view.test.js`. Modify `docs/assets/app.js` and every page in `docs/`.

**Interfaces — Produces:**
- `SLP.contactHref(contact: string) → string | null`: `mailto:` for a plain email address, the address itself for a valid `https:` URL, otherwise `null`
- `VIEW.passport(record, trustHtml: string) → string`

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2:** Run `node --test tests/*.test.js`. Expected: FAIL, cannot find `view.js`.
- [ ] **Step 3:** Move the page HTML from `docs/p/index.html` into `VIEW.passport`, and the scripts of `p/` and `create/` into their `page.js`. Pass
  every number and text through `SLP.esc`. Replace the pop-up "Ask the student repair desk" button with a link built by `contactHref`, left out when it
  is `null`. Build the battery guide link from a fixed iFixit search address plus the model name.
- [ ] **Step 4:** Add the security policy line to every page, including the sticker template in `tools/make-sticker.js`.
- [ ] **Step 5:** Run the tests. Expected: PASS.
- [ ] **Step 6:** Serve `docs/` locally and open the sample, the Repair Station and the attack passport from the design work. Expected: pages work, the
  attack does nothing, and the console shows no policy errors.
- [ ] **Step 7:** Commit: `Stop passports from running code on the page`

### Task 2: Sign and open passports

**Files:** Create `docs/assets/passport.js`, `tests/passport.test.js`.

**Interfaces — Produces:**
- Record: `{ id, serial, model, date: "YYYY-MM-DD", health: number, cycles: number | null, source, typed: boolean, repairs: [{ text, genuine: boolean }], checks: string[], wipe, shop, fixer, contact, note }`
- `PASS.CHECKS: string[]`: the 8 check names now in the Repair Station, in fixed order (one bit each)
- `PASS.newKeys() → Promise<CryptoKeyPair>`: private key not extractable
- `PASS.sign(record, keyPair) → Promise<string>`: base64url of public key (65) + signature (64) + deflated JSON. Signed bytes: `"SLP2"` + deflated JSON. Throws an `Error` with a readable message if the record breaks a rule.
- `PASS.open(payload) → Promise<{ state: "signed", record, publicKey: string, code: string } | { state: "changed" } | { state: "unreadable" }>`: never throws
- `PASS.code(publicKey: string) → Promise<string>`: first 60 bits of SHA-256 in Crockford base32 (`0-9A-Z` without I, L, O, U), as `XXXX-XXXX-XXXX`

- [ ] **Step 1: Write the failing test**

```js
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
    { shop: "x".repeat(41) }, { model: "x".repeat(41) }, { fixer: "x".repeat(31) }])
    await assert.rejects(PASS.sign({ ...REC, ...bad }, k), Error, JSON.stringify(bad));
});
```

- [ ] **Step 2:** Run the tests. Expected: FAIL, cannot find `passport.js`.
- [ ] **Step 3:** Implement `PASS`. JSON field names are one letter each and start with version `v: 2`. `open` checks the signature before unpacking, stops
  unpacking at 20 KB, then applies the same rules as `sign`; a signed record that breaks them, or has another version, is `unreadable`.
- [ ] **Step 4:** Add a test that signs 30 KB of repeated text by hand with a real key and expects `unreadable`. Run all tests. Expected: PASS.
- [ ] **Step 5:** Commit: `Sign passports in the browser`

### Task 3: Show who signed it

**Files:** Create `tools/build-sample.js`, `docs/data/shops.json`, `docs/data/passports.json`, `tests/verdict.test.js`. Modify `passport.js`, `view.js`,
`docs/p/page.js`, `app.js`. Delete `tools/build-registry.js`, `docs/data/registry.json`, `docs/data/records.json`, `links.json`.

**Interfaces:**
- Consumes: `PASS.open`, `PASS.sign`, `PASS.newKeys`
- Produces: `PASS.verdict(opened, shops: [{ name, keys: string[] }] | null) → { level: "green" | "amber" | "red", kind: "listed" | "unlisted" | "nolist" | "impostor" | "changed" | "unsigned" | "unreadable", name?: string }`
- Produces: `VIEW.result(verdict, opened) → string`; `VIEW.passport(record, resultHtml)` now takes the new record

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2:** Run the tests. Expected: FAIL, `PASS.verdict is not a function`.
- [ ] **Step 3:** Implement `verdict`. Compare names after NFKC, lower case, and removing everything that isn't a letter or number in any script.
- [ ] **Step 4:** Write `tools/build-sample.js`. It signs the sample (`SLP-0042`, serial `4F2K`, health 87, cycles 380, fixer Sam, shop "Sample Repair Desk
  (demo)"), a copy with one data byte changed (`edited`), and a copy with health 99 signed by a second key (`impostor`). It writes only public parts.
- [ ] **Step 5:** `docs/p/page.js`: `#s=` opens a payload, `?id=` looks one up in `passports.json`, `#d=` gives `{ state: "unsigned" }`. If `shops.json`
  fails to load, pass `null`. Use the spec's exact wording for each result. Red results show no claims. Amber "unlisted" puts claims under "Not
  confirmed". If the browser lacks Web Crypto or `DecompressionStream`, say "This browser is too old to check passports. Try your phone."
- [ ] **Step 6:** Change passport wording to the spec's "Honest wording" section. Show "Cycles: not reported" and no forecast when `cycles` is `null`.
- [ ] **Step 7:** Update the Task 1 view test to the new record. Run all tests. Expected: PASS. Open all four kinds of sample locally.
- [ ] **Step 8:** Commit: `Show who signed a passport`

### Task 4: Buyer check

**Files:** Create `docs/assets/check.js`, `tests/check.test.js`. Modify `app.js`, `view.js`, `docs/p/page.js`, `style.css`.

**Interfaces — Produces:**
- `SLP.num(text) → number | null`
- `CHECK.compare(record, { serial: string, health: number | null, cycles: number | null }) → [{ level: "red" | "amber" | "green" | "grey", kind: "serial" | "worse" | "lower" | "battery" | "match" | "partial", text }]`, worst first

- [ ] **Step 1: Write the failing test**

```js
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
```

- [ ] **Step 2:** Run the tests. Expected: FAIL, cannot find `check.js`.
- [ ] **Step 3:** Implement `num` and `compare`. Allowed drop is `5 + 0.04 × added cycles`; round to one decimal before comparing. Serial: last 4 letters
  or numbers, upper case, `O` read as `0` and `I` as `1` on both sides; fewer than 4 counts as blank.
- [ ] **Step 4:** Find the steps for serial, health and cycles in Google, Microsoft, Apple and Lenovo help pages. If a step has no official source, tell
  buyers to read the serial from the label under the laptop.
- [ ] **Step 5:** Add the "Check this laptop yourself" card for green and amber passports. It has a device picker, steps, fields and results side by side
  with the passport's numbers. Windows asks for two capacities and uses `SLP.healthFrom`. Results are announced to screen readers (`aria-live="polite"`).
  It also says "The address must start with mattjunior039.github.io/second-life-passport".
- [ ] **Step 6:** On `?id=SLP-0042` only, add "The right laptop" (`4F2K`, 86, 392) and "A swapped laptop" (`9XQ1`, 62, 810).
- [ ] **Step 7:** Run all tests, then try each result at 375 px and desktop width. Commit: `Let buyers check the laptop themselves`

### Task 5: Repair Station

**Files:** Create `docs/assets/keys.js`. Modify `docs/create/index.html`, `docs/create/page.js`, `app.js`. Test: `tests/passport.test.js`.

**Interfaces:**
- Consumes: `PASS.sign`, `PASS.newKeys`, `PASS.code`, `SLP.num`
- Produces: `KEYS.load() → Promise<{ name, contact, keys } | null>`, `KEYS.save(shop) → Promise<void>`: IndexedDB database `second-life-passport`
- Produces: `SLP.qr(text) → { svg: string, squares: number }`, error correction `L`

- [ ] **Step 1:** Write a failing test that signs a record with 4 repairs of 60 characters, a 140-character note and a 24-character shop name, and expects
  `SLP.qr(link).squares <= 101`. In Node, `app.js` loads the vendor QR file with `require`.
- [ ] **Step 2:** Run it (FAIL), implement `SLP.qr`, run it again (PASS).
- [ ] **Step 3:** First visit: ask for shop name and optional contact, with the hint "Use a shared desk address, not a personal one." Then create the key,
  save it, call `navigator.storage.persist()`, and show the shop code. If storage fails, say "This browser won't let us save your shop's key. Turn off
  private browsing, or try Chrome or Edge."
- [ ] **Step 4:** Form: the fields and rules in the spec's section 5. No sample data, checks unticked, up to 4 repair rows each with its own "genuine part"
  box. `typed` is `false` only when battery values came from the address and weren't edited. Show `PASS.sign` errors next to the button.
- [ ] **Step 5:** After signing: open, copy link, shop code, and "Ask to be listed". That opens `https://github.com/mattjunior039/second-life-passport/issues/new`
  with the shop's name, code and public key filled in. Over 101 squares: "Please shorten your notes so the code can be scanned." and no passport.
- [ ] **Step 6:** In a browser: make a shop, reload (it is remembered), sign, open (amber), edit the link (red). Commit: `Let any repair shop sign passports`

### Task 6: Health Check scripts

**Files:** Modify `docs/health-check/mac.sh`, `docs/health-check/windows.ps1`, `docs/health-check/index.html`, `docs/create/page.js`.

- [ ] **Step 1:** Both scripts open `create/#model=…&source=…&design=…&full=…&cycles=…&serial=…`. `serial` is only the last 4 characters. Mac reads
  `IOPlatformSerialNumber`; Windows reads `Win32_BIOS.SerialNumber`. Windows leaves `cycles` out when there is no count or it is 0.
- [ ] **Step 2:** `page.js` reads these from `location.hash`, and ticks "This laptop doesn't report cycles" when a script sent no count.
- [ ] **Step 3:** Run the Mac script with `SLP_SITE` set to the local server. Expected: form filled, health near 87.6, 4-character serial, nothing after `?`.
  The Windows script can't be run here; say so in the patch notes.
- [ ] **Step 4:** Commit: `Health Check: send less, and never report a false zero`

### Task 7: Printed label

**Files:** Modify `docs/create/index.html`, `docs/create/page.js`, `style.css`. **First thing to cut if time runs short.**

- [ ] **Step 1:** Add "Print label". A print style shows only a 2.5 × 3.5 inch label: 50 mm QR code, ID, model, shop, and the address line from the spec.
- [ ] **Step 2:** Save it as a PDF from Chrome and measure: QR 50 mm wide. Matthew scans a paper copy with a phone. Commit: `Print a label for each passport`

### Task 8: Home page, wording and notes

**Files:** Modify `docs/index.html`, `README.md`, `slides/config.json`, `video/SCRIPT.md`, `video/STORYBOARD.md`, `video/scenes.json`. Create `PATCH_NOTES.md`.

- [ ] **Step 1:** Add "See it catch a fake" with four links: `p/?id=SLP-0042`, `p/?id=edited`, the old unsigned forgery (`p/#d=…`), `p/?id=impostor`.
- [ ] **Step 2:** Replace "measured" and "proof" claims on the home page. Replace Neil Gupta's name with Sam everywhere. `grep -rIn "Neil" --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=design .` must print nothing.
- [ ] **Step 3:** README: how signing works, how to get listed, how to run tests, known limits. Remove deleted files from its table.
- [ ] **Step 4:** `PATCH_NOTES.md`: Added, Changed, Fixed, Known limits. Every line must be something a reader can try. Commit: `Home page demos and patch notes`

### Task 9: Test everything, then publish

- [ ] **Step 1:** Run all tests. Walk through as a buyer, a shop and a judge at phone and desktop size, with keyboard only once. Fix what breaks.
- [ ] **Step 2:** Matthew runs the whole buyer check on the borrowed Chromebook and scans a label with a phone. Correct the steps if the screens differ.
- [ ] **Step 3:** Ask Matthew before merging to `main` and pushing, which publishes the site. Then repeat the four demo links on the live site.
- [ ] **Step 4:** For the video's "before" shot, run the old version from the starting commit: `git worktree add ../slp-before 3ab4950`, then serve its `docs/`.
