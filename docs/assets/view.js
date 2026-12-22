// Turns a passport into HTML. Everything from the passport goes through esc(): anyone can write one.
const VIEW = (() => {
  const { REPLACE_AT, MAX_CYCLES, esc, outlook, contactHref, lastFour } = typeof SLP === "undefined" ? require("./app.js") : SLP;
  const COLORS = { good: "#128a4b", fair: "#c77700", bad: "#c62828" };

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

  const LENOVO = "https://www.lenovo.com/gb/en/solutions/sustainability-solutions/climate-action/certified-refurbishment-services/";
  // Shared by passports and the check for any laptop.
  function battery({ health, cycles, service }, below = "") {
    const o = outlook(health, cycles, service);
    return `
    <div class="big">${esc(health)}%<small> of its original capacity</small></div>
    <div class="bar"><span style="width:${Math.min(100, health)}%;background:${COLORS[o.status]}"></span><i class="mark" style="left:${REPLACE_AT}%"></i></div>
    <div class="scale"><span>0%</span><span>Replace at ${REPLACE_AT}%</span><span>100%</span></div>
    <div class="row" style="margin-top:8px"><span class="k">Charge cycles</span><span class="v">${cycles === null ? "Not reported" : esc(cycles)}</span></div>
    ${below}
    <div class="forecast ${o.status}">${esc(o.text)}</div>
    <details><summary>Where does this come from?</summary>
      <p>We read 142 battery reports that people had published online. 28 had enough history to look a year ahead. Most of those batteries lost between 0 and 13 points in that year, and about 3 in 4 stayed in the range we show. It's a rough guide, not a promise.</p>
      <p>The ${REPLACE_AT}% and ${MAX_CYCLES}-charge lines are where <a href="${LENOVO}" target="_blank" rel="noopener">Lenovo's refurbishment service</a> replaces a battery.</p>
    </details>`;
  }

  const field = (id, label, hint) => `<div><label for="${id}">${label}</label><input id="${id}" autocomplete="off" placeholder="${hint}"></div>`;

  const STEPS = {
    chromebook: `<li>Open the launcher and search for <b>Diagnostics</b>.</li><li>Read <b>Battery health</b> and <b>Cycle count</b>, or press <b>Session log</b> to save a file.</li>`,
    windows: `<li>Open <b>Command Prompt</b>, type <span class="code">powercfg /batteryreport</span> and press Enter.</li><li>It tells you where it saved <b>battery-report.html</b>.</li>`,
    mac: `<li>Hold <b>Option</b>, open the Apple menu and choose <b>System Information</b>.</li><li>Click <b>Power</b> and read <b>Maximum Capacity</b> and <b>Cycle Count</b>.</li>`,
  };
  const DEVICES = `<option value="chromebook">Chromebook</option><option value="windows">Windows</option><option value="mac">Mac</option>`;
  const COPY = `<li>Hold <b>Option</b>, open the Apple menu and choose <b>System Information</b>.</li><li>Click <b>Power</b>, then select all the text and copy it.</li>`;
  const steps = canPaste => Object.keys(STEPS).map(kind => `<ol class="steps" data-for="${kind}" hidden>${canPaste && kind === "mac" ? COPY : STEPS[kind]}</ol>`).join("");

  // The buyer's own check. page.js shows the steps and fields for the chosen laptop and compares the numbers.
  const checkCard = (record, sample) => `
  <section class="card" id="check" tabindex="-1">
    <h2><span class="ico">🔎</span> Is this the same laptop?</h2>
    ${sample ? `<p class="says">No laptop to test? Try a made-up one:</p>
    <div class="two"><button type="button" class="btn" data-try="4F2K,86,392">The right laptop</button><button type="button" class="btn" data-try="9XQ1,62,810">A swapped laptop</button></div>` : ""}
    <div id="findings" aria-live="polite"></div>
    <p class="says"><b>Passport on your phone?</b> Open <b id="address">this site</b> on the laptop, press “Check a laptop”, and scan the code it shows you. Or enter the numbers here. Nothing you enter leaves this page.</p>
    <label for="device">What kind of laptop is it?</label>
    <select id="device">${DEVICES}</select>
    ${steps()}
    <form id="laptop">
      ${field("serial", "Last 4 of the serial number (on the label underneath)", "like 7K3P")}
      <label class="btn file"><input type="file" id="report" accept=".html,.htm,.txt,text/html,text/plain"><span>Open the laptop's battery report<small>It fills in the numbers below</small></span></label>
      <div data-for="chromebook mac">${field("health", "Battery health %", "like 90")}</div>
      <div class="two" data-for="windows" hidden>${field("design", "Design capacity", "like 45,000 mWh")}${field("full", "Full charge capacity", "like 41,440 mWh")}</div>
      ${field("cycles", "Cycle count (leave blank if there isn't one)", "like 250")}
      <button class="btn primary" style="margin-top:14px">Compare with the passport</button>
    </form>
  </section>`;

  const LEVELS = { red: ["bad", "⛔"], amber: ["warn", "⚠️"], green: ["ok", "✅"], grey: ["grey", "❓"] };
  const ANSWERS = { red: "Doesn't match this passport", amber: "Look closer before you buy", green: "Matches this passport", grey: "Not enough to tell yet" };
  function findings(list, record, laptop) {
    const row = (name, passport, seen) => `<tr><th scope="row">${name}</th><td>${esc(passport)}</td><td>${esc(seen)}</td></tr>`;
    const [look, sign] = LEVELS[list[0].level]; // the worst comes first
    return `<div class="alert ${look}"><b class="answer">${sign} ${ANSWERS[list[0].level]}</b>${list.map(f => `<p>${esc(f.text)}</p>`).join("")}</div>
    <table class="compare"><tr><th></th><th scope="col">Passport</th><th scope="col">This laptop</th></tr>` +
      row("Serial ends in", record.serial, lastFour(laptop.serial) || "blank") +
      row("Battery health", record.health + "%", laptop.health === null ? "blank" : laptop.health + "%") +
      row("Charge cycles", record.cycles ?? "not reported", laptop.cycles ?? "blank") + "</table>";
  }

  function passport(record, resultHtml, sample = false) {
    const when = new Date(record.date + "T12:00");
    const date = isNaN(when) ? "" : when.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
    const initials = (record.fixer || record.shop).split(/\s+/).map(s => [...s][0]).join("").slice(0, 2).toUpperCase();
    const contact = contactHref(record.contact);
    const guide = "https://www.ifixit.com/Search?query=" + encodeURIComponent(record.model);
    const repairs = record.repairs.map(r =>
      `<li>${esc(r.text)} ${r.genuine ? '<span class="pill">Genuine part, according to the shop</span>' : ""}</li>`).join("");
    const checks = record.checks.length ? `<div class="row"><span class="k">Checks it passed, says the shop</span><span class="v">${record.checks.length}</span></div><p class="says">${esc(record.checks.join(", "))}</p>` : "";

    return `
  <section class="hero">
    ${resultHtml}
    <div class="model">${esc(record.model)}</div>
    <div class="meta">Passport ${esc(record.id)} · signed ${esc(date)} · serial ends in <b>${esc(record.serial)}</b></div>
  </section>
  <div class="duo">
  <section class="card">
    <h2><span class="ico">🔋</span> Battery</h2>
    ${battery(record)}
    <div class="source">${record.typed ? "Typed in by the shop" : "The shop says this came from the laptop's own report"}. Source: ${esc(record.source)}.</div>
  </section>
  ${checkCard(record, sample)}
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
    </div>
  </section>
  </div>`;
  }

  const swapped = () => alert("warn", "Full charge capacity is much higher than design capacity.", "Did the two numbers get swapped?");

  // For the home page's three sellers. Any other name shows nothing.
  const SELLERS = new Map([
    ["a", "Seller A changed the battery from 87% to 99% after the shop signed it. That broke the signature."],
    ["b", "Seller B is the honest one. The lowest battery number was the only one we could trust."],
    ["c", "Seller C's laptop doesn't exist. In November, this site showed the same link as “Erased &amp; verified”."],
  ]);
  const seller = who => SELLERS.has(who) ? `<div class="alert grey"><b>What was going on?</b><p>${SELLERS.get(who)}</p><p><a href="../#quiz">See the other sellers</a></p></div>` : "";

  const notReport = () => alert("warn", "We couldn't read that as a battery report.", "Check the steps, or type the numbers instead.");

  return { result, passport, findings, swapped, notReport, seller, battery, steps, DEVICES };
})();
if (typeof module !== "undefined") module.exports = VIEW;
