# Patch notes: December 2026

**In November, anyone could fake a passport, and the site was no use without one.** Now a changed or unsigned passport is refused, a shop we don't know is flagged, and you can check any laptop that can show its battery health, with or without a passport.

The same made-up link, opened in both versions:

| November | Now |
|---|---|
| ![The November page shows 100% health, "measured, not typed" and "Erased & verified"](design/forged-before.png) | ![The new page says nobody signed this and shows none of its claims](design/forged-after.png) |

November did show a small "not yet registered" badge. It still told the buyer the battery was "measured, not typed" and the data "Erased & verified".

The starting point is commit `3ab4950`. Everything below was added after it. You can try it on the [live site](https://mattjunior039.github.io/second-life-passport/).

## Added

- **Check a laptop.** Open the battery report your laptop already makes. You see how worn the battery is and what to ask the seller. Windows reports also show the battery's history as a chart. Nothing is uploaded, and there's a sample if you don't have a report.
- **Signed passports.** Each shop signs with its own key, made in its browser. Change anything a passport says and the page refuses it.
- **A check that the passport belongs to this laptop.** Scan the label with your phone, then scan the code on the laptop's screen. The phone compares the two. You type the last 4 of the serial number, and the page never says "Matches" without it.
- **Any repair shop can sign.** Before, only the owner of this repo could register a laptop. Buyers see a shop we don't know in yellow, with a code to check with the shop. Shops can fill in the battery numbers from a report too.
- **A label you can print** for each passport, 2.5 × 3.5 inches.
- **"Which of these would you buy?"** on the home page: three passports to judge for yourself.
- **Tests** for signing, reading reports, comparing and page safety. Run `node --test tests/*.test.js`.

## Changed

- **A new look on every page.** It's based on the underside of a laptop on a repair bench. Green, yellow and red now only ever mean a result, and each has its own shape, so colour is never the only sign. In November, red was also the colour of our logo and buttons.
- **The battery forecast now comes from real batteries.** "About 4 school years" was our own guess. We read 142 battery reports that people had published on GitHub and used the 28 with enough history to look back a year. Most of those batteries lost 0 to 13 points, so the page now shows a range. About 3 in 4 stayed inside it. [See the numbers](design/battery-study.md).
- **The page says only what it knows.** "Erased & verified" is now "The shop says it was erased". "Measured, not typed" is now "Typed in by the shop", or "The shop says this came from the laptop's own report".
- **Fakes show no claims.** If a passport was changed or never signed, the page hides its battery and repair details.
- **Links made in November stop working as passports.** They were never signed, so they now show as "Not signed".

## Fixed

- **A made-up passport could run its own code on the page.** Names, notes and links are now treated as plain text, and the site blocks any code that isn't its own.
- **Laptops that don't report charge cycles were recorded as 0,** which made a worn battery look new. They now say "Not reported".
- **"Ask the repair desk" was a demo pop-up.** It now opens the shop's real email or web page, and is hidden if the shop gave none.

## Removed

- **The Mac and Windows scripts.** They asked people to run code from the internet. The laptop's own report has the same numbers.

## Known limits

- A listed shop can still sign something false. The buyer's check can catch a wrong battery reading, but not a false claim about repairs or erased data.
- A seller can edit a report file. Make the report yourself, on the laptop you want to buy.
- We tested the Windows reader on reports in English only. In other languages you may have to type the numbers.
- The forecast comes from 28 laptops whose owners chose to publish a report. It's a rough guide.
- Someone could copy this site to another address. Check that the address matches the one on the label.
