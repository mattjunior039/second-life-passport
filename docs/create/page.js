(async () => {
  const $ = id => document.getElementById(id);
  const MAX_SQUARES = 101; // more than this is too fine to scan from a printed label
  let shop = null, measured = null;

  function stop(text) { $("problem").textContent = text; $("problem").hidden = false; }
  // SLP first: if app.js didn't load, even asking about the others fails.
  if (typeof SLP === "undefined" || typeof PASS === "undefined" || typeof REPORT === "undefined" || typeof KEYS === "undefined" || typeof qrcode === "undefined")
    return stop("Part of this page didn't load. Check your connection and reload the page.");
  if (!window.crypto?.subtle || typeof CompressionStream === "undefined")
    return stop("This browser is too old to sign passports. Please update it, or try Chrome or Edge.");
  const { esc, num, whole, lastFour } = SLP;
  const CANT_SAVE = "This browser won't let us save your shop's key. Turn off private browsing, or try Chrome or Edge.";

  // --- The shop ---
  async function showShop() {
    $("shop").hidden = Boolean(shop);
    $("signer").hidden = $("station").hidden = !shop;
    if (!shop) return;
    const key = await PASS.publicKey(shop.keys);
    $("signerName").textContent = shop.name;
    $("signerCode").textContent = await PASS.code(key);
    let shops = null;
    try { shops = await (await fetch("../data/shops.json", { cache: "no-store" })).json(); } catch { /* the message says so */ }
    const issue = "https://github.com/mattjunior039/second-life-passport/issues/new?" + new URLSearchParams({
      title: `List our shop: ${shop.name}`,
      body: `Shop name: ${shop.name}\nShop code: ${await PASS.code(key)}\nPublic key: ${key}\n\nHow can we confirm this is your shop? (a school web page, for example)\n`,
    });
    const ask = `<a href="${esc(issue)}" target="_blank" rel="noopener">Ask to be listed</a> (needs a GitHub account)`;
    $("listing").innerHTML = {
      listed: "Your shop is on our list, so buyers see a green result.",
      nolist: "We couldn't load the shop list, so we can't tell what buyers will see. Check your connection and reload.",
      impostor: `<b class="wrong">Don't print labels yet. Buyers would see a red “Wrong signature”.</b> A listed shop uses this name with a different key. If that's your shop and you lost the key: ${ask} with the new one. If not, choose another name.`,
      unlisted: `Buyers will see “We don't know this shop” and can check your shop code with you. ${ask}.`,
    }[PASS.verdict({ state: "signed", publicKey: key, record: { shop: shop.name } }, shops).kind];
  }

  $("shopForm").addEventListener("submit", async event => {
    event.preventDefault();
    const name = $("shopName").value.trim(), contact = $("shopContact").value.trim();
    if (!/[\p{L}\p{N}]/u.test(name)) { $("shopWrong").textContent = "Shop name needs at least one letter or number."; return; }
    if (contact && !SLP.contactHref(contact)) { $("shopWrong").textContent = "Contact must be an email address or an https:// link."; return; }
    try {
      const saved = await KEYS.load() || shop; // keep the same key when only the name changes, or another tab made one
      const next = { name, contact, keys: saved ? saved.keys : await PASS.newKeys() };
      await KEYS.save(next);
      shop = next;
    } catch { $("shopWrong").textContent = CANT_SAVE; return; }
    $("shopWrong").textContent = "";
    navigator.storage?.persist?.().catch(() => {});
    await showShop();
  });
  $("editShop").addEventListener("click", () => {
    $("shopName").value = shop.name; $("shopContact").value = shop.contact;
    $("shop").hidden = false; $("shopName").focus();
  });

  // --- The laptop ---
  $("checks").innerHTML = PASS.CHECKS.map(c => `<label class="tick"><input type="checkbox" name="check" value="${esc(c)}"> ${esc(c)}</label>`).join("");
  $("repairs").innerHTML = [1, 2, 3, 4].map(n => `<div class="repair"><input id="repair${n}" maxlength="60" aria-label="Repair ${n}" placeholder="${n === 1 ? "What you fixed" : ""}">
    <label class="tick"><input type="checkbox" id="genuine${n}"> Used a genuine part</label></div>`).join("");

  const cycles = () => $("noCycles").checked ? null : whole($("cycles").value);
  function update() {
    $("cycles").disabled = $("noCycles").checked;
    const health = num($("health").value), ready = health > 0 && ($("noCycles").checked || cycles() !== null);
    const o = ready && SLP.outlook(health, cycles());
    $("h").textContent = ready ? `${health}%` : "–";
    $("fc").className = "forecast " + (ready ? o.status : "");
    $("fc").textContent = ready ? o.text : "Enter the battery numbers.";
  }
  function healthFromCapacities() {
    const full = whole($("full").value), design = whole($("design").value), wrong = Boolean(full && design && SLP.swapped(full, design));
    $("wrong").textContent = wrong ? "Full charge capacity is much higher than design capacity. Did the two numbers get swapped?" : "";
    if (full && design) $("health").value = wrong ? "" : SLP.healthFrom({ full, design });
  }
  for (const id of ["full", "design"]) $(id).addEventListener("input", healthFromCapacities);

  // Numbers read from the laptop's own report. If the shop changes them afterwards, the passport says "typed in".
  let lastModel = "";
  function use({ model, source, health, cycles: count }) {
    if (model || $("model").value === lastModel) $("model").value = model || ""; // keep a name the shop typed, not the last laptop's
    lastModel = model || "";
    if ([...$("source").options].some(o => o.value === source)) $("source").value = source;
    $("health").value = health; $("cycles").value = count ?? ""; $("noCycles").checked = count === null;
    measured = { health: num($("health").value), cycles: cycles(), source: $("source").value };
    update();
  }
  $("report").addEventListener("change", async () => {
    const file = $("report").files[0];
    $("report").value = "";
    if (!file) return;
    let found = null;
    try { found = REPORT.read(await file.text()); } catch { /* same message as a file we don't know */ }
    $("wrong").textContent = found ? "" : "We couldn't read that as a battery report. You can type the numbers instead.";
    if (!found) { $("health").value = $("cycles").value = ""; $("noCycles").checked = false; measured = null; update(); return; } // these belonged to the last laptop
    use({ model: found.model.slice(0, 40), source: REPORT.SOURCES[found.kind], health: found.health, cycles: found.cycles });
  });
  // "Check a laptop" sends its numbers after the #, which browsers never send to a server.
  const sent = new URLSearchParams(location.hash.slice(1));
  if (num(sent.get("health"))) use({ model: sent.get("model"), source: sent.get("source"), health: sent.get("health"), cycles: sent.get("cycles") ? whole(sent.get("cycles")) : null });
  $("serial").addEventListener("change", () => { $("serial").value = lastFour($("serial").value); });
  $("laptop").addEventListener("input", update);
  update();

  function today() {
    const d = new Date(), two = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  }
  function newId() {
    const letters = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
    return "SLP-" + [...crypto.getRandomValues(new Uint8Array(6))].map(b => letters[b % letters.length]).join("");
  }

  $("laptop").addEventListener("submit", async event => {
    event.preventDefault();
    $("wrong").textContent = "";
    const health = num($("health").value), source = $("source").value;
    const record = {
      id: newId(), serial: lastFour($("serial").value), model: $("model").value.trim(), date: today(),
      health: health ?? NaN, cycles: $("noCycles").checked ? null : cycles() ?? NaN, source,
      typed: !(measured && measured.health === health && measured.cycles === cycles() && measured.source === source),
      repairs: [1, 2, 3, 4].map(n => ({ text: $("repair" + n).value.trim(), genuine: $("genuine" + n).checked })).filter(r => r.text),
      checks: [...document.querySelectorAll("[name=check]:checked")].map(c => c.value),
      wipe: $("wipe").value.trim(), shop: shop.name, fixer: $("fixer").value.trim(), contact: shop.contact,
      note: $("note").value.replace(/\s+/g, " ").trim(),
    };
    let link, qr;
    try { link = `${SLP.siteRoot()}p/#s=${await PASS.sign(record, shop.keys)}`; }
    catch (error) { $("wrong").textContent = error.message; return; }
    try { qr = SLP.qr(link); } catch { qr = { squares: Infinity }; } // the library throws when text is too long for any code
    if (qr.squares > MAX_SQUARES) { $("wrong").textContent = "Please shorten your notes so the code can be scanned."; return; }

    $("out").innerHTML = `<h2><span class="ico">🏷️</span> Passport ${esc(record.id)}</h2>
      <div class="qrbox">${qr.svg}</div>
      <div class="actions">
        <a class="btn primary" href="${esc(link)}" target="_blank" rel="noopener">Open passport</a>
        <button type="button" class="btn" id="copy">Copy link</button>
        <button type="button" class="btn" id="print">Print label</button>
      </div>
      <p class="says">For the laptop with a serial number ending in <b>${esc(record.serial)}</b>.</p>
      <p class="says">Save the link or label now. This page doesn't keep a copy.</p>`;
    // The code itself prints 50 mm wide; the drawing adds a blank edge of 4 squares on each side.
    $("label").innerHTML = `<div style="width:${50 * (qr.squares + 8) / qr.squares}mm">${qr.svg}</div>
      <b>${esc(record.id)}</b> · serial ends in <b>${esc(record.serial)}</b><br>${esc(record.model)}<br>Signed by ${esc(record.shop)}
      <p>Scan to check this laptop. The address must start with<br><span style="white-space:nowrap">mattjunior039.github.io/second-life-passport</span></p>`;
    $("print").addEventListener("click", () => window.print());
    $("copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(link); $("copy").textContent = "Copied"; }
      catch { $("copy").textContent = "Couldn't copy. Open the passport and copy its address."; }
    });
    $("out").scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  try { shop = await KEYS.load(); } catch { return stop(CANT_SAVE); }
  $("problem").hidden = true;
  await showShop();
})();
