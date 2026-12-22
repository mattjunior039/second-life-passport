// Compares a passport with the numbers a buyer reads off the laptop.
const CHECK = (() => {
  const { lastFour } = typeof SLP === "undefined" ? require("./app.js") : SLP;
  const TOOL_DIFFERENCE = 5;      // points; in 136 published reports, 9 in 10 moved less than this over two months
  const WEAR_PER_CYCLE = 0.07;    // points; typical of 40 published battery reports with 50 or more cycles
  const MOST_WEAR = 5;            // points; heavy use must never excuse a bad battery
  const NORMAL_USE = 100;         // charges between signing and selling

  // O and 0, and I and 1, look alike on small labels.
  const serialEnd = text => {
    const s = lastFour(text).replace(/O/g, "0").replace(/I/g, "1");
    return s.length < 4 ? "" : s;
  };

  // cycles and health are null when unknown. Returns the findings, worst first.
  function compare(record, laptop) {
    const serial = serialEnd(laptop.serial);
    const health = laptop.health > 0 && laptop.health <= 120 ? laptop.health : null;
    const cyclesKnown = record.cycles !== null && laptop.cycles !== null;
    const added = cyclesKnown ? Math.max(0, laptop.cycles - record.cycles) : 0;
    const drop = health === null ? 0 : Math.round((record.health - health) * 10) / 10;
    const tooLow = drop > Math.round((TOOL_DIFFERENCE + Math.min(MOST_WEAR, WEAR_PER_CYCLE * added)) * 10) / 10;

    const found = [];
    if (serial && serial !== serialEnd(record.serial))
      found.push({ level: "red", kind: "serial", text: "This passport belongs to a different laptop." });
    if (tooLow && cyclesKnown)
      found.push({ level: "red", kind: "worse", text: "The battery is worse than the passport says." });
    if (tooLow && !cyclesKnown)
      found.push({ level: "amber", kind: "lower", text: "The battery is lower than the passport says. We can't tell if that is normal wear." });
    if (added > NORMAL_USE)
      found.push({ level: "amber", kind: "used", text: `This laptop has been charged ${added} more times than the passport says. Ask the seller why.` });
    if (cyclesKnown && laptop.cycles < record.cycles)
      found.push({ level: "amber", kind: "battery", text: "This may not be the same battery. It has fewer charge cycles than the passport says." });
    if (found.length) return found;

    const missing = [!serial && "the last 4 of the serial number", health === null && "battery health"].filter(Boolean);
    if (missing.length) return [{ level: "grey", kind: "partial", text: `Not enough to tell yet. Please add ${missing.join(" and ")}.` }];
    return [{ level: "green", kind: "match", text: `Matches. We compared the serial number, battery health${cyclesKnown ? " and charge cycles" : ", but not charge cycles"}.` }];
  }

  return { compare };
})();
if (typeof module !== "undefined") module.exports = CHECK;
