// Written without newer syntax, so an old browser reaches the message below instead of stopping at "Loading".
window.addEventListener("hashchange", function () { location.reload(); });

(async function () {
  var app = document.getElementById("app");
  function say(title, text) { app.innerHTML = '<div class="alert warn" style="margin-top:28px"><b>' + title + "</b><br>" + text + "</div>"; }

  // SLP first: if app.js didn't load, even asking about the others fails.
  if (typeof SLP === "undefined" || typeof PASS === "undefined" || typeof CHECK === "undefined" || typeof VIEW === "undefined") {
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

  var hash = new URLSearchParams(location.hash.slice(1));
  var id = new URLSearchParams(location.search).get("id");
  var opened;
  if (hash.get("s")) {
    opened = await PASS.open(hash.get("s").replace(/[^\w-]+$/, "")); // chat apps can add a full stop
  } else if (hash.get("d")) {
    opened = { state: "unsigned" }; // passports made before December 2026
  } else {
    try { opened = await PASS.open((await load("passports.json"))[id]); }
    catch (e) { say("We couldn't load this passport.", "Check your connection and reload the page."); return; }
  }

  var shops = null;
  try { shops = await load("shops.json"); } catch (e) { /* the result says the list didn't load */ }

  var verdict = PASS.verdict(opened, shops);
  var result = VIEW.result(verdict, opened);
  app.innerHTML = verdict.level === "red" ? '<section class="hero">' + result + "</section>" : VIEW.passport(opened.record, result, id === "SLP-0042" && !hash.get("s"));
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
  byId("device").addEventListener("change", showDevice);

  function compare() {
    var windows = byId("device").value === "windows", full = SLP.whole(byId("full").value), design = SLP.whole(byId("design").value);
    if (windows && full && design && SLP.swapped(full, design)) { byId("findings").innerHTML = VIEW.swapped(); return; }
    var laptop = {
      serial: byId("serial").value,
      health: !windows ? SLP.num(byId("health").value) : full && design ? SLP.healthFrom({ full: full, design: design }) : null,
      cycles: SLP.whole(byId("cycles").value)
    };
    byId("findings").innerHTML = VIEW.findings(CHECK.compare(opened.record, laptop), opened.record, laptop);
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
