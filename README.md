# QuoteForge

**A local-first quotation builder for small businesses and freelancers.**

Create itemised, editable quotes directly in a browser, with exact decimal money logic, an A4 print view and portable JSON. No sign-up, database, CDN, payment service, or runtime dependency.

This is an independent portfolio project built with AI assistance; the fictional sample is not commissioned client work.

## Quick start

1. Download or clone this project. Keep `index.html`, `core.js`, `app.js`, and `style.css` together.
2. Open `index.html` in a modern browser supporting BigInt. The initial sample is fictional.
3. Choose **New quote** for a blank quote, or edit the sample. Enter seller, buyer, item descriptions, quantities, prices, discount and optional tax.
4. Verify the live preview. Export JSON to retain an editable copy.
5. Choose **Print / Save PDF** and use your browser's print dialog. Select A4 and turn off browser-generated headers and footers if they appear. Review pagination before sending.
6. Use **Import JSON** to reopen a previously exported quote.

A phone can open the local page with an appropriate browser, but some Android file viewers do not execute JavaScript. In that case, use a local static server or ordinary static hosting. For a local development preview:

```sh
python3 -m http.server 8080 --bind 127.0.0.1
# open http://127.0.0.1:8080/
```

The app does not make external requests. Serve only this folder, not a directory containing private documents.

## Features

- Live quotation preview, up to 100 items, seller and buyer details, ISO calendar dates, valid-until date and optional notes.
- Six currencies: IDR (whole units), USD, EUR, GBP, SGD and MYR (two minor-unit decimals). Currency selection is a label/precision change, not foreign-exchange conversion.
- Fractional quantity (up to 3 decimal places), 0–100% discount and independently configured 0–100% tax.
- Strict import schema and size limits. Imported strings render as text, never as HTML. Invalid input blocks print and export.
- JSON export/reimport, responsive mobile layout, form labels, keyboard-operable controls, print-specific A4 styling.
- Local-only processing. **No autosave.** Export JSON before closing or reloading; it may contain confidential data and should be protected by you. The browser's unsaved-change prompt is best-effort and may not appear on mobile.

## Exact calculations

All monetary calculations use BigInt values in integer minor units; decimal inputs are strings. Quantity is stored in thousandths, percentages in basis points, and rounding is half-up for nonnegative values. Every line total is rounded first. Subtotal is the sum of rounded lines. Discount is rounded against subtotal; optional user-entered tax is rounded against the discounted net. The grand total is net + tax. No currency conversion or jurisdiction-specific tax decision occurs.

For the synthetic demo:

| Description | Quantity | Unit price | Amount |
|---|---:|---:|---:|
| Desain katalog produk | 1 | IDR 350,000 | IDR 350,000 |
| Penyusunan label harga | 16 | IDR 12,500 | IDR 200,000 |
| Penyuntingan data produk | 2.5 | IDR 40,000 | IDR 100,000 |
| Subtotal | | | IDR 650,000 |
| Discount 5% | | | IDR 32,500 |
| Tax 0% | | | IDR 0 |
| **Total** | | | **IDR 617,500** |

The data schema uses version 1, at most 250,000 characters/bytes in import, quantities 0.001–1,000,000 and amounts capped at 10^15 minor units. Item description, party names, quote number, issue date and at least one valid line are required. Quote numbers are user-entered and not verified globally unique. A quotation is not a payment receipt.

## Structure

- `index.html`: accessible controls and preview containers
- `core.js`: pure calculation, validation, formatting, schema import
- `app.js`: event handling and safe DOM rendering
- `style.css`: responsive editor and A4 print stylesheet
- `examples/demo.json`: editable fictional example
- `tests/core.test.cjs`: calculation and validation tests
- `tests/entry.test.cjs`: real HTML/script entry-point contract tests in a controlled DOM model
- `tests/browser-smoke.cjs`: optional Playwright real-browser smoke test

## Test

Requires Node.js 18+ for the dependency-free test suite.

```sh
npm test
```

36 automated checks pass, including exact rounding, malformed inputs, version checks, currency boundaries, live preview event paths, editable import/export, reset and print behavior. The entry-point suite uses a dependency-free DOM model; it does not establish actual browser rendering.

Optional genuine-browser test:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run test:browser
```

This uses a local file URL with Chromium and writes print-test files only in a temporary directory. The optional tooling is for development, not runtime. Test setup may download Playwright and Chromium. In the build environment the browser executable was absent, so real-browser and physical Android screen/print output remain unverified there. See `docs/TESTING.md` for the results and manual checklist.

## License

MIT; see LICENSE. Synthetic fixtures are included for demonstrations only.
