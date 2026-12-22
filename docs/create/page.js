const CHECKS = ["Display", "Keyboard", "Touchpad", "Ports", "Wi-Fi & Bluetooth", "Camera & mic", "Storage", "Charging"];
const form = document.getElementById("f");
const q = new URLSearchParams(location.search);

document.getElementById("checks").innerHTML = CHECKS.map(c =>
  `<label style="margin:4px 0;color:var(--ink);font-weight:500"><input type="checkbox" name="check" value="${c}" checked style="width:auto"> ${c}</label>`).join("");
form.pid.value = "SLP-" + String(Math.floor(1000 + Math.random() * 9000));

// Health-check scripts open this page with measured values in the URL.
for (const k of ["model", "source", "health", "cycles", "design", "full", "unit"]) {
  if (q.get(k)) form[k].value = q.get(k);
}
if (q.get("design") && q.get("full")) form.health.value = SLP.healthFrom({ design: +q.get("design"), full: +q.get("full") });

function today() { return new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }); }

function battery() {
  const b = { health: +form.health.value, cycles: +form.cycles.value, source: form.source.value, measured_on: today() };
  if (form.design.value && form.full.value) Object.assign(b, { design: +form.design.value, full: +form.full.value, unit: form.unit.value });
  return b;
}

function update() {
  const f = SLP.forecast(battery());
  document.getElementById("h").innerHTML = `${f.health}%<small> health · ${form.cycles.value} cycles</small>`;
  const fc = document.getElementById("fc");
  fc.className = "forecast " + f.status;
  fc.innerHTML = SLP.esc(f.text) + (f.detail ? `<small>${SLP.esc(f.detail)}</small>` : "");
}
form.addEventListener("input", update);
update();

document.getElementById("issue").addEventListener("click", async () => {
  const genuine = form.genuine.checked;
  const record = {
    id: form.pid.value.trim(),
    model: form.model.value.trim(),
    refurbished_on: today(),
    battery: battery(),
    wipe: { method: form.wipe.value, date: today() },
    repairs: form.repairs.value.split("\n").map(s => s.trim()).filter(Boolean).map(line => {
      const [part, ...rest] = line.split(/\s+[—-]\s+/);
      return { part, detail: rest.join(" — "), date: today(), genuine };
    }),
    checks: [...form.querySelectorAll("[name=check]:checked")].map(c => ({ name: c.value, result: "Passed" })),
    fixer: { name: form.fixer.value, role: "Student fixer · " + form.desk.value, note: form.note.value },
    history: [{ date: today(), event: "Health check, data wipe and repairs" }, { date: today(), event: "Passport issued · ready for its second life" }],
    help: { desk: form.desk.value, battery_guide: "https://www.ifixit.com/Search?query=" + encodeURIComponent(form.model.value), battery_note: "Free step-by-step guides for this model" },
  };
  const url = `${SLP.siteRoot()}p/#d=${await SLP.encode(record)}`;
  const fp = await SLP.fingerprint(record);
  document.getElementById("out").innerHTML = `
    <div class="qrbox">${SLP.qrSvg(url, 6)}</div>
    <p style="text-align:center;font-weight:650;margin:10px 0 4px">Scan to open passport ${SLP.esc(record.id)}</p>
    <p class="fp" style="text-align:center">Fingerprint ${fp.slice(0, 16)}…</p>
    <p class="linkout"><a href="${url}" target="_blank">Open passport ↗</a></p>`;
});
