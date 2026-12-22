# Second Life Passport

**Check a used laptop before you buy it.** Open the battery report the laptop already makes and see how worn it is. If a repair shop signed a passport for the laptop, check that it's real and belongs to the laptop in front of you.

**Try it:** https://mattjunior039.github.io/second-life-passport/ (press "Check a laptop", then "Open a sample report")

Student prototype, started for the KnoPro × Lenovo *Second Life, Smarter Tech* Challenge. Not affiliated with or endorsed by Lenovo. See [what changed in December](PATCH_NOTES.md).

## Check any laptop

[Check a laptop](https://mattjunior039.github.io/second-life-passport/health-check/) reads a Windows battery report (`powercfg /batteryreport`), a Chromebook Diagnostics log, or the Power page of a Mac's System Information. The file is read in the browser and never uploaded.

The forecast is a range, not a date. In 28 published reports with enough history, most batteries lost 0 to 13 points in a year ([the numbers](design/battery-study.md)). Each laptop's own trend, or its charge count, didn't predict that any better, so we don't pretend it does.

## Passports

1. **The shop signs.** The first time a shop opens the [Repair Station](https://mattjunior039.github.io/second-life-passport/create/), its browser makes a signing key (ECDSA P-256). The page can use the key to sign, but the browser won't let it copy the key out.
2. **The passport is the link.** The whole signed passport sits after the `#` in the address, so there is no server, account or database. Browsers don't send that part to the website.
3. **The buyer checks.** The page checks the signature and looks for the shop on our list. Then the buyer compares it with the laptop: scan the label with a phone, open "Check a laptop" on the laptop, and scan the code it shows. The phone remembers the last passport for a day to do this.

| Result | Meaning |
|---|---|
| ✅ Signed by … | A shop on our list signed this, and nothing changed since |
| ⚠️ We don't know this shop | The signature is good, but the shop isn't listed. The buyer can ask the shop for its code and compare |
| ⛔ Changed, not signed, or wrong signature | Don't rely on it. The page hides the claims |

## What it can't do

- It checks the battery, not the rest of the laptop. A seller can edit a report file, so make the report yourself.
- It can't show that a shop told the truth. The buyer's check can catch a wrong battery reading, but not a false claim about repairs or erased data.
- Someone could copy this whole site to another address and show green there. The label prints the real address so buyers can compare.
- A shop that clears its browser data loses its key and needs a new one. There is no way to cancel a single passport. Removing a shop from the list turns all its passports yellow.
- The battery limits are an estimate: 5 points, plus 0.07 points per extra charge, up to 10 in all. Both come from published battery reports. More than 100 extra charges always gives a warning.

## List a shop

A shop presses "Ask to be listed" in the Repair Station, which opens a GitHub issue. Before adding it, confirm the shop code with the shop some other way, such as the contact on its own website. Then add its name and public key to `docs/data/shops.json`.

## Files

| Path | What |
|---|---|
| `docs/` | The website: passport `p/`, Repair Station `create/`, Check a laptop `health-check/` |
| `docs/assets/passport.js` | Signs, opens and judges passports |
| `docs/assets/check.js` | Compares a passport with a laptop |
| `docs/assets/report.js` | Reads battery reports and their history |
| `docs/data/` | Listed shops and the sample passports, made by `node tools/build-sample.js` |
| `tests/` | Run with `node --test tests/*.test.js`. Nothing to install |
| `design/` | The design and build plan for the December work |
| `sticker/`, `slides/`, `video/` | The November contest pitch. It describes the older version, and so do the tools that make its clips (`tools/make-demo-clips.js`, `tools/make-slides.js`). To run those, use commit `3ab4950` |

The site uses the [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) library. Its font is [National Park](https://github.com/benhoepner/National-Park), used under the SIL Open Font License ([licence](docs/assets/fonts/NationalPark-OFL.txt)).
