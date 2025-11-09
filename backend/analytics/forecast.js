const db = require('../models/database');
const { fetchTransactions, aggregateMonthly } = require('./aggregator');

async function getActiveGoalsMonthlySavings(userId) {
  const sql = 'SELECT SUM(COALESCE(monthly_savings,0)) AS total FROM goals WHERE user_id = ? AND status = "active"';
  return new Promise((resolve) => {
    db.query(sql, [userId], (err, rows) => {
      if (err) return resolve(0);
      resolve(Number(rows?.[0]?.total || 0));
    });
  });
}

function movingAverage(arr, window) {
  const out = [];
  for (let i = 0; i < arr.length; i++) {
    const start = Math.max(0, i - window + 1);
    const slice = arr.slice(start, i + 1);
    out.push(slice.reduce((a,b)=>a+b,0) / slice.length);
  }
  return out;
}

function monthAdd(ym, k) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + k, 1);
  const yy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${yy}-${mm}`;
}

function forecastByCategory(historyByMonth, horizonMonths = 12) {
  // Compute average category shares over the last 6 months
  const last = historyByMonth.slice(-6);
  const sumByCat = {};
  let total = 0;
  for (const m of last) {
    for (const [cat, v] of Object.entries(m.expensesByCategory || {})) {
      sumByCat[cat] = (sumByCat[cat] || 0) + v;
      total += v;
    }
  }
  const shares = {};
  if (total > 0) {
    for (const [cat, v] of Object.entries(sumByCat)) {
      shares[cat] = v / total;
    }
  }
  // Baseline total series
  const totals = historyByMonth.map(m => m.expensesTotal + (m.goalsSavings || 0));
  const smoothed = movingAverage(totals, Math.min(6, Math.max(1, Math.floor(totals.length/3) || 1)));
  const lastSmoothed = smoothed[smoothed.length - 1] || totals[totals.length - 1] || 0;

  const lastMonth = historyByMonth[historyByMonth.length - 1]?.month || new Date().toISOString().slice(0,7);
  const out = [];
  for (let i = 1; i <= horizonMonths; i++) {
    const month = monthAdd(lastMonth, i);
    const totalForecast = lastSmoothed; // simple flat forecast baseline
    const byCategory = {};
    let allocated = 0;
    for (const [cat, share] of Object.entries(shares)) {
      const v = totalForecast * share;
      byCategory[cat] = Math.max(0, Math.round(v));
      allocated += byCategory[cat];
    }
    // remainder goes to 'Autres'
    if (allocated < totalForecast) {
      byCategory['Autres'] = Math.max(0, Math.round(totalForecast - allocated));
    }
    out.push({ month, total: Math.round(totalForecast), byCategory });
  }
  return out;
}

async function buildForecast(userId, options = {}) {
  const { horizonMonths = 12, fromMonth, toMonth, includeGoalsSavings = true } = options;
  const txs = await fetchTransactions(userId, fromMonth, toMonth);
  const goalsMonthly = includeGoalsSavings ? await getActiveGoalsMonthlySavings(userId) : 0;
  const monthly = aggregateMonthly(txs, goalsMonthly);
  return {
    method: 'seasonal_ma',
    horizonMonths,
    expensesForecastByMonth: forecastByCategory(monthly, horizonMonths),
  };
}

module.exports = { buildForecast, getActiveGoalsMonthlySavings };
