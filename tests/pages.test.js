const test = require("node:test"), assert = require("node:assert"), vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, "..", "docs", file), "utf8");

// Runs a page's scripts, leaving some out, as if they never arrived. Returns the text of every element the page filled in.
async function openWithout(page, missing) {
  const parts = {};
  const document = { getElementById: id => parts[id] ||= { addEventListener() {}, hidden: true } };
  const window = { addEventListener() {}, crypto: {} };
  const context = vm.createContext({ document, window, crypto: {}, location: { hash: "", search: "" }, URLSearchParams, console });
  for (const [, src] of read(page + "/index.html").matchAll(/<script src="([^"]+)"/g)) {
    if (missing.some(m => src.endsWith(m))) continue;
    try { vm.runInContext(read(path.join(page, src)), context); } catch { /* the browser carries on with the next script too */ }
  }
  await new Promise(done => setTimeout(done, 5));
  return Object.values(parts).map(p => (p.innerHTML || "") + (p.textContent || "")).join(" ");
}

process.on("unhandledRejection", () => {});
test("a script that doesn't arrive gives a message, not a stuck page", async () => {
  for (const file of ["app.js", "passport.js", "view.js", "check.js", "report.js"]) assert.match(await openWithout("p", [file]), /didn't load/, "p without " + file);
  for (const file of ["app.js", "passport.js", "keys.js", "qrcode.js", "report.js"]) assert.match(await openWithout("create", [file]), /didn't load/, "create without " + file);
  for (const file of ["app.js", "report.js", "chart.js", "view.js", "qrcode.js"]) assert.match(await openWithout("health-check", [file]), /didn't load/, "health-check without " + file);
});
test("an old browser gets a message", async () => {
  assert.match(await openWithout("p", []), /too old/); assert.match(await openWithout("create", []), /too old/);
});
test("the pages explain themselves before any script runs", () => {
  for (const page of ["p", "create", "health-check"]) assert.match(read(page + "/index.html"), /If this message stays/);
});
test("the home page doesn't say which passports are fake", () => {
  const home = read("index.html"), quiz = home.slice(home.indexOf('id="quiz"'), home.indexOf("</section>", home.indexOf('id="quiz"')));
  assert.equal((quiz.match(/class="offer"/g) || []).length, 3); assert.doesNotMatch(quiz, /made up|changed|edited after|not signed|borrowed/i);
});
test("every link and picture on a page exists", () => {
  for (const page of ["", "p", "create", "health-check", "sticker"]) for (const [, url] of read(path.join(page, "index.html")).matchAll(/(?:href|src)="([^"#?:]+)(?:[#?][^"]*)?"/g)) {
    const target = path.join(__dirname, "..", "docs", page, url);
    assert.ok(fs.existsSync(url.endsWith("/") ? path.join(target, "index.html") : target), `${page || "home"} links to ${url}`);
  }
});
test("codes and links made on any page point to a passport page that exists", () => {
  const { siteRoot } = require("../docs/assets/app.js");
  for (const base of ["https://a.test/", "https://a.test/second-life-passport/"]) for (const page of ["", "p/", "create/", "health-check/", "health-check/index.html"]) {
    global.location = new URL(base + page + "?x=1#y");
    try { assert.equal(siteRoot(), base, page); } finally { delete global.location; }
  }
});
