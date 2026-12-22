// Turns a passport into HTML. Everything from the passport goes through esc(): anyone can write one.
const VIEW = (() => {
  const { REPLACE_AT, MAX_CYCLES, esc, forecast, contactHref, lastFour } = typeof SLP === "undefined" ? require("./app.js") : SLP;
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
        `<p class="says">We know this shop, and nothing changed since it signed. It could still be wrong, so <button type="button" class="link" data-go-check>check the laptop yourself</button>.</p>`;
      case "unlisted": return badge("warn", "⚠️ We don't know this shop") +
        alert("warn", `It calls itself “${shop}”.`, `Find the shop's phone number or website yourself and ask for its code. It should be <b class="code">${code}</b>. Don't use a contact from this page or the label.`) + unconfirmed;
      case "nolist": return badge("warn", "⚠️ Signed, but we couldn't check the shop list") +
        alert("warn", `It calls itself “${shop}”.`, "Check your connection and reload the page.") + unconfirmed;
      case "impostor": return badge("bad", "⛔ Wrong signature") +
        alert("bad", "This uses the name of a shop we know, but that shop didn't sign it.", DONT_RELY);
      case "changed": return badge("bad", "⛔ Changed or cut off") +
        alert("bad", "This passport was changed or cut off after it was signed.", `Scan the label again. If you still see this, don't rely on it. You can still <a href="../health-check/">check the laptop yourself</a>.`);
      case "unsigned": return badge("bad", "⛔ Not signed") +
        alert("bad", "Nobody signed this. Anyone could have made it.", DONT_RELY);
      default: return badge("bad", "This passport can't be read") +
        alert("bad", "The link was damaged or cut off, or it isn't a passport.", "Scan the label again, or ask the seller for a new link.");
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
    <div class="source">${record.typed ? "Typed in by the shop" : "The shop says this came from the Health Check tool"}. Source: ${esc(record.source)}.</div>
    <details><summary>How is this calculated?</summary>
      <p>Health = how much energy the battery holds now ÷ how much it held when new. The forecast takes the average wear per charge so far and projects how many charges remain before ${REPLACE_AT}% health or ${MAX_CYCLES} cycles, Lenovo's Certified Refurbished replacement standard. This is an estimate, not a guarantee.</p>
    </details>
  </section>`;
  }

  const field = (id, label, hint) => `<div><label for="${id}">${label}</label><input id="${id}" autocomplete="off" placeholder="${hint}"></div>`;

  // The buyer's own check. page.js shows the steps and fields for the chosen laptop and compares the numbers.
  const checkCard = sample => `
  <section class="card" id="check" tabindex="-1">
    <h2><span class="ico">🔎</span> Check this laptop yourself</h2>
    <p class="says">Read these numbers off the laptop in front of you. Nothing you type leaves this page.</p>
    <label for="device">What kind of laptop is it?</label>
    <select id="device"><option value="chromebook">Chromebook</option><option value="windows">Windows</option><option value="mac">Mac</option></select>
    <ol class="steps" data-for="chromebook">
      <li><b>Serial number:</b> on the label underneath, next to “S/N”. Or press <b>Alt + V</b> on the sign-in screen.</li>
      <li><b>Battery:</b> open the launcher, search for <b>Diagnostics</b>, and read <b>Battery health</b> and <b>Cycle count</b>.</li>
    </ol>
    <ol class="steps" data-for="windows" hidden>
      <li><b>Serial number:</b> on the label underneath, next to “S/N”.</li>
      <li><b>Battery:</b> open <b>Command Prompt</b>, type <span class="code">powercfg /batteryreport</span> and open the file it names. Look under “Installed batteries”. If the cycle count is “-”, leave it blank.</li>
    </ol>
    <ol class="steps" data-for="mac" hidden>
      <li>Hold <b>Option</b>, open the Apple menu and choose <b>System Information</b>.</li>
      <li><b>Serial number:</b> on the first page. <b>Battery:</b> under <b>Power</b>, read <b>Maximum Capacity</b> and <b>Cycle Count</b>.</li>
    </ol>
    <form id="laptop">
      ${field("serial", "Last 4 of the serial number", "like 7K3P")}
      <div data-for="chromebook mac">${field("health", "Battery health %", "like 90")}</div>
      <div class="two" data-for="windows" hidden>${field("design", "Design capacity", "like 45,000 mWh")}${field("full", "Full charge capacity", "like 41,440 mWh")}</div>
      ${field("cycles", "Cycle count", "like 250")}
      <button class="btn primary" style="margin-top:14px">Compare with the passport</button>
    </form>
    ${sample ? `<p class="says">No laptop to test? Try a made-up one:</p>
    <div class="two"><button type="button" class="btn" data-try="4F2K,86,392">The right laptop</button><button type="button" class="btn" data-try="9XQ1,62,810">A swapped laptop</button></div>` : ""}
    <div id="findings" aria-live="polite"></div>
    <p class="says">Also look at the address bar. The address must start with <b>mattjunior039.github.io/second-life-passport</b>.</p>
  </section>`;

  const LEVELS = { red: ["bad", "⛔"], amber: ["warn", "⚠️"], green: ["ok", "✅"], grey: ["grey", "❓"] };
  function findings(list, record, laptop) {
    const row = (name, passport, seen) => `<div class="row"><span class="k">${name}</span><span class="v">${esc(passport)} → ${esc(seen)}</span></div>`;
    return list.map(f => `<div class="alert ${LEVELS[f.level][0]}">${LEVELS[f.level][1]} <b>${esc(f.text)}</b></div>`).join("") +
      `<p class="says">Passport → this laptop</p>` +
      row("Serial ends in", record.serial, lastFour(laptop.serial) || "blank") +
      row("Battery health", record.health + "%", laptop.health === null ? "blank" : laptop.health + "%") +
      row("Charge cycles", record.cycles ?? "not reported", laptop.cycles ?? "blank");
  }

  function passport(record, resultHtml, sample = false) {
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
  ${checkCard(sample)}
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

  const swapped = () => alert("warn", "Full charge capacity is much higher than design capacity.", "Did the two numbers get swapped?");

  return { result, passport, findings, swapped };
})();
if (typeof module !== "undefined") module.exports = VIEW;
