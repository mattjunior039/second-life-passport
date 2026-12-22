# Signed passports and a buyer check

Design for the Checkpoint "Unfinished Business" week. Submissions close Sunday 27 December 2026, 4:00 AM Pacific.
Starting commit: `3ab4950`.

## Why

Second Life Passport is a web page about a refurbished laptop: its battery, repairs and data wipe. A buyer opens it from a
QR code on the laptop. Its promise is "Don't trust it. Tap it."

Today that promise is false. All of this was tested on 21 December 2026:

- Anyone can make a passport for a laptop that doesn't exist. The page still says "measured, not typed" and "Erased & verified".
- Changing the sample's battery to 99% shows a red warning. Changing its ID as well removes the warning.
- A shop's passport can only be registered by editing a file in this repository.
- A made-up passport can run its own code when a buyer presses "Ask the student repair desk".
- New passports make a QR code 113 to 133 squares wide. The sticker prints it 20 mm wide, which is too fine to rely on.

## Who it is for

- **Buyer:** someone about to buy or receive a refurbished laptop, holding a phone. They have no account and no training.
- **Shop:** a student repair desk that fixes laptops and wants buyers to believe it.
- **Contest judge:** has two minutes, no laptop to repair, and needs to see a forgery get caught.

## Goals

1. Any change to a signed passport breaks its signature. Someone can sign a changed copy with their own key, but it can never show as a
   listed shop.
2. A buyer can tell which shop signed it, and whether this site knows that shop.
3. A buyer can compare the passport with the laptop in front of them, using screens already built into the laptop.
4. The page never says more than it can know.
5. Any shop can make, sign and print a passport without editing this repository.

## Added later: check any laptop

A tough review of the finished build found that a buyer without a passport got nothing from the site. So "Health Check" became "Check a laptop".
It reads the laptop's own battery report, shows its history and gives one plain answer. It replaces the Mac and Windows scripts.

- Tested on 142 different reports published on GitHub, read in memory and not saved. 64 gave no cycle count.
- Forecast: 28 of them had over a year of history. We compared the last reading with a year earlier. The middle 80% lost 0 to 13 points. Checking each
  laptop against the other 27, 3 in 4 fell in that range. A straight line through each laptop's own history gave a wider range, so the page doesn't use one.
- The laptop shows its numbers as a QR code (`p/#c=serial_health_cycles`). The phone that opened the passport compares them.

Where this section and the ones below differ, this one is right.

## Not doing

Accounts, a server or database, editing a passport after signing, NFC tag writing, photos, translations, or scanning QR codes
inside the page (the phone's camera does that).

## What would make this a failure

- A forged passport shows green on this site, or a real passport stuck on another laptop shows "Matches".
- An honest buyer gets a red warning because two tools round a battery number differently.
- The page claims that a wipe or a battery reading is proven.

## Approaches considered

1. **Signed passports plus a buyer check (picked).** No server, and a judge can try all of it alone. A dishonest shop can still sign
   false numbers, so the buyer check matters. The site owner decides which shops are listed.
2. **Online registry with shop logins.** Short QR codes and editable records, but it adds accounts, hosting and abuse handling, and every
   sticker stops working if the server does.
3. **Buyer check only.** Smallest, but passports could still be forged.

## How it works

### 1. Signing

- The first time a shop opens the Repair Station, it enters a shop name and, if it wants, a contact (an email address or an https link).
  The page suggests a shared desk address, not a personal one.
- The browser makes an ECDSA P-256 key pair with the built-in Web Crypto API. The private key cannot be exported and is kept in IndexedDB.
  The page asks the browser for persistent storage.
- If the key is lost (cleared browser data, new computer), the shop makes a new one. Passports signed with the old key still work.
- A signed link is `p/#s=` plus base64url of: public key (65 bytes), signature (64 bytes), compressed JSON. The signature covers the text
  `SLP2` followed by the compressed bytes exactly as sent.
- The JSON is compact: short field names, checks packed into one number, and no history or help links. The page adds its own fixed text. A
  version number comes first, because printed passports can't be changed later.
- Every key has a **shop code**: 12 letters and digits made from the key's SHA-256 fingerprint, shown like `K7QF-2M9X-R4TD`. The Repair Station
  shows it to the shop, and the passport shows it to the buyer.

### 2. What the buyer sees first

| Situation | Result |
|---|---|
| Signature is good, shop is listed | Green: "Signed by Lincoln High Repair Desk". The name comes from our list, not from the passport. |
| Signature is good, shop is not listed | Amber: "We don't know this shop. It calls itself '…'. Find the shop's phone number or website yourself and ask for its code. It should be K7QF-2M9X-R4TD. Don't use a contact from this page or the label." The claims are shown under "Not confirmed". |
| Signature is good, but the name matches a listed shop and the key does not | Red: "This uses the name of a shop we know, but that shop didn't sign it." The claims are not shown. Capitals, spaces and punctuation are ignored when names are compared. |
| Signature is good, the shop list did not load | Amber: "Signed, but we couldn't check the shop list." |
| Signature is bad | Red: "This passport was changed or cut off after it was signed. Scan the label again." The claims are not shown. (A chat app can cut a long link, so we don't accuse anyone.) |
| Old `#d=` link with no signature | Red: "Nobody signed this. Anyone could have made it." The claims are not shown. |
| Link is damaged or too large | "This passport can't be read." |

### 3. Buyer check

A card on the passport page called "Check this laptop yourself". The buyer picks Chromebook, Windows or Mac, and gets short steps for
finding three things: the last 4 characters of the serial number, battery health and charge cycles. On Windows they enter design capacity
and full charge capacity instead of health. Nothing they type leaves the page.

| What they enter | Result |
|---|---|
| Serial ending differs | Red: "This passport belongs to a different laptop." |
| Health is lower than allowed, and both cycle counts are known | Red: "The battery is worse than the passport says." |
| Health is more than 5 points lower, and a cycle count is missing | Amber: "The battery is lower than the passport says. We can't tell if that is normal wear." |
| More than 100 charge cycles were added | Amber: "This laptop has been charged … more times than the passport says. Ask the seller why." |
| Cycles are lower than on the passport | Amber: "This may not be the same battery." |
| Serial matches, health was entered, and nothing above applies | Green: "Matches", listing what was checked |
| Serial or health was left blank, and nothing above applies | Grey: "Not enough to tell yet", naming what is missing. Never green. |

If several apply, show each one, worst first. Allowed drop in health = 5 points, plus 0.07 points for each charge cycle added since the
passport, up to 5 more. Without that limit, a laptop with a very worn battery and very many cycles would have matched. The first 5 points are there because tools disagree: on one Mac at the same moment, Apple's System Information said 90% and our script
said 87.6%. In 136 published reports, 9 in 10 moved less than 5 points over two months. The 0.07 is typical of 40 published reports with 50 or more cycles. Both are estimates, and the page shows both numbers side by side.

### 4. Honest wording

- "Measured, not typed" goes away. A battery number says either "The shop says this came from the Health Check tool" or "Typed in by the shop".
- "Erased & verified" becomes "The shop says it was erased", with the method and date.
- "Genuine Lenovo part" becomes "Genuine part, according to the shop", chosen for each repair instead of once for all of them.
- The home page stops promising "proof" of the wipe.
- The battery forecast stays, still labelled as an estimate.

### 5. Repair Station

- Required: model, last 4 of the serial, battery health (or both capacities), and cycles or "This laptop doesn't report cycles". Checks start
  unticked, and nothing is filled in with sample data.
- Without a cycle count, the passport says "Cycles: not reported" and shows no forecast. Today the Windows script sends 0 when Windows
  gives no count, which would make a worn battery look new. It will send nothing instead.
- Limits keep the QR code readable: up to 4 repairs of 60 characters and a note of 140 characters, with the QR code's lowest error correction
  setting. If the code would still be more than 101 squares wide, ask the shop to shorten its text.
- After signing: open it, copy the link, or print a label. The label is 2.5 × 3.5 inches with a 50 mm QR code, the passport ID, the model, the shop and
  the line "The address must start with mattjunior039.github.io/second-life-passport".
- "Ask to be listed" opens a pre-filled GitHub issue with the shop's name and public key. The site owner confirms who the shop is before adding it.
- The Mac and Windows Health Check scripts also read the serial and pass on only its last 4 characters. They put values after `#` in the
  address, so they are not sent to the web server.

### 6. Listed shops and the sample

- `docs/data/shops.json` lists each known shop: name and one or more public keys. Removing a shop turns its passports amber. Removing only
  one stolen key turns that key's passports red, because the name still matches a listed shop.
- It starts with one entry, clearly named as a sample. A small tool makes the sample's key, signs the sample passport, saves the public parts
  and throws the private key away.
- `p/?id=SLP-0042` keeps working, because printed stickers point to it. It now loads the signed sample.
- The sample's fixer is a made-up person called Sam. A real person's name comes out of every page on the site: Matthew built this alone, and the
  contest rules don't allow real people's personal information.

### 7. Trying it in two minutes

The home page gets a "See it catch a fake" section with four links: the real sample, the same passport with its battery changed, an
old unsigned forgery, and a fake signed by someone using the sample shop's name. On the sample, two buttons fill in the buyer check: "The right laptop" and "A swapped laptop".

### 8. Security

- Everything from a passport is shown as plain text. Contact links are built only from a valid email address or an `https:` address.
- No code inside HTML attributes and no inline scripts. A Content Security Policy allows only this site's own scripts.
- Links over 4,000 characters, or that unpack to over 20 KB, are refused.
- Known limit: someone can copy this whole site to another address, list their own key and show green there. No check on this site can stop
  that. The label prints the real address, and the buyer check tells people to look at it.
- Known limit: every site under `mattjunior039.github.io` shares browser storage. A hole in another one could use a shop's key to sign, though
  not copy it. A separate domain would fix this and is a later step.

## Checks

- Automatic (`node --test`, no new packages): signing round trip; every changed byte is caught; an unlisted shop using a listed shop's name
  turns red; no green without the serial; missing cycle counts; each buyer check rule at its limit; bad links; code hidden in every text field stays text.
- In a browser, at phone and desktop size: make, sign, open, edit and check a passport.
- By hand: scan a printed label with a phone. Do the whole buyer check on a
  borrowed Chromebook. Windows steps can't be tried on a real laptop, so the page and patch notes say so.

## Order of work

1. Record the old site accepting a forgery, for the video. Do this before anything is published.
2. Close the code-running hole.
3. Signing, results and the shop list.
4. Buyer check.
5. Repair Station changes and label.
6. Home page section, wording, README and patch notes.

If time runs short, cut the printed label first, then the Health Check script changes. Stop adding features on Friday 25 December.

## Left to the builder

File layout, function names, visual details within the existing style, exact step wording (checked against Google, Microsoft and Apple help
pages), and what to do with the old video and slide tools. They were for an earlier contest and only need to keep running if that is free.
