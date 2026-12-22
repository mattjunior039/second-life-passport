// Shared logic for Second Life Passport (static, no backend).
const SLP = (() => {
  const REPLACE_AT = 80;           // Lenovo Certified Refurbished replaces batteries under 80% health
  const MAX_CYCLES = 750;          // ...or over 750 cycles
  const CHARGES_PER_SCHOOL_YEAR = 180;

  function healthFrom(battery) {
    if (battery.design && battery.full) return Math.round((battery.full / battery.design) * 1000) / 10;
    return Number(battery.health);
  }

  // Simple linear wear model: average wear per cycle so far, projected to the 80% threshold.
  function forecast(battery) {
    const health = healthFrom(battery);
    const cycles = battery.cycles === null ? null : Number(battery.cycles) || 0; // null: this laptop doesn't report them
    if (!(health > 0)) return { health, status: "unknown", text: "Battery health not measured." };
    if (health < REPLACE_AT || cycles > MAX_CYCLES) {
      return { health, cycles, status: "replace", years: 0,
        text: `Below Lenovo's replacement standard (${REPLACE_AT}% / ${MAX_CYCLES} cycles). Battery should be replaced before reuse.` };
    }
    if (cycles === null) return { health, cycles, status: "unknown", text: "No forecast, because this laptop doesn't report charge cycles." };
    const wearPerCycle = cycles > 0 ? Math.max((100 - health) / cycles, 0.005) : null;
    if (!wearPerCycle && health < 95) return { health, cycles, status: "unknown", text: "Not enough charge history to forecast." };
    if (!wearPerCycle) return { health, cycles, status: "new", text: "Like-new battery. Not enough charge history to forecast yet." };
    const cyclesByHealth = (health - REPLACE_AT) / wearPerCycle;
    const cyclesLeft = Math.max(0, Math.min(cyclesByHealth, MAX_CYCLES - cycles));
    const years = cyclesLeft / CHARGES_PER_SCHOOL_YEAR;
    const rounded = Math.max(0.5, Math.round(years * 2) / 2);
    const status = years >= 2 ? "good" : years >= 1 ? "fair" : "low";
    const yearsText = years > 6 ? "6+ school years" : `${rounded} school year${rounded === 1 ? "" : "s"}`;
    return { health, cycles, status, years, cyclesLeft: Math.round(cyclesLeft),
      text: `About ${yearsText} before it needs a new battery`,
      detail: `${Math.round(cyclesLeft)} more full charges until it reaches ${REPLACE_AT}% health or ${MAX_CYCLES} cycles, at about one charge per school day.` };
  }

  function siteRoot() {
    const path = location.pathname.replace(/(p|create)\/(index\.html)?$/, "");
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

  return { REPLACE_AT, MAX_CYCLES, healthFrom, forecast, siteRoot, esc, num, whole, swapped, lastFour, contactHref, qr };
})();
if (typeof module !== "undefined") module.exports = SLP;
