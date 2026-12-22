const test = require("node:test"), assert = require("node:assert");
const CHART = require("../docs/assets/chart.js");
const weeks = [["2025-01-01", 98], ["2025-02-01", 95], ["2025-03-01", 91]].map(([date, health]) => ({ date, health }));

test("the chart stays inside its box and marks 80%", () => {
  for (const width of [280, 640]) for (const list of [weeks, weeks.map(w => ({ ...w, health: w.health - 80 })), weeks.map(w => ({ ...w, health: w.health + 40 }))]) {
    const { svg, points } = CHART.battery(list, width);
    for (const p of points) { assert.ok(p.x >= 0 && p.x <= width, "x " + p.x); assert.ok(p.y >= 0 && p.y <= CHART.HEIGHT, "y " + p.y); }
    assert.match(svg, /80%/); assert.doesNotMatch(svg, /NaN|undefined/);
  }
});
test("less health is drawn lower", () => { const { points } = CHART.battery(weeks, 400); assert.ok(points[0].y < points[2].y); });
