// Written without newer syntax, so an old browser reaches the message below instead of stopping at "Loading".
window.addEventListener("hashchange", function () { location.reload(); });

(async function () {
  var app = document.getElementById("app");
  function say(title, text) { app.innerHTML = '<div class="wrap"><div class="alert warn" style="margin-top:28px"><b>' + title + "</b><p>" + text + "</p></div></div>"; }

  // SLP first: if app.js didn't load, even asking about the others fails.
  if (typeof SLP === "undefined" || typeof PASS === "undefined" || typeof CHECK === "undefined" || typeof REPORT === "undefined" || typeof VIEW === "undefined") {
    say("Part of this page didn't load.", "Check your connection and reload the page.");
    return;
  }
  if (!window.crypto || !crypto.subtle || typeof DecompressionStream === "undefined") {
    say("This browser is too old to check passports.", "Try your phone.");
    return;
  }
  async function load(file) {
    var res = await fetch("../data/" + file, { cache: "no-store" });
    if (!res.ok) throw new Error(file);
    return res.json();
  }

  // The last passport opened here, so a code from the laptop's screen can be compared with it. Kept on this phone for a day.
  var LAST = "second-life-passport", DAY = 86400000;
  function remember(payload) { try { payload ? localStorage.setItem(LAST, JSON.stringify({ payload: payload, at: Date.now() })) : localStorage.removeItem(LAST); } catch (e) { /* storage is off: typing still works */ } }
  function recall() { try { var last = JSON.parse(localStorage.getItem(LAST)); return Date.now() - last.at < DAY ? last.payload : null; } catch (e) { return null; } }

  var hash = new URLSearchParams(location.hash.slice(1));
  var search = new URLSearchParams(location.search), id = search.get("id");
  var sent = /^([0-9A-Z]{4})_(\d+(?:\.\d+)?)_(\d*)$/.exec(hash.get("c") || "");
  var payload = null, opened;
  if (hash.get("d")) {
    opened = { state: "unsigned" }; // passports made before December 2026
  } else {
    if (hash.get("s")) payload = hash.get("s").replace(/[^\w-]+$/, ""); // chat apps can add a full stop
    else if (hash.has("c")) {
      payload = recall();
      if (!sent || !payload) { say("Scan the passport's label first.", "Then scan the code on the laptop's screen again, with this same phone."); return; }
    } else {
      try { payload = (await load("passports.json"))[id]; }
      catch (e) { say("We couldn't load this passport.", "Check your connection and reload the page."); return; }
    }
    opened = await PASS.open(payload);
  }

  var shops = null;
  try { shops = await load("shops.json"); } catch (e) { /* the result says the list didn't load */ }

  var verdict = PASS.verdict(opened, shops);
  var result = VIEW.result(verdict, opened) + VIEW.seller(search.get("seller"));
  app.innerHTML = verdict.level === "red" ? result : VIEW.passport(opened.record, result, !hash.has("s") && !sent && opened.state === "signed" && opened.record.id === "SLP-0042");
  if (!sent) remember(verdict.level === "red" ? null : payload);
  if (verdict.level === "red") return;

  // The buyer's check
  function byId(name) { return document.getElementById(name); }
  function each(selector, run) { Array.prototype.forEach.call(app.querySelectorAll(selector), run); }

  each("[data-go-check]", function (button) {
    button.addEventListener("click", function () { byId("check").scrollIntoView({ behavior: "smooth" }); byId("check").focus({ preventScroll: true }); });
  });
  function showDevice() {
    each("#check [data-for]", function (part) { part.hidden = part.dataset.for.split(" ").indexOf(byId("device").value) < 0; });
  }
  byId("address").textContent = SLP.siteRoot().replace(/^https?:\/\//, "");
  byId("device").addEventListener("change", showDevice);
  byId("device").value = /Windows/.test(opened.record.source) ? "windows" : /mac/i.test(opened.record.source) ? "mac" : "chromebook";
  showDevice();

  function box(name) { return byId(name).closest("[data-for]"); }
  function compare() {
    var windows = box("health").hidden, full = SLP.whole(byId("full").value), design = SLP.whole(byId("design").value);
    if (windows && full && design && SLP.swapped(full, design)) { byId("findings").innerHTML = VIEW.swapped(); return; }
    var laptop = {
      serial: byId("serial").value,
      health: !windows ? SLP.num(byId("health").value) : full && design ? SLP.healthFrom({ full: full, design: design }) : null,
      cycles: SLP.whole(byId("cycles").value)
    };
    answer(laptop);
  }
  function answer(laptop) {
    byId("findings").innerHTML = VIEW.findings(CHECK.compare(opened.record, laptop), opened.record, laptop);
    byId("findings").scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  // Puts numbers from a report or the laptop's screen into the form. They come as a health %, so Windows shows that box too.
  function fill(health, cycles) {
    box("health").hidden = false; box("full").hidden = true;
    byId("health").value = health; byId("cycles").value = cycles === null ? "" : cycles;
  }
  byId("report").addEventListener("change", async function () {
    var file = byId("report").files[0], found = null;
    byId("report").value = "";
    if (!file) return;
    try { found = REPORT.read(await file.text()); } catch (e) { /* same message as a file we don't know */ }
    if (!found) { byId("health").value = byId("cycles").value = ""; byId("findings").innerHTML = VIEW.notReport(); return; }
    fill(found.health, found.cycles);
    compare(); // without a serial number, this asks for it
    if (!byId("serial").value.trim()) byId("serial").focus({ preventScroll: true });
  });
  if (sent) {
    byId("serial").value = sent[1]; fill(Number(sent[2]), sent[3] ? Number(sent[3]) : null);
    answer({ serial: sent[1], health: Number(sent[2]), cycles: sent[3] ? Number(sent[3]) : null });
  }
  byId("laptop").addEventListener("submit", function (event) { event.preventDefault(); compare(); });
  each("[data-try]", function (button) {
    button.addEventListener("click", function () {
      var numbers = button.dataset.try.split(",");
      byId("device").value = "chromebook"; showDevice();
      byId("serial").value = numbers[0]; byId("health").value = numbers[1]; byId("cycles").value = numbers[2];
      compare();
    });
  });
})();
