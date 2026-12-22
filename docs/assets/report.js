// Reads the battery report a laptop makes about itself: Windows (powercfg), Chromebook (Diagnostics session log),
// or the Power page copied from a Mac's System Information. Everything happens in this browser.
const REPORT = (() => {
  const { num, whole } = typeof SLP === "undefined" ? require("./app.js") : SLP;
  const LARGEST = 5e6; // characters

  const SOURCES = { chromebook: "ChromeOS Diagnostics", windows: "Windows battery report (powercfg)", mac: "macOS System Information" };
  const plain = html => html.replace(/<[^>]*>|&nbsp;|&#160;|\ufffd/g, " ").replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'" }[e])).replace(/\s+/g, " ").trim();
  const round = n => Math.round(n * 10) / 10;
  const total = list => list.reduce((sum, n) => sum + n, 0);

  // The text of each cell that follows a label in a Windows report. More than one battery means more than one cell.
  function cells(html, label) {
    const found = new RegExp(`<td[^>]*>\\s*(?:<span[^>]*>)?\\s*${label}\\s*(?:</span>)?\\s*</td>`).exec(html);
    if (!found) return [];
    const row = html.slice(found.index + found[0].length).split("</tr>", 1)[0];
    return [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => plain(m[1]));
  }

  function windows(html) {
    const fulls = cells(html, "FULL CHARGE CAPACITY").map(whole), designs = cells(html, "DESIGN CAPACITY").map(whole);
    // Adding up a battery with only one of its two numbers would give a wrong health, so refuse it.
    const half = Array.from({ length: Math.max(fulls.length, designs.length) }).some((_, i) => Boolean(fulls[i]) !== Boolean(designs[i]));
    const full = total(fulls), design = half ? NaN : total(designs);
    const counts = cells(html, "CYCLE COUNT").map(whole).filter(n => n !== null);
    const table = html.slice(html.search(/<h2>\s*Battery capacity history/)).split("</table>", 1)[0];
    const history = [...table.matchAll(/<td class="dateTime">([\s\S]*?)<\/td>\s*<td class="mw">([\s\S]*?)<\/td>\s*<td class="mw">([\s\S]*?)<\/td>/g)]
      .map(([, when, f, d]) => ({ date: (when.match(/\d{4}-\d\d-\d\d/g) || []).pop(), health: round(whole(plain(f)) / whole(plain(d)) * 100) }))
      .filter(h => h.date && h.health > 0 && h.health <= 150);
    return { kind: "windows", health: full / design * 100, cycles: counts.length ? Math.max(...counts) : null,
      made: (cells(html, "REPORT TIME").join(" ").match(/\d{4}-\d\d-\d\d/) || [null])[0], model: cells(html, "SYSTEM PRODUCT NAME").join(" "), history };
  }

  const line = (text, label) => (new RegExp(`^[ \\t]*${label}:[ \\t]*(\\S.*?)[ \\t]*$`, "m").exec(text) || [])[1];

  function chromebook(text) {
    return { kind: "chromebook", health: whole(line(text, "Charge Full Now \\(mAh\\)")) / whole(line(text, "Charge Full Design \\(mAh\\)")) * 100,
      cycles: whole(line(text, "Cycle Count")), made: null, model: line(text, "Marketing Name") || "", history: [] };
  }

  function mac(text) {
    if (text.match(/Maximum Capacity:/g).length > 1) return null; // two laptops pasted together
    return { kind: "mac", health: num(line(text, "Maximum Capacity")), cycles: whole(line(text, "Cycle Count")), made: null, model: "", history: [],
      service: !/^Normal$/i.test(line(text, "Condition") || "Normal") };
  }

  // Returns what the report says, or null if this isn't a report we know. Never guesses.
  function read(text) {
    if (typeof text !== "string" || text.length > LARGEST) return null;
    const found = /<h2>\s*Installed batteries/.test(text) ? windows(text)
      : text.includes("--- Battery Health ---") ? chromebook(text)
      : /^\s*Maximum Capacity:/m.test(text) ? mac(text) : null;
    if (!found || !(found.health > 0 && found.health <= 120)) return null;
    found.health = round(found.health);
    if (found.cycles === 0 && found.health < 95) found.cycles = null; // it wasn't counted
    return found;
  }

  // How much the battery wore, from the laptop's own history. Null when there is too little to go on.
  function change(history) {
    const middle = list => list.map(h => h.health).sort((a, b) => a - b)[list.length >> 1]; // readings jump around from week to week
    let start = 0;
    for (let i = 2; i <= history.length - 3; i++) // batteries don't heal, so a big rise that lasts is a new one
      if (history[i].health - history[i - 1].health >= 15 && middle(history.slice(i, i + 3)) - middle(history.slice(Math.max(0, i - 3), i)) >= 15) start = i;
    const since = history.slice(start), replaced = start ? history[start].date : null;
    if (since.length < 10 && !replaced) return null;
    const lost = since.length < 10 ? null : round(middle(since.slice(0, 5)) - middle(since.slice(-5)));
    return { from: since[0].date, to: since[since.length - 1].date, lost, replaced };
  }

  return { read, change, SOURCES };
})();
if (typeof module !== "undefined") module.exports = REPORT;
