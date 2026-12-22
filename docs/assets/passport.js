// Signed passports. A link carries: public key (65 bytes) + signature (64) + compressed record.
// Printed passports can't be changed, so a new record layout needs a new VERSION.
const PASS = (() => {
  const { contactHref } = typeof SLP === "undefined" ? require("./app.js") : SLP;
  const VERSION = 2, KEY = 65, SIG = 64, MAX_LINK = 4000, MAX_UNPACKED = 20000;
  const CURVE = { name: "ECDSA", namedCurve: "P-256" }, ECDSA = { name: "ECDSA", hash: "SHA-256" };
  // One bit each, in this order. Only ever add to the end.
  const CHECKS = ["Display", "Keyboard", "Touchpad", "Ports", "Wi-Fi & Bluetooth", "Camera & mic", "Storage", "Charging"];

  function toB64url(bytes) {
    let s = "";
    bytes.forEach(b => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  const fromB64url = str => Uint8Array.from(atob(str.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

  function join(...parts) {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
    return out;
  }

  async function pipe(bytes, transform, max = Infinity) {
    const reader = new Blob([bytes]).stream().pipeThrough(transform).getReader();
    const chunks = [];
    for (let size = 0; ;) {
      const { done, value } = await reader.read();
      if (done) return join(...chunks);
      size += value.length;
      if (size > max) { reader.cancel().catch(() => {}); throw new Error("too large"); }
      chunks.push(value);
    }
  }

  // Returns what is wrong with a record, or null. Used before signing and again after opening.
  function problem(r) {
    const text = (value, name, max, optional) => {
      if (typeof value !== "string") return `${name} is missing.`;
      if (!optional && !value.trim()) return `Please fill in: ${name}.`;
      if (value.length > max) return `${name} is too long (${max} characters at most).`;
      // Half characters, control codes and text-direction tricks can disguise what is written.
      if (/[\ud800-\udfff\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value)) return `${name} has a character we can't use.`;
      return null;
    };
    if (!r || typeof r !== "object") return "Nothing to sign.";
    if (!Array.isArray(r.repairs) || r.repairs.length > 4) return "Please list 4 repairs at most.";
    const found = text(r.id, "Passport ID", 20) || text(r.model, "Model", 40) || text(r.source, "Battery source", 40) ||
      text(r.wipe, "Data wipe", 40) || text(r.shop, "Shop name", 40) || text(r.fixer, "Your name", 30, true) ||
      text(r.contact, "Contact", 80, true) || text(r.note, "Note", 140, true) ||
      r.repairs.map(x => text(x?.text, "Repair", 60)).find(Boolean);
    if (found) return found;
    // These would let a name pass for the page's own result.
    if (/[✅⛔⚠“”]/u.test(r.shop + r.model)) return "Shop name and model can't use ✅ ⛔ ⚠️ or curly quotes.";
    if (!/[\p{L}\p{N}]/u.test(r.shop)) return "Shop name needs at least one letter or number.";
    if (!/^[0-9A-Z]{4}$/.test(r.serial)) return "Please enter the last 4 letters or numbers of the serial number.";
    if (!/^\d{4}-\d\d-\d\d$/.test(r.date) || isNaN(Date.parse(r.date))) return "The date isn't valid.";
    if (!(typeof r.health === "number" && r.health > 0 && r.health <= 120)) return "Battery health must be a number above 0, up to 120.";
    if (r.cycles !== null && !(Number.isInteger(r.cycles) && r.cycles >= 0 && r.cycles < 100000)) return "Charge cycles must be a whole number.";
    if (typeof r.typed !== "boolean" || r.repairs.some(x => typeof x.genuine !== "boolean")) return "The passport is incomplete.";
    if (!Array.isArray(r.checks) || r.checks.some(c => !CHECKS.includes(c))) return "One of the checks isn't on our list.";
    if (r.contact && !contactHref(r.contact)) return "Contact must be an email address or an https:// link.";
    return null;
  }

  const pack = r => ({ v: VERSION, i: r.id, n: r.serial, m: r.model, d: r.date, h: r.health, c: r.cycles, s: r.source, t: +r.typed,
    r: r.repairs.map(x => [x.text, +x.genuine]), k: r.checks.reduce((bits, c) => bits | 1 << CHECKS.indexOf(c), 0),
    w: r.wipe, p: r.shop, f: r.fixer, e: r.contact, o: r.note });
  const unpack = j => ({ id: j.i, serial: j.n, model: j.m, date: j.d, health: j.h, cycles: j.c, source: j.s, typed: j.t === 1,
    repairs: j.r.map(([text, genuine]) => ({ text, genuine: genuine === 1 })), checks: CHECKS.filter((_, bit) => j.k >> bit & 1),
    wipe: j.w, shop: j.p, fixer: j.f, contact: j.e, note: j.o });

  const signedBytes = body => join(new TextEncoder().encode("SLP" + VERSION), body);
  const newKeys = () => crypto.subtle.generateKey(CURVE, false, ["sign", "verify"]);
  const publicKey = async keys => toB64url(new Uint8Array(await crypto.subtle.exportKey("raw", keys.publicKey)));

  async function sign(record, keys) {
    const wrong = problem(record);
    if (wrong) throw new Error(wrong);
    const body = await pipe(new TextEncoder().encode(JSON.stringify(pack(record))), new CompressionStream("deflate-raw"));
    const signature = new Uint8Array(await crypto.subtle.sign(ECDSA, keys.privateKey, signedBytes(body)));
    return toB64url(join(fromB64url(await publicKey(keys)), signature, body));
  }

  async function open(payload) {
    try {
      if (typeof payload !== "string" || payload.length > MAX_LINK) return { state: "unreadable" };
      const bytes = fromB64url(payload);
      if (bytes.length <= KEY + SIG) return { state: "unreadable" };
      const raw = bytes.slice(0, KEY), body = bytes.slice(KEY + SIG);
      const key = await crypto.subtle.importKey("raw", raw, CURVE, false, ["verify"]);
      if (!await crypto.subtle.verify(ECDSA, key, bytes.slice(KEY, KEY + SIG), signedBytes(body))) return { state: "changed" };
      const json = JSON.parse(new TextDecoder().decode(await pipe(body, new DecompressionStream("deflate-raw"), MAX_UNPACKED)));
      if (json.v !== VERSION) return { state: "unreadable" };
      const record = unpack(json);
      if (problem(record)) return { state: "unreadable" };
      const signer = toB64url(raw);
      return { state: "signed", record, publicKey: signer, code: await code(signer) };
    } catch { return { state: "unreadable" }; }
  }

  // Short enough to read over the phone; 60 bits, so making a key that matches another shop's code isn't practical.
  async function code(signer) {
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", fromB64url(signer)));
    let bits = 0n;
    for (const b of hash.slice(0, 8)) bits = bits << 8n | BigInt(b);
    let out = "";
    for (let shift = 59n; shift >= 4n; shift -= 5n) out += "0123456789ABCDEFGHJKMNPQRSTVWXYZ"[Number(bits >> shift & 31n)];
    return out.match(/.{4}/g).join("-");
  }

  const plainName = name => String(name).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

  // shops is the list of shops we know, or null if it didn't load.
  function verdict(opened, shops) {
    if (opened.state !== "signed") return { level: "red", kind: opened.state };
    if (!shops) return { level: "amber", kind: "nolist" };
    const listed = shops.find(s => s.keys.includes(opened.publicKey));
    if (listed) return { level: "green", kind: "listed", name: listed.name };
    if (shops.some(s => plainName(s.name) === plainName(opened.record.shop))) return { level: "red", kind: "impostor" };
    return { level: "amber", kind: "unlisted" };
  }

  return { CHECKS, newKeys, publicKey, sign, open, code, verdict };
})();
if (typeof module !== "undefined") module.exports = PASS;
