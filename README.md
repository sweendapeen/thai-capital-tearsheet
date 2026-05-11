# Thai Capital Fund — Local Tearsheet Website

One-page replica of the fund tearsheet (PDF page 1 + page 2 stacked) that pulls
every number, table value and chart from a single editable JS data file.

## Run it locally

You can open the site **two ways**:

1. **Double-click `index.html`** — works as-is. The data file is JS, so the
   browser loads it without any CORS issues.
2. **PowerShell static server** — useful if you want a real `http://localhost`
   URL. From this folder:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1
```

That opens <http://localhost:8000/index.html> and serves the folder. Stop with `Ctrl+C`.

> The page loads Chart.js from a public CDN. If you'll be offline, save
> `https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js` into
> a new `vendor/` folder and change the `<script>` tag in `index.html` to
> `vendor/chart.umd.min.js`.

## Update next month's returns

Open `data/returns.js` in any text editor (Notepad works) and append a row at
the bottom of the array, right above the `// ↓ Add next month's row` comment:

```js
{ year: 2026, month: 5, tcm:  0.012, spx:  0.018 },
```

Numbers are **decimals**: `0.105 = 10.5%`, `-0.063 = -6.3%`.

Reload the page. Everything recomputes:

- Portfolio Statistics table (TCM + SPX)
- YTD column in the Net Performance grid
- Net Return Since Inception chart
- Monthly Net Returns chart
- 12 Months Net Return chart
- 12-Mo Rolling Correlation chart (and Lifetime Average)
- "Report date" badge in both headers

The Fund Strategy text, Service Providers, Terms & Conditions, and Disclaimer
are static — they're not touched by data changes.

## What's computed vs. static

| Element | Source |
| --- | --- |
| Portfolio Statistics table (TCM + SPX) | Computed from `data/returns.js` |
| Monthly Net Returns table (incl. YTD) | Computed |
| Net Return Since Inception chart | Computed |
| Monthly Net Returns chart | Computed |
| 12 Months Net Return chart | Computed |
| 12-Mo Rolling Correlation + Lifetime Avg | Computed |
| Report date in headers | Computed (last row of data) |
| Fund Strategy, Firm Profile, Characteristics | Static (in `index.html`) |
| Service Providers, Terms & Conditions | Static |
| Disclaimer | Static |

## Formulas (all in `app.js`)

- **Cumulative Net Return** = ∏(1 + rᵢ) − 1
- **Annualized Net Return** = (1 + cumulative)^(12 / n_months) − 1
- **12 Months Net Return** = ∏(1 + rᵢ) − 1 over the last 12 months
- **12 Months Volatility** = stdev(last 12 returns) × √12
- **Upside Deviation** = annualized stdev of returns where r > 0
- **Downside Deviation** = annualized stdev of returns where r < 0
- **Upside Capture Ratio** = annualized TCM return / annualized SPX return, restricted to months where SPX > 0
- **Downside Capture Ratio** = same, restricted to months where SPX < 0
- **12-Mo Rolling Correlation** = Pearson correlation of TCM and SPX monthly returns over a trailing 12-month window
- **Lifetime Average Correlation** = mean of the rolling-correlation series

TCM monthly numbers in `data/returns.js` are taken straight from your PDF and
reproduce the printed Portfolio Statistics to within rounding. SPX monthly
numbers are approximate historical S&P 500 total returns; if your firm uses a
specific SPX series, paste those numbers into the `spx` field for each row.

## Project layout

```
thai-capital-website/
├── index.html        Whole site — page 1 (tearsheet) + page 2 (terms/disclaimer/extra charts)
├── styles.css        Layout + brand colors
├── app.js            Data load, statistics, all charts
├── data/
│   └── returns.js    Single source of truth — edit this monthly
├── serve.ps1         Optional PowerShell static server
└── README.md
```

## Print to PDF

Use the browser's print dialog (Ctrl+P). The stylesheet has a `@media print`
block that forces a page break between the two `.page` sections so it prints
the same way the original PDF was laid out.
