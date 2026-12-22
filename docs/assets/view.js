// Turns a passport into HTML. Everything from the passport goes through esc(): anyone can write one.
const VIEW = (() => {
  const { REPLACE_AT, MAX_CYCLES, esc, forecast, contactHref } = typeof SLP === "undefined" ? require("./app.js") : SLP;

  function passport(record, trustHtml) {
    const b = record.battery || {};
    const f = forecast(b);
    const color = { good: "#128a4b", new: "#128a4b", fair: "#c77700", low: "#c62828", replace: "#c62828" }[f.status] || "#999";
    const initials = (record.fixer?.name || "?").split(/\s+/).map(s => s[0]).join("").slice(0, 2).toUpperCase();

    const checks = (record.checks || []).map(c =>
      `<div class="row"><span class="k">${esc(c.name)}</span><span class="v pass">✓ ${esc(c.result || "Passed")}</span></div>`).join("");
    const repairs = (record.repairs || []).map(r =>
      `<li><b>${esc(r.part)}</b> ${r.genuine ? '<span class="pill">Genuine Lenovo part</span>' : ""}<br>${esc(r.detail || "")}<div class="d">${esc(r.date)}</div></li>`).join("");
    const timeline = (record.history || []).map(h =>
      `<li>${esc(h.event)}<div class="d">${esc(h.date)}</div></li>`).join("");
    const contact = contactHref(record.help?.contact);
    const guide = "https://www.ifixit.com/Search?query=" + encodeURIComponent(record.model || "");

    return `
  <section class="hero">
    ${trustHtml}
    <div class="model">${esc(record.model)}</div>
    <div class="meta">Passport ${esc(record.id)} · Refurbished ${esc(record.refurbished_on)}</div>
  </section>

  <section class="card">
    <h2><span class="ico">🔋</span> Battery · measured, not typed</h2>
    <div class="big">${esc(f.health)}%<small> health</small></div>
    <div class="bar"><span style="width:${Math.min(100, f.health)}%;background:${color}"></span><i class="mark" style="left:${REPLACE_AT}%"></i></div>
    <div class="scale"><span>0%</span><span>Replace at ${REPLACE_AT}%</span><span>100%</span></div>
    <div class="row" style="margin-top:8px"><span class="k">Charge cycles</span><span class="v">${esc(b.cycles)}</span></div>
    ${b.design ? `<div class="row"><span class="k">Holds now / when new</span><span class="v">${esc(b.full)} / ${esc(b.design)} ${esc(b.unit || "mWh")}</span></div>` : ""}
    <div class="forecast ${f.status}">🔮 ${esc(f.text)}${f.detail ? `<small>${esc(f.detail)}</small>` : ""}</div>
    ${b.example ? `<div class="source demo">⚠️ Demo passport: ${esc(b.example)}</div>` : `<div class="source">Read directly from the battery controller by ${esc(b.source)} on ${esc(b.measured_on)}.</div>`}
    <details><summary>How is this calculated?</summary>
      <p>Health = how much energy the battery holds now ÷ how much it held when new. The forecast takes the average wear per charge so far and projects how many charges remain before ${REPLACE_AT}% health or ${MAX_CYCLES} cycles, Lenovo's Certified Refurbished replacement standard. This is an estimate, not a guarantee.</p>
    </details>
  </section>

  <section class="card">
    <h2><span class="ico">🔒</span> Clean slate</h2>
    <div class="row"><span class="k">Previous owner's data</span><span class="v pass">✓ Erased &amp; verified</span></div>
    <div class="row"><span class="k">Method</span><span class="v">${esc(record.wipe?.method)}</span></div>
    <div class="row"><span class="k">Date</span><span class="v">${esc(record.wipe?.date)}</span></div>
    <div class="row"><span class="k">Personal info stored here</span><span class="v">None</span></div>
  </section>

  <section class="card">
    <h2><span class="ico">🛠️</span> Repairs &amp; checks</h2>
    ${repairs ? `<ul class="timeline">${repairs}</ul>` : ""}
    ${checks}
  </section>

  <section class="card">
    <h2><span class="ico">✍️</span> From the student who fixed it</h2>
    <p class="note">“${esc(record.fixer?.note)}”</p>
    <div class="signer"><div class="avatar">${esc(initials)}</div>
      <div><b>${esc(record.fixer?.name)}</b><span>${esc(record.fixer?.role)}</span></div></div>
  </section>

  <section class="card">
    <h2><span class="ico">🧭</span> This laptop's life so far</h2>
    <ul class="timeline">${timeline}</ul>
  </section>

  <section class="card">
    <h2><span class="ico">🤝</span> If something goes wrong</h2>
    <div class="actions">
      ${contact ? `<a class="btn" href="${esc(contact)}" rel="noopener"><span class="ico">🙋</span><span>Ask the student repair desk<small>${esc(record.help?.desk || "")}</small></span></a>` : ""}
      <a class="btn" href="${esc(guide)}" target="_blank" rel="noopener"><span class="ico">🔋</span><span>Battery getting weak?<small>${esc(record.help?.battery_note || "Step-by-step replacement guide")}</small></span></a>
      <a class="btn" href="https://www.lenovo.com/us/en/sustainability-product-recycling/" target="_blank" rel="noopener"><span class="ico">♻️</span><span>Done with it for good?<small>Lenovo takes devices back for free recycling</small></span></a>
    </div>
  </section>

  <section class="card">
    <h2><span class="ico">🌍</span> Why keeping it matters</h2>
    <p style="margin:0;font-size:15px;line-height:1.5">Most of a laptop's carbon footprint comes from <b>making</b> it, not using it. In one manufacturer report, about 75% of a laptop's lifetime emissions came from production. Every extra year this laptop works is a new one that doesn't have to be made.</p>
  </section>

  <footer>
    Second Life Passport is a student prototype for the KnoPro × Lenovo “Second Life, Smarter Tech” Challenge.<br>Not affiliated with or endorsed by Lenovo.
  </footer>`;
  }

  return { passport };
})();
if (typeof module !== "undefined") module.exports = VIEW;
