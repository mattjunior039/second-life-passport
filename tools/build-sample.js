// Makes the sample passports in docs/data/passports.json and lists the sample shop in docs/data/shops.json.
// The private keys are never saved, so run this again to change a sample. Other shops in the list are kept.
// Usage: node tools/build-sample.js
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const PASS = require("../docs/assets/passport.js");
const file = name => path.join(__dirname, "..", "docs", "data", name);
const save = (name, data) => fs.writeFileSync(file(name), JSON.stringify(data, null, 2) + "\n");

const SHOP = "Sample Repair Desk (demo)";
const record = {
  id: "SLP-0042", serial: "4F2K", model: "Lenovo 100e Chromebook Gen 3", date: "2026-12-21", health: 87, cycles: 380,
  source: "ChromeOS Diagnostics", typed: true, wipe: "ChromeOS Powerwash", shop: SHOP, fixer: "Sam", contact: "",
  repairs: [{ text: "Replaced the keyboard and tested every key", genuine: true }, { text: "Tightened the loose left hinge", genuine: false }],
  checks: PASS.CHECKS, note: "This is a sample. The laptop, its numbers and Sam are made up.",
};

(async () => {
  fs.mkdirSync(file(""), { recursive: true });
  const shopKeys = await PASS.newKeys();
  const real = await PASS.sign(record, shopKeys);

  // The same passport with a better battery written in, keeping the old signature.
  const bytes = Buffer.from(real, "base64url"), json = zlib.inflateRawSync(bytes.subarray(129)).toString();
  const better = json.replace('"h":87', '"h":99');
  if (better === json) throw new Error("couldn't change the battery in the edited sample");
  const edited = Buffer.concat([bytes.subarray(0, 129), zlib.deflateRawSync(better)]).toString("base64url");

  // Someone else signs a better battery with their own key, using the sample shop's name.
  const impostor = await PASS.sign({ ...record, health: 99 }, await PASS.newKeys());

  const shops = fs.existsSync(file("shops.json")) ? JSON.parse(fs.readFileSync(file("shops.json"), "utf8")) : [];
  save("shops.json", [{ name: SHOP, keys: [await PASS.publicKey(shopKeys)] }, ...shops.filter(s => s.name !== SHOP)]);
  // A code to scan straight from the home page. Uses the browser's own library, so it matches the site's other codes.
  const code = require("../docs/assets/app.js").qr("https://mattjunior039.github.io/second-life-passport/p/?id=SLP-0042");
  fs.writeFileSync(path.join(__dirname, "..", "docs", "assets", "sample-code.svg"), code.svg + "\n");

  save("passports.json", { "SLP-0042": real, edited, impostor });
})();
