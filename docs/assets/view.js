// Turns a passport into HTML. Everything from the passport goes through esc(): anyone can write one.
const VIEW = (() => {
  const { REPLACE_AT, MAX_CYCLES, esc, forecast, contactHref } = typeof SLP === "undefined" ? require("./app.js") : SLP;
  const COLORS = { good: "#128a4b", new: "#128a4b", fair: "#c77700", low: "#c62828", replace: "#c62828" };

  const badge = (level, text) => `<span class="badge ${level}">${text}</span>`;
  const alert = (level, title, text) => `<div class="alert ${level}"><b>${title}</b><br>${text}</div>`;
  const DONT_RELY = `Don't rely on it. You can still <a href="../health-check/">check the laptop yourself</a>.`;

  // What the buyer sees first: who signed this, if anyone.
  function result(verdict, opened) {
    const shop = esc(opened?.record?.shop), code = esc(opened?.code);
    const unconfirmed = `<p class="says">Not confirmed: what the shop says</p>`;
    switch (verdict.kind) {
      case "listed": return badge("ok", `✅ Signed by ${esc(verdict.name)}`) +
        `<p class="says">We know this shop, and nothing changed since it signed. It could still be wrong, so <a href="#check">check the laptop yourself</a>.</p>`;
      case "unlisted": return badge("warn", "⚠️ We don't know this shop") +
        alert("warn", `It calls itself “${shop}”.`, `Ask the shop for its code and check that it is <b class="code">${code}</b>.`) + unconfirmed;
      case "nolist": return badge("warn", "⚠️ Signed, but we couldn't check the shop list") +
        alert("warn", `It calls itself “${shop}”.`, "Check your connection and reload the page.") + unconfirmed;
      case "impostor": return badge("bad", "⛔ Wrong signature") +
        alert("bad", "This uses the name of a shop we know, but that shop didn't sign it.", DONT_RELY);
      case "changed": return badge("bad", "⛔ Changed or cut off") +
        alert("bad", "This passport was changed or cut off after it was signed.", `Scan the label again. If you still see this: ${DONT_RELY}`);
      case "unsigned": return badge("bad", "⛔ Not signed") +
        alert("bad", "Nobody signed this. Anyone could have made it.", DONT_RELY);
      default: return badge("bad", "This passport can't be read") +
        alert("bad", "The link is damaged or isn't a passport.", "Scan the label again, or ask the seller for a new link.");
    }
  }

  function battery(record) {
    const f = forecast(record);
    const color = COLORS[f.status] || "#5d6470";
    return `
  <section class="card">
    <h2><span class="ico">🔋</span> Battery</h2>
    <div class="big">${esc(f.health)}%<small> health</small></div>
    <div class="bar"><span style="width:${Math.min(100, f.health)}%;background:${color}"></span><i class="mark" style="left:${REPLACE_AT}%"></i></div>
    <div class="scale"><span>0%</span><span>Replace at ${REPLACE_AT}%</span><span>100%</span></div>
    <div class="row" style="margin-top:8px"><span class="k">Charge cycles</span><span class="v">${record.cycles === null ? "Not reported" : esc(record.cycles)}</span></div>
    <div class="forecast ${f.status}">🔮 ${esc(f.text)}${f.detail ? `<small>${esc(f.detail)}</small>` : ""}</div>
    <div class="source">${record.typed ? "Typed in by the shop" : "The shop says this came from the Health Check tool"} (${esc(record.source)}).</div>
    <details><summary>How is this calculated?</summary>
      <p>Health = how much energy the battery holds now ÷ how much it held when new. The forecast takes the average wear per charge so far and projects how many charges remain before ${REPLACE_AT}% health or ${MAX_CYCLES} cycles, Lenovo's Certified Refurbished replacement standard. This is an estimate, not a guarantee.</p>
    </details>
  </section>`;
  }

  function passport(record, resultHtml) {
    const when = new Date(record.date + "T12:00");
    const date = isNaN(when) ? "" : when.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
    const initials = (record.fixer || record.shop).split(/\s+/).map(s => [...s][0]).join("").slice(0, 2).toUpperCase();
    const contact = contactHref(record.contact);
    const guide = "https://www.ifixit.com/Search?query=" + encodeURIComponent(record.model);
    const repairs = record.repairs.map(r =>
      `<li>${esc(r.text)} ${r.genuine ? '<span class="pill">Genuine part, according to the shop</span>' : ""}</li>`).join("");
    const checks = record.checks.map(c => `<div class="row"><span class="k">${esc(c)}</span><span class="v">Passed</span></div>`).join("");

    return `
  <section class="hero">
    ${resultHtml}
    <div class="model">${esc(record.model)}</div>
    <div class="meta">Passport ${esc(record.id)} · signed ${esc(date)} · serial ends in <b>${esc(record.serial)}</b></div>
  </section>
  ${battery(record)}
  <section class="card">
    <h2><span class="ico">🔒</span> Data wipe</h2>
    <div class="row"><span class="k">Previous owner's data</span><span class="v">The shop says it was erased</span></div>
    <div class="row"><span class="k">Method</span><span class="v">${esc(record.wipe)}</span></div>
    <div class="row"><span class="k">Passport date</span><span class="v">${esc(date)}</span></div>
  </section>
  ${repairs || checks ? `
  <section class="card">
    <h2><span class="ico">🛠️</span> Repairs and checks</h2>
    ${repairs ? `<ul class="timeline">${repairs}</ul>` : ""}
    ${checks}
  </section>` : ""}
  <section class="card">
    <h2><span class="ico">✍️</span> From the shop</h2>
    ${record.note ? `<p class="note">“${esc(record.note)}”</p>` : ""}
    <div class="signer"><div class="avatar">${esc(initials)}</div>
      <div><b>${esc(record.fixer || record.shop)}</b><span>${esc(record.fixer ? record.shop : "")}</span></div></div>
  </section>

  <section class="card">
    <h2><span class="ico">🤝</span> If something goes wrong</h2>
    <div class="actions">
      ${contact ? `<a class="btn" href="${esc(contact)}" target="_blank" rel="noopener"><span class="ico">🙋</span><span>Ask the repair desk<small>${esc(record.contact)}</small></span></a>` : ""}
      <a class="btn" href="${esc(guide)}" target="_blank" rel="noopener"><span class="ico">🔋</span><span>Battery getting weak?<small>Find a repair guide on iFixit</small></span></a>
      <a class="btn" href="https://www.lenovo.com/us/en/sustainability-product-recycling/" target="_blank" rel="noopener"><span class="ico">♻️</span><span>Done with it for good?<small>Lenovo's recycling page</small></span></a>
    </div>
  </section>`;
  }

  return { result, passport };
})();
if (typeof module !== "undefined") module.exports = VIEW;
