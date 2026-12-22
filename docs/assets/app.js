// Shared logic for Second Life Passport (static, no backend).
const SLP = (() => {
  const REPLACE_AT = 80;           // Lenovo's Certified Refurbishment Services replace batteries under 80% health
  const MAX_CYCLES = 750;          // ...or over 750 cycles

  function healthFrom(battery) {
    if (battery.design && battery.full) return Math.round((battery.full / battery.design) * 1000) / 10;
    return Number(battery.health);
  }

  // In 28 published battery reports with over a year of history, most batteries lost 0 to 13 points in a year.
  // Each laptop's own trend, or its charge count, didn't predict that any better.
  const LOST_IN_A_YEAR = 13;
  function outlook(health, cycles, service) {
    if (service) return { status: "bad", text: "The laptop itself says this battery needs service." };
    if (health < REPLACE_AT) return { status: "bad", text: `Below ${REPLACE_AT}%, so expect to need a new battery.` };
    if (cycles > MAX_CYCLES) return { status: "bad", text: `Over ${MAX_CYCLES} charges, so expect to need a new battery.` };
    const best = Math.min(100, Math.round(health));
    return { status: health >= 90 ? "good" : "fair", text: `A year from now: probably ${best - LOST_IN_A_YEAR}% to ${best}%.` };
  }

  function siteRoot() {
    const path = location.pathname.replace(/(p|create|health-check)\/(index\.html)?$/, "");
    return location.origin + path.replace(/index\.html$/, "");
  }

  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Reads "41,440 mWh", "41 440", "41’440", "87 %" and "87,6". A mark before exactly 3 digits separates thousands.
  function num(text) {
    const found = String(text ?? "").replace(/(\d)[\s,'’](?=\d{3}(\D|$))/g, "$1").replace(",", ".").match(/\d+(\.\d+)?/);
    return found ? Number(found[0]) : null;
  }
  // For capacities and cycles, which have no decimals: "41.440" is 41440.
  const whole = text => num(String(text ?? "").replace(/(\d)\.(?=\d{3}(\D|$))/g, "$1"));
  // A battery can hold a little more than its design capacity, but not this much.
  const swapped = (full, design) => full > design * 1.1;
  const lastFour = serial => String(serial).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-4);

  // Only addresses that can't run code: a plain email, or an https link.
  function contactHref(contact) {
    const text = String(contact ?? "").trim();
    if (/^[\w.+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(text)) return "mailto:" + text;
    try { return new URL(text).protocol === "https:" ? text : null; } catch { return null; }
  }

  // Lowest error correction keeps signed links small enough to print.
  function qr(text) {
    const code = (typeof qrcode === "undefined" ? require("./vendor/qrcode.js") : qrcode)(0, "L");
    code.addData(text);
    code.make();
    return { svg: code.createSvgTag({ cellSize: 4, margin: 16, scalable: true }), squares: code.getModuleCount() };
  }

  return { REPLACE_AT, MAX_CYCLES, healthFrom, outlook, siteRoot, esc, num, whole, swapped, lastFour, contactHref, qr };
})();
if (typeof module !== "undefined") module.exports = SLP;
