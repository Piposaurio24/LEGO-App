# Barcode → set number (Emergency card "Barcode lookup source?")

Researched 2026-12-05.

## The problem
A LEGO box barcode is a retail EAN/UPC code. It does **not** contain the set number, so a scan is useless without a table that maps barcode → set number. **Rebrickable has no barcode field**, so our parts source can't do it.

## Options

| Option | For | Against |
|---|---|---|
| **A. Brickset barcode table (recommended)** | Brickset set records include `barcode.EAN` and `barcode.UPC` (pulled from retailer feeds since July 2023). `getSets` returns up to 500 sets per call, so a full table takes a few dozen calls. Free key, no user login needed | **No search-by-barcode parameter**, so we must download the barcodes into our own Supabase table and look up there. Daily call limit exists, but the number isn't published. Older sets may lack barcodes. App-use terms are not stated: check when requesting the key |
| B. Generic UPC lookup (Barcode Lookup, EAN-Search, Go-UPC) | Searches by barcode directly | Paid for real volume. LEGO coverage unknown. Returns a product title we'd still have to parse for the set number |
| C. No barcode: read the set number with the camera (text recognition) | The set number is printed large on every box front. Works for sets with no barcode data | More work. Box designs vary |
| D. Manual set # entry | Always works. Already a Phase 2 card | Typing |

## Recommendation
1. **Build A:** a script pulls all sets with barcodes from Brickset into a Supabase table `set_barcodes (ean, upc, set_num)`. Re-run weekly with `updatedSince` so new sets appear. The app looks up the scanned code in Supabase: one fast query, and no Brickset key inside the app.
2. **Keep D as the fallback** when a barcode isn't in the table ("Not found: type the set number").
3. Consider **C later** (Phase 7 polish) if barcode coverage turns out poor.

## Needed from the user
- A free **Brickset API key**: create a Brickset account, then request a key at https://brickset.com/tools/webservices/requestkey. Read the key's terms for app use.
- Then: check barcode coverage for our 3 test sets, and the real daily limit (`getKeyUsageStats`).

Sources: Brickset API v3 docs https://brickset.com/article/52664/api-version-3-documentation · Brickset change log https://brickset.com/article/63174/change-log · Rebrickable API https://rebrickable.com/api/v3/docs/

## Built (2026-12-24)
- Table `set_barcodes`: 18,181 barcodes for 11,817 sets from 2000 on. All three test sets are in it. The app can ask about one barcode (`sets_for_barcode`) but can't list the table.
- Coverage: 60–70% of all Brickset entries from 2008 to 2024, more for the newest, 23% for 2000. Of the 2010–2027 sets with a barcode, 94% exist in Rebrickable and 79% have a parts list there; the rest are mostly gear and books.
- 85 of 15,042 barcodes (2010–2027) belong to more than one set, mostly surprise minifigure series. The scan screen must let the user choose.
- Limits: 100 calls a day. Queries return nothing after page 5, with no error and no mention in the docs, so `scripts/sync-barcodes.mts` asks year by year.
- Terms: [Brickset's page](https://brickset.com/article/52666/brickset-web-services) names phone apps as a use, forbids "copycat" websites, and calls 100 calls a day "perfect for testing and educational use". It says nothing about keeping a copy or about public apps. **Get their written OK before launch** (step 43).
