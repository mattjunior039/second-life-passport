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
  for (const file of ["app.js", "passport.js", "view.js", "check.js"]) assert.match(await openWithout("p", [file]), /didn't load/, "p without " + file);
  for (const file of ["app.js", "passport.js", "keys.js", "qrcode.js"]) assert.match(await openWithout("create", [file]), /didn't load/, "create without " + file);
});
test("an old browser gets a message", async () => {
  assert.match(await openWithout("p", []), /too old/); assert.match(await openWithout("create", []), /too old/);
});
test("the pages explain themselves before any script runs", () => {
  for (const page of ["p", "create"]) assert.match(read(page + "/index.html"), /If this message stays/);
});
