// Written without newer syntax, so an old browser reaches the message below instead of stopping at "Loading".
window.addEventListener("hashchange", function () { location.reload(); });

(async function () {
  var app = document.getElementById("app");
  function say(title, text) { app.innerHTML = '<div class="alert warn" style="margin-top:28px"><b>' + title + "</b><br>" + text + "</div>"; }

  if (typeof PASS === "undefined" || typeof VIEW === "undefined" || !window.crypto || !crypto.subtle || typeof DecompressionStream === "undefined") {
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
  app.innerHTML = verdict.level === "red" ? '<section class="hero">' + result + "</section>" : VIEW.passport(opened.record, result);
})();
