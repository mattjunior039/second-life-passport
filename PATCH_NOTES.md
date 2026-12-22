# Patch notes: December 2026

**Before this week, anyone could make a passport that looked real.** Typing 100% battery health for a laptop that didn't exist gave a page saying "measured, not typed" and "Erased & verified". Now that same link says "Nobody signed this. Anyone could have made it."

The starting point is commit `3ab4950`. Everything below was added after it. You can try each line on the [live site](https://mattjunior039.github.io/second-life-passport/).

## Added

- **Signed passports.** Each shop signs with its own key, made in its browser. Change any part of a signed link and the page refuses it.
- **A check for the buyer.** Enter the end of the serial number, battery health and charge cycles. The page says whether they match the passport. It never says "Matches" without the serial number, so a label moved to another laptop is caught. It also warns you if the laptop was charged far more often than the passport says.
- **Any repair shop can take part.** Before, only the person who owned this repo could register a laptop. Shops we don't know show as yellow, with a code the buyer can check with the shop.
- **A label you can print** for each passport, 2.5 × 3.5 inches.
- **"See it catch a fake"** on the home page: one real passport and three fakes.
- **Tests** for signing, checking and page safety. Run `node --test tests/*.test.js`.

## Changed

- **The page says only what it knows.** "Erased & verified" is now "The shop says it was erased". "Measured, not typed" is now "Typed in by the shop", or "The shop says this came from the Health Check tool".
- **Fakes show no claims.** If a passport was changed or never signed, the page hides its battery and repair details.
- **Health Check** now explains how to find the numbers on a Chromebook, Windows laptop or Mac without installing anything.
- **Links made in November stop working as passports.** They were never signed, so they now show as "Not signed".

## Fixed

- **A made-up passport could run its own code on the page.** Names, notes and links are now treated as plain text, and the site blocks any code that isn't its own.
- **Laptops that don't report charge cycles were recorded as 0,** which made a worn battery look new. They now say "Not reported" and get no forecast.
- **"Ask the repair desk" was a demo pop-up.** It now opens the shop's real email or web page, and is hidden if the shop gave none.

## Known limits

- A listed shop can still sign something false. The buyer's check can catch a wrong battery reading, but not a false claim about repairs or erased data.
- Someone could copy this site to another address. Check that the address matches the one on the label.
- The Windows script hasn't been run on a real Windows laptop yet.
- The battery limits are our own estimate, based on one Mac battery that read 87.6% and 90.0% on the same day.
