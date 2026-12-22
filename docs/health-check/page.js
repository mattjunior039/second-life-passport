(() => {
  const $ = id => document.getElementById(id);
  if (typeof SLP === "undefined" || typeof REPORT === "undefined" || typeof CHART === "undefined" || typeof VIEW === "undefined" || typeof qrcode === "undefined") {
    $("problem").textContent = "Part of this page didn't load. Check your connection and reload the page.";
    return;
  }
  const { esc, num, whole, lastFour } = SLP;
  let laptop = null; // what the report said

  // --- Which laptop ---
  $("device").innerHTML = VIEW.DEVICES;
  $("steps").innerHTML = VIEW.steps(true);
  function showDevice() {
    document.querySelectorAll("[data-for]").forEach(part => { part.hidden = !part.dataset.for.split(" ").includes($("device").value); });
  }
  const here = navigator.userAgent;
  $("device").value = /CrOS/.test(here) ? "chromebook" : /Macintosh/.test(here) ? "mac" : "windows";
  $("device").addEventListener("change", showDevice);
  showDevice();

  // --- The result ---
  function drawChart() {
    const box = document.querySelector("#chart");
    if (!box) return;
    const { svg, points } = CHART.battery(laptop.history, Math.max(260, Math.floor(box.clientWidth)));
    box.innerHTML = svg + `<div class="tip" hidden></div>`;
    const here = box.querySelector(".here"), tip = box.querySelector(".tip");
    box.onpointerleave = () => { here.setAttribute("visibility", "hidden"); tip.hidden = true; };
    box.onpointermove = event => {
      const at = event.clientX - box.getBoundingClientRect().left;
      const p = points.reduce((near, q) => (Math.abs(q.x - at) < Math.abs(near.x - at) ? q : near));
      here.setAttribute("visibility", "visible");
      here.firstElementChild.setAttribute("x1", p.x); here.firstElementChild.setAttribute("x2", p.x);
      here.lastElementChild.setAttribute("cx", p.x); here.lastElementChild.setAttribute("cy", p.y);
      tip.innerHTML = `<b>${p.health}%</b> ${esc(p.date)}`; tip.hidden = false;
      tip.style.left = Math.min(box.clientWidth - tip.offsetWidth, Math.max(0, p.x - tip.offsetWidth / 2)) + "px";
    };
  }
  window.addEventListener("resize", drawChart);

  function story(change) {
    if (!change) return "";
    const since = `since ${CHART.month(change.from)}`;
    return `<p>${change.replaced ? `<b>The battery looks newer than the laptop.</b> Its capacity jumped in ${CHART.month(change.replaced)}, so it was probably replaced. ` : ""}${
      change.lost === null ? "" : change.lost >= 1 ? `It has lost <b>${change.lost} points</b> ${since}.` : `It has held steady ${since}.`}</p>`;
  }

  function show(found, sample) {
    laptop = found;
    const { status } = SLP.outlook(found.health, found.cycles, found.service), long = found.history.length > 1;
    const [look, words, ask] = {
      good: ["ok", "Healthy battery", "Ask why they're selling it, and check the screen, keys and ports yourself."],
      fair: ["warn", "Some wear", "Ask how long it really lasts on one charge."],
      bad: ["bad", "Worn battery", "Ask for a new battery, or for money off to pay for one."],
    }[status];
    const chart = `<div>
        <h3>Its history</h3><div id="chart"></div>${story(REPORT.change(found.history))}
        <details><summary>See the history as a table</summary><div class="scroll"><table class="compare"><tr><th scope="col">Week ending</th><th scope="col">Health</th></tr>${
          found.history.map(h => `<tr><td>${esc(h.date)}</td><td>${h.health}%</td></tr>`).join("")}</table></div></details>
      </div>`;
    const quiet = found.cycles === null ? "<p>This laptop doesn't say how often it was charged. That's common: 64 of the 142 reports we tested didn't either.</p>" : "";
    $("result").innerHTML = VIEW.verdictBand(look, words, ask, ...(sample ? ["<b>This is a made-up sample.</b>"] : [])) + `
      <div class="wrap passport"><article class="label-sheet"><div class="${long ? "plate" : ""}">
      <div>${VIEW.battery(found, "", quiet)}
        <p class="source">${found.typed ? "Typed in by you." : `From the laptop's own report${found.made ? `, made on ${esc(found.made)}` : ""}.`} It covers the battery only.</p>
      </div>
      ${long ? chart : ""}
      </div></article></div>`;
    $("wrong").textContent = $("serial").value = ""; // a serial number belongs to one laptop
    $("start").hidden = true; $("found").hidden = false;
    drawChart();
    $("station").href = "../create/#" + new URLSearchParams({ model: (found.model || "").slice(0, 40), source: REPORT.SOURCES[found.kind], health: found.health, cycles: found.cycles ?? "" });
    $("station").hidden = Boolean(sample || found.typed);
    drawCode();
    $("result").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  // The phone already holds the passport, so the code only carries what the laptop says.
  function drawCode() {
    const serial = lastFour($("serial").value), ready = laptop && serial.length === 4;
    $("code").hidden = !ready;
    if (ready) $("code").innerHTML = SLP.qr(`${SLP.siteRoot()}p/#c=${serial}_${laptop.health}_${laptop.cycles ?? ""}`).svg;
  }
  $("serial").addEventListener("input", drawCode);

  // --- Ways in ---
  // Never leave one laptop's result up beside another laptop's problem.
  function fail(message) {
    laptop = null;
    $("result").innerHTML = "";
    $("found").hidden = true; $("start").hidden = false;
    $("wrong").textContent = message;
  }
  $("again").addEventListener("click", () => { fail(""); $("paste").value = ""; window.scrollTo(0, 0); $("device").focus({ preventScroll: true }); });
  function open(text, sample) {
    const found = REPORT.read(text);
    if (found) return show(found, sample);
    fail("We couldn't read that as a battery report. Check the steps above, or type the numbers instead.");
  }
  async function openFile(file) {
    if (!file) return;
    try { open(await file.text()); } catch { fail("This browser couldn't open that file. Try again, or type the numbers instead."); }
  }
  $("report").addEventListener("change", () => { openFile($("report").files[0]); $("report").value = ""; });
  $("paste").addEventListener("input", () => { if ($("paste").value.trim()) open($("paste").value); });
  $("paste").addEventListener("focus", () => $("paste").select()); // so a second laptop's text replaces the first
  // Dropping anywhere works. Without this, the browser would leave the page to show the file.
  window.addEventListener("dragover", event => { event.preventDefault(); $("drop").classList.add("over"); });
  window.addEventListener("dragleave", () => $("drop").classList.remove("over"));
  window.addEventListener("drop", event => { event.preventDefault(); $("drop").classList.remove("over"); openFile(event.dataTransfer.files[0]); });
  $("sample").addEventListener("click", async () => {
    try { open(await (await fetch("sample-report.html")).text(), true); } catch { fail("The sample didn't load. Check your connection and try again."); }
  });
  $("typed").addEventListener("submit", event => {
    event.preventDefault();
    const health = num($("health").value), count = whole($("cycles").value), cycles = count === null ? null : Math.round(count);
    if (!(health > 0 && health <= 120)) return fail("Battery health should be a number between 1 and 120.");
    show({ kind: $("device").value, health, cycles: cycles === 0 && health < 95 ? null : cycles, made: null, model: "", history: [], typed: true });
  });

  $("problem").hidden = true;
  $("tool").hidden = false;
})();
