# Test record — QuoteForge v1.0

Build date: 1 January 2027.

Node.js v24.24.0: 36/36 passing automated tests (27 pure calculation/validation checks + 9 DOM entry-point contract checks). No runtime libraries or external network requests are programmed into the application. The real Chromium smoke script is provided, but the build environment lacks the expected Chromium executable. Physical Android browsers and printer/PDF pagination were not independently tested.

## Browser acceptance checklist

- Open index.html with local resources available, confirm fictional total IDR 617,500.
- On mobile-width viewport verify no horizontal scrolling, labels remain legible, controls focusable.
- Change discount to 10 and tax to 11; confirm total IDR 649,350.
- Enter tax 101; confirm visible validation and disabled print/export.
- Export valid quotation as JSON, re-import; verify metadata and amounts are restored.
- Import malformed JSON; document should remain unchanged.
- Add, modify and remove line items; test final item cannot be removed.
- Choose print and inspect A4 PDF: only quotation, no editor buttons or sidebar. Review multi-page table heading and page breaks for a long quotation.
- Export JSON before closing: no automatic storage by the app.
