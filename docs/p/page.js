window.addEventListener("hashchange", () => location.reload());
(async () => {
  const { esc } = SLP;
  const app = document.getElementById("app");
  const params = new URLSearchParams(location.search);
  const hash = new URLSearchParams(location.hash.slice(1));
  const reg = await SLP.registry();

  let record, fromLink = false;
  try {
    if (hash.get("d")) { record = await SLP.decode(hash.get("d")); fromLink = true; }
    else if (params.get("id") && reg[params.get("id")]) record = reg[params.get("id")].record;
  } catch (e) { record = null; }

  if (!record) {
    app.innerHTML = `<div class="alert bad"><b>No passport found.</b><br>This tag isn't linked to a Second Life Passport record.</div>`;
    return;
  }

  const fp = await SLP.fingerprint(record);
  const official = reg[record.id];
  let trust;
  if (official && official.fingerprint === fp) {
    trust = `<span class="badge ok">✅ Verified record · matches registry</span>`;
  } else if (official) {
    trust = `<span class="badge bad">⛔ Altered record</span>
      <div class="alert bad"><b>Warning: this record has been changed.</b><br>
      It doesn't match the official record for ${esc(record.id)}. Someone may have edited the numbers. Don't trust this listing.</div>`;
  } else {
    trust = `<span class="badge warn">🕒 New record · not yet registered</span>`;
  }

  app.innerHTML = VIEW.passport(record, trust);
})();
