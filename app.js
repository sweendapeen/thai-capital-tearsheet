/* Thai Capital Fund tearsheet — local site.
   Reads data/returns.js (sets window.RETURNS).
   Computes every statistic, table, and chart in this file.
   To add next month: append a row to data/returns.js. Reload.
*/

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const TCM_BLUE = '#1F3864';
const TCM_FILL = 'rgba(31,56,100,0.85)';
const SPX_RED  = '#C00000';
const AVG_GRAY = '#A6A6A6';

// -------- Data loader ----------------------------------------------------
function loadReturns() {
  if (!window.RETURNS || !Array.isArray(window.RETURNS)) {
    throw new Error('data/returns.js did not load — window.RETURNS missing.');
  }
  return window.RETURNS
    .map(r => ({
      year: parseInt(r.year, 10),
      month: parseInt(r.month, 10),
      tcm: parseFloat(r.tcm),
      spx: parseFloat(r.spx),
    }))
    .filter(r => Number.isFinite(r.year) && Number.isFinite(r.month)
              && Number.isFinite(r.tcm)  && Number.isFinite(r.spx))
    .sort((a,b) => a.year - b.year || a.month - b.month);
}

// -------- Stat formulas --------------------------------------------------
const product    = arr => arr.reduce((p, r) => p * (1 + r), 1);
const cumulative = arr => product(arr) - 1;

function annualized(arr) {
  if (!arr.length) return 0;
  return Math.pow(1 + cumulative(arr), 12 / arr.length) - 1;
}

const mean = arr => arr.reduce((s,v) => s+v, 0) / arr.length;

function stdev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const v = arr.reduce((s,x) => s + (x-m)*(x-m), 0) / (arr.length - 1);
  return Math.sqrt(v);
}

const annualizedVol     = arr => stdev(arr) * Math.sqrt(12);
const upsideDeviation   = arr => annualizedVol(arr.filter(r => r > 0));
const downsideDeviation = arr => annualizedVol(arr.filter(r => r < 0));

function captureRatio(tcm, spx, sign) {
  const t = [], s = [];
  for (let i = 0; i < spx.length; i++) {
    if (sign === '+' ? spx[i] > 0 : spx[i] < 0) {
      t.push(tcm[i]); s.push(spx[i]);
    }
  }
  if (!s.length) return 0;
  const aT = annualized(t), aS = annualized(s);
  return aS === 0 ? 0 : aT / aS;
}

const trailing = (arr, n) => arr.slice(-n);

function correlation(a, b) {
  const n = Math.min(a.length, b.length);
  if (n < 2) return 0;
  const ma = mean(a), mb = mean(b);
  let num = 0, da = 0, db = 0;
  for (let i = 0; i < n; i++) {
    const xa = a[i] - ma, xb = b[i] - mb;
    num += xa*xb; da += xa*xa; db += xb*xb;
  }
  if (da === 0 || db === 0) return 0;
  return num / Math.sqrt(da * db);
}

// -------- Formatting -----------------------------------------------------
const pct  = (v, d=2) => (v*100).toFixed(d) + '%';
const pct1 = v => (v*100).toFixed(1) + '%';

// -------- Stat bundle ----------------------------------------------------
function buildStats(rows) {
  const tcm = rows.map(r => r.tcm);
  const spx = rows.map(r => r.spx);
  return {
    asOf: rows[rows.length - 1],
    months: rows.length,
    rows, tcmArr: tcm, spxArr: spx,
    tcm: {
      cumulative: cumulative(tcm),
      annualized: annualized(tcm),
      twelveMo:   cumulative(trailing(tcm, 12)),
      twelveVol:  annualizedVol(trailing(tcm, 12)),
      upDev:      upsideDeviation(tcm),
      dnDev:      downsideDeviation(tcm),
      upCapture:  captureRatio(tcm, spx, '+'),
      dnCapture:  captureRatio(tcm, spx, '-'),
    },
    spx: {
      cumulative: cumulative(spx),
      annualized: annualized(spx),
      twelveMo:   cumulative(trailing(spx, 12)),
      twelveVol:  annualizedVol(trailing(spx, 12)),
      upDev:      upsideDeviation(spx),
      dnDev:      downsideDeviation(spx),
      upCapture:  1,
      dnCapture:  1,
    },
  };
}

// -------- Renderers (DOM) ------------------------------------------------
function renderHeaderDate(stats) {
  const d = stats.asOf;
  const txt = MONTHS_SHORT[d.month - 1] + ' ' + d.year;
  document.querySelectorAll('[data-report-date]').forEach(el => el.textContent = txt);
}

function renderStatsTable(stats) {
  const tbody = document.querySelector('#stats-table tbody');
  if (!tbody) return;
  const rows = [
    ['Cumulative Net Return',  pct(stats.tcm.cumulative), pct(stats.spx.cumulative)],
    ['Annualized Net Return',  pct(stats.tcm.annualized), pct(stats.spx.annualized)],
    ['12 Months Net Return',   pct(stats.tcm.twelveMo),   pct(stats.spx.twelveMo)],
    ['12 Months Volatility',   pct(stats.tcm.twelveVol),  pct(stats.spx.twelveVol)],
    ['Upside Deviation',       pct(stats.tcm.upDev),      pct(stats.spx.upDev)],
    ['Downside Deviation',     pct(stats.tcm.dnDev),      pct(stats.spx.dnDev)],
    ['Upside Capture Ratio',   pct(stats.tcm.upCapture),  '1'],
    ['Downside Capture Ratio', pct(stats.tcm.dnCapture),  '1'],
  ];
  tbody.innerHTML = rows.map(r =>
    `<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
}

function renderReturnsTable(rows) {
  const tbody = document.querySelector('#returns-table tbody');
  if (!tbody) return;
  const byYear = {};
  rows.forEach(r => {
    if (!byYear[r.year]) byYear[r.year] = Array(12).fill(null);
    byYear[r.year][r.month - 1] = r.tcm;
  });
  const years = Object.keys(byYear).map(Number).sort((a,b) => b - a);
  tbody.innerHTML = years.map(y => {
    const arr = byYear[y];
    const present = arr.filter(v => v !== null);
    const ytd = cumulative(present);
    const cells = arr.map(v => {
      if (v === null) return `<td class="empty">—</td>`;
      const cls = v < 0 ? 'neg' : '';
      return `<td class="${cls}">${pct1(v)}</td>`;
    }).join('');
    return `<tr><td class="year">${y}</td>${cells}<td class="ytd">${pct1(ytd)}</td></tr>`;
  }).join('');
}

// -------- Chart helpers --------------------------------------------------
const rowLabel = r => MONTHS_SHORT[r.month - 1] + '-' + String(r.year).slice(2);

function cumulativeSeries(returns) {
  let v = 0;
  return returns.map(r => { v = (1 + v) * (1 + r) - 1; return v; });
}

function getChart() {
  if (typeof Chart === 'undefined') {
    throw new Error('Chart.js did not load. The page uses a CDN — check internet, or vendor chart.umd.min.js into ./vendor/.');
  }
  return Chart;
}

// Plugin: draw a value label at the end of each line dataset that opts in.
const endLabelPlugin = {
  id: 'tcmEndLabel',
  afterDatasetsDraw(chart) {
    const { ctx, chartArea } = chart;
    chart.data.datasets.forEach((ds, i) => {
      if (!ds.tcmEndLabel) return;
      const meta = chart.getDatasetMeta(i);
      if (!meta || !meta.data || !meta.data.length || meta.hidden) return;
      const last = meta.data[meta.data.length - 1];
      const val = ds.data[ds.data.length - 1];
      const label = (typeof ds.tcmEndLabel === 'function')
        ? ds.tcmEndLabel(val)
        : val.toFixed(0) + '%';
      ctx.save();
      ctx.font = 'bold 11px Calibri, "Segoe UI", Arial, sans-serif';
      const tw = ctx.measureText(label).width + 10;
      const th = 16;
      let x = last.x + 6;
      let y = last.y - th / 2;
      if (x + tw > chartArea.right) x = chartArea.right - tw;
      if (y < chartArea.top)        y = chartArea.top;
      if (y + th > chartArea.bottom) y = chartArea.bottom - th;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ds.borderColor || '#666';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(x, y, tw, th);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = ds.borderColor || '#222';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 5, y + th / 2 + 0.5);
      ctx.restore();
    });
  }
};

function ensurePluginRegistered() {
  const C = getChart();
  if (!C.__tcmEndPluginRegistered) {
    C.register(endLabelPlugin);
    C.__tcmEndPluginRegistered = true;
  }
}

// -------- Chart: Net Return Since Inception ------------------------------
function chartCumulative(stats) {
  const ctx = document.getElementById('chart-cumulative');
  if (!ctx) return;
  const C = getChart();
  ensurePluginRegistered();

  const labels = stats.rows.map(rowLabel);
  const tcmCum = cumulativeSeries(stats.tcmArr).map(v => v * 100);
  const spxCum = cumulativeSeries(stats.spxArr).map(v => v * 100);

  const maxLeft = Math.max(...tcmCum, ...spxCum);
  const yMax = Math.ceil(maxLeft / 200) * 200;

  new C(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'TCM', data: tcmCum,
          borderColor: TCM_BLUE, backgroundColor: TCM_FILL,
          borderWidth: 1.2, pointRadius: 0, fill: true, tension: 0.12,
          tcmEndLabel: v => v.toFixed(0) + '%', order: 2 },
        { label: 'SPX', data: spxCum,
          borderColor: SPX_RED, backgroundColor: SPX_RED,
          borderWidth: 1.6, pointRadius: 0, fill: false, tension: 0.12,
          tcmEndLabel: v => v.toFixed(0) + '%', order: 1 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      layout: { padding: { right: 56 } },
      plugins: {
        legend: { position: 'top', align: 'center',
                  labels: { boxWidth: 18, boxHeight: 2, font: { size: 11 } } },
        tooltip: { callbacks: {
          label: c => c.dataset.label + ': ' + c.parsed.y.toFixed(1) + '%'
        } },
      },
      scales: {
        x: {
          ticks: {
            maxRotation: 0, autoSkip: false, font: { size: 10 },
            callback: function(v) {
              const lbl = this.getLabelForValue(v);
              const m = lbl.split('-')[0];
              return (m === 'Jan' || m === 'Jul') ? lbl : '';
            },
          },
          grid: { display: false },
        },
        y: {
          position: 'left',
          min: 0, max: yMax,
          ticks: { stepSize: 200, callback: v => v + '%', font: { size: 10 } },
          grid: { color: '#e6e6e6' },
        },
        y1: {
          position: 'right',
          min: 1000, max: 1000 + yMax * 10,
          ticks: { stepSize: 2000,
                   callback: v => '$' + v.toLocaleString('en-US'),
                   font: { size: 10 } },
          grid: { display: false },
        },
      },
    }
  });
}

// -------- Chart: Monthly Net Returns -------------------------------------
function chartMonthly(stats) {
  const ctx = document.getElementById('chart-monthly');
  if (!ctx) return;
  const C = getChart();

  const labels = stats.rows.map(rowLabel);
  const all = stats.tcmArr.concat(stats.spxArr).map(v => v * 100);
  const yMax = Math.ceil(Math.max(...all) / 20) * 20;
  const yMin = Math.floor(Math.min(...all) / 20) * 20;

  new C(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        { label: 'TCM', data: stats.tcmArr.map(v => v * 100),
          backgroundColor: TCM_BLUE, borderWidth: 0,
          barPercentage: 0.95, categoryPercentage: 0.85 },
        { label: 'SPX', data: stats.spxArr.map(v => v * 100),
          backgroundColor: SPX_RED, borderWidth: 0,
          barPercentage: 0.95, categoryPercentage: 0.85 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', align: 'end',
                  labels: { boxWidth: 10, boxHeight: 10, font: { size: 11 } } },
      },
      scales: {
        x: {
          ticks: {
            maxRotation: 45, minRotation: 30, autoSkip: false, font: { size: 10 },
            callback: function(v) {
              const lbl = this.getLabelForValue(v);
              const parts = lbl.split('-');
              const m = parts[0], y = parts[1];
              return (m === 'Jan' || m === 'May' || m === 'Sep') ? (m + ' ' + y) : '';
            },
          },
          grid: { display: false },
        },
        y: {
          position: 'right',
          min: yMin, max: yMax,
          ticks: { stepSize: 20, callback: v => v.toFixed(2) + '%', font: { size: 10 } },
          grid: { color: '#e6e6e6' },
        },
      },
    }
  });
}

// -------- Chart: 12 Months Net Return ------------------------------------
function chartTwelveMo(stats) {
  const ctx = document.getElementById('chart-12mo');
  if (!ctx) return;
  const C = getChart();
  ensurePluginRegistered();

  const n = stats.rows.length;
  const startIdx = n - 12;
  const trailingTwelveAt = (idx, arr) =>
    cumulative(arr.slice(Math.max(0, idx - 11), idx + 1));

  const labels = [], tcm12 = [], spx12 = [], mTcm = [], mSpx = [];
  for (let i = 0; i < 12; i++) {
    const gi = startIdx + i;
    labels.push(rowLabel(stats.rows[gi]));
    tcm12.push(trailingTwelveAt(gi, stats.tcmArr) * 100);
    spx12.push(trailingTwelveAt(gi, stats.spxArr) * 100);
    mTcm.push(stats.tcmArr[gi] * 100);
    mSpx.push(stats.spxArr[gi] * 100);
  }

  const allValues = tcm12.concat(spx12, mTcm, mSpx);
  const yMax = Math.ceil(Math.max(...allValues) / 10) * 10;
  const yMin = Math.floor(Math.min(...allValues, 0) / 10) * 10;

  new C(ctx, {
    data: {
      labels,
      datasets: [
        { type: 'line', label: 'TCM', data: tcm12,
          borderColor: TCM_BLUE, backgroundColor: TCM_BLUE,
          borderWidth: 1.8, pointRadius: 0, tension: 0.25,
          tcmEndLabel: v => v.toFixed(0) + '%', order: 1 },
        { type: 'line', label: 'SPX', data: spx12,
          borderColor: SPX_RED, backgroundColor: SPX_RED,
          borderWidth: 1.8, pointRadius: 0, tension: 0.25,
          tcmEndLabel: v => v.toFixed(0) + '%', order: 2 },
        { type: 'bar', label: 'TCM (mo)', data: mTcm,
          backgroundColor: TCM_BLUE, borderWidth: 0,
          barPercentage: 0.8, categoryPercentage: 0.7, order: 3 },
        { type: 'bar', label: 'SPX (mo)', data: mSpx,
          backgroundColor: SPX_RED, borderWidth: 0,
          barPercentage: 0.8, categoryPercentage: 0.7, order: 4 },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      layout: { padding: { right: 36 } },
      plugins: {
        legend: { position: 'top', align: 'start',
                  labels: { boxWidth: 18, boxHeight: 2, font: { size: 11 },
                            filter: it => !it.text.includes('(mo)') } }
      },
      scales: {
        x: {
          ticks: { maxRotation: 45, minRotation: 30, autoSkip: false, font: { size: 10 } },
          grid: { display: false },
        },
        y: {
          min: yMin, max: yMax,
          ticks: { stepSize: 10, callback: v => v.toFixed(0) + '%', font: { size: 10 } },
          grid: { color: '#e6e6e6' },
        },
      },
    }
  });
}

// -------- Chart: 12-Mo Rolling Correlation -------------------------------
function chartRollingCorr(stats) {
  const ctx = document.getElementById('chart-corr');
  if (!ctx) return;
  const C = getChart();

  const window = 12;
  const labels = [], vals = [];
  for (let i = window - 1; i < stats.rows.length; i++) {
    const a = stats.tcmArr.slice(i - window + 1, i + 1);
    const b = stats.spxArr.slice(i - window + 1, i + 1);
    labels.push(rowLabel(stats.rows[i]));
    vals.push(correlation(a, b));
  }
  const avg = vals.reduce((s,v) => s+v, 0) / vals.length;

  const avgEl = document.querySelector('[data-lifetime-corr]');
  if (avgEl) avgEl.textContent = 'Lifetime Average ' + avg.toFixed(2);

  new C(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: '12-Mo Rolling Correlation', data: vals,
          borderColor: TCM_BLUE, backgroundColor: 'rgba(31,56,100,0.05)',
          borderWidth: 1.6, pointRadius: 0, tension: 0.3, fill: false },
        { label: 'Lifetime Average ' + avg.toFixed(2),
          data: vals.map(() => avg),
          borderColor: AVG_GRAY, borderDash: [5,4], borderWidth: 1.2,
          pointRadius: 0, fill: false },
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', align: 'end',
                  labels: { boxWidth: 18, boxHeight: 2, font: { size: 11 },
                            filter: it => it.text.startsWith('Lifetime') } },
      },
      scales: {
        x: {
          ticks: {
            maxRotation: 45, minRotation: 30, autoSkip: false, font: { size: 10 },
            callback: function(v) {
              const lbl = this.getLabelForValue(v);
              const parts = lbl.split('-');
              const m = parts[0], yr = parts[1];
              return (m === 'Jun' || m === 'Dec') ? (m + ' 20' + yr) : '';
            },
          },
          grid: { display: false },
        },
        y: {
          min: 0, max: 1,
          ticks: { stepSize: 0.2, font: { size: 10 } },
          grid: { color: '#e6e6e6' },
        },
      },
    }
  });
}

// -------- Entry point ----------------------------------------------------
function initAll() {
  const rows = loadReturns();
  const stats = buildStats(rows);
  renderHeaderDate(stats);
  renderStatsTable(stats);
  renderReturnsTable(rows);
  requestAnimationFrame(() => {
    chartCumulative(stats);
    chartMonthly(stats);
    chartTwelveMo(stats);
    chartRollingCorr(stats);
  });
}

window.TCM = { initAll, buildStats, loadReturns };
