// Draws a battery's history as a line. Returns the drawing and where each point is, for the hover readout.
const CHART = (() => {
  const HEIGHT = 230, LEFT = 40, RIGHT = 46, TOP = 14, BOTTOM = 28;
  const LINE = "#1a57a6", INK = "#0f2340", MUTED = "#47597a", GRID = "#d5deea";
  const month = date => new Date(date + "T12:00").toLocaleDateString("en-US", { month: "short", year: "numeric" });

  function battery(history, width) {
    const low = Math.max(0, Math.floor((Math.min(79, ...history.map(h => h.health)) - 1) / 20) * 20);
    const high = Math.max(100, ...history.map(h => h.health));
    const first = Date.parse(history[0].date), last = Date.parse(history[history.length - 1].date);
    const x = date => LEFT + (last === first ? 0 : (Date.parse(date) - first) / (last - first)) * (width - LEFT - RIGHT);
    const y = health => TOP + (high - health) / (high - low) * (HEIGHT - TOP - BOTTOM);
    const points = history.map(h => ({ ...h, x: x(h.date), y: y(h.health) })), end = points[points.length - 1];
    const text = (at, up, words, more = "") => `<text x="${at}" y="${up}" font-size="12" fill="${MUTED}" ${more}>${words}</text>`;

    let marks = "";
    for (let level = low; level <= 100; level += 20) {
      if (level !== 80) marks += `<line x1="${LEFT}" x2="${width - RIGHT}" y1="${y(level)}" y2="${y(level)}" stroke="${GRID}"/>`;
      marks += text(LEFT - 8, y(level) + 4, level + "%", 'text-anchor="end"');
    }
    marks += `<line x1="${LEFT}" x2="${width - RIGHT}" y1="${y(80)}" y2="${y(80)}" stroke="${INK}" stroke-dasharray="4 4"/>` + text(LEFT + 6, y(80) + 15, "Replace below 80%");
    marks += text(LEFT, HEIGHT - 8, month(history[0].date)) + text(width - RIGHT, HEIGHT - 8, month(end.date), 'text-anchor="end"');
    const svg = `<svg viewBox="0 0 ${width} ${HEIGHT}" width="${width}" height="${HEIGHT}" role="img" aria-label="Battery health went from ${history[0].health}% in ${month(history[0].date)} to ${end.health}% in ${month(end.date)}">${marks}
      <path d="M${points.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}" fill="none" stroke="${LINE}" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="${end.x}" cy="${end.y}" r="5" fill="${LINE}" stroke="#fff" stroke-width="2"/>
      <text x="${end.x + 9}" y="${end.y + 4}" font-size="13" font-weight="700" fill="${INK}">${Math.round(end.health)}%</text>
      <g class="here" visibility="hidden"><line y1="${TOP}" y2="${HEIGHT - BOTTOM}" stroke="${MUTED}"/><circle r="5" fill="${LINE}" stroke="#fff" stroke-width="2"/></g></svg>`;
    return { svg, points };
  }

  return { battery, month, HEIGHT };
})();
if (typeof module !== "undefined") module.exports = CHART;
