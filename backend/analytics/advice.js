const { aggregateMonthly, isFixedCategory } = require('./aggregator');

function percentChange(a, b) {
  if (a === 0 && b === 0) return 0;
  if (a === 0) return 1;
  return (b - a) / Math.abs(a);
}

function summarize(history) {
  const last12 = history.slice(-12);
  const byCat = {};
  let total = 0;
  for (const m of last12) {
    total += (m.expensesTotal || 0) + (m.goalsSavings || 0);
    for (const [cat, v] of Object.entries(m.expensesByCategory || {})) {
      byCat[cat] = (byCat[cat] || 0) + v;
    }
  }
  return { last12, byCat, total };
}

function buildAdvices(history) {
  const { last12, byCat, total } = summarize(history);
  const advices = [];
  const months = last12.length;
  if (months === 0) return { advices, summary: 'Pas de données suffisantes.' };

  // Compute median per category and last-month spend
  const med = (arr) => {
    if (arr.length === 0) return 0;
    const s = [...arr].sort((a,b)=>a-b);
    const mid = Math.floor(s.length/2);
    return s.length % 2 ? s[mid] : (s[mid-1]+s[mid])/2;
  };

  const last = last12[last12.length - 1];
  const lastCat = last.expensesByCategory || {};

  // For each variable category: if last month is > 20% above median of last 6 months, advise reduce
  const half = last12.slice(-6);
  const seriesByCat = {};
  for (const m of half) {
    for (const [cat, v] of Object.entries(m.expensesByCategory || {})) {
      if (!seriesByCat[cat]) seriesByCat[cat] = [];
      seriesByCat[cat].push(v);
    }
  }

  for (const [cat, arr] of Object.entries(seriesByCat)) {
    const m = med(arr);
    const lv = Number(lastCat[cat] || 0);
    if (!isFixedCategory(cat) && m > 0 && lv > 1.2 * m && lv > 100) {
      const reduceTo = Math.round(m * 1.05); // small cushion over median
      const impact = Math.max(0, lv - reduceTo);
      advices.push({
        category: cat,
        type: 'reduce',
        message: `Vos dépenses '${cat}' du dernier mois dépassent de ${(100*(lv/m-1)).toFixed(0)}% la médiane récente. Visez ~${reduceTo} MAD/mois pour économiser ~${impact} MAD.`,
        impactEstimate: impact,
        suggestedBudget: reduceTo,
      });
    }
  }

  // Detect rising trend on variable categories (last 3 vs prior 3)
  const last3 = last12.slice(-3);
  const prev3 = last12.slice(-6, -3);
  const sumByCat = (arr) => {
    const out = {};
    for (const m of arr) {
      for (const [cat, v] of Object.entries(m.expensesByCategory || {})) {
        out[cat] = (out[cat] || 0) + v;
      }
    }
    return out;
  };
  const sLast = sumByCat(last3);
  const sPrev = sumByCat(prev3);
  for (const [cat, vLast] of Object.entries(sLast)) {
    const vPrev = sPrev[cat] || 0;
    if (!isFixedCategory(cat) && vPrev > 0 && percentChange(vPrev, vLast) > 0.25) {
      advices.push({
        category: cat,
        type: 'monitor',
        message: `Hausse détectée sur '${cat}' (+${(100*percentChange(vPrev, vLast)).toFixed(0)}% sur 3 mois). Surveillez et fixez un plafond mensuel.`,
      });
    }
  }

  // If goals savings present and high share, propose rebalancing discretionary categories
  const lastTotal = (last.expensesTotal || 0) + (last.goalsSavings || 0);
  if (last.goalsSavings && lastTotal > 0 && last.goalsSavings / lastTotal > 0.3) {
    advices.push({
      category: 'Objectifs',
      type: 'monitor',
      message: `Une part importante est dédiée aux objectifs (${Math.round(100*last.goalsSavings/lastTotal)}%). Réduire légèrement certaines catégories variables pour préserver cet effort.`,
    });
  }

  advices.sort((a,b)=> (b.impactEstimate||0) - (a.impactEstimate||0));
  const summary = `Analyse sur ${months} mois. ${advices.length} recommandation(s) générée(s).`;
  return { advices, summary };
}

function runScenario(scenario) {
  const { transactions = [], goalsMonthlySavings = 0 } = scenario || {};
  const hist = aggregateMonthly(transactions, goalsMonthlySavings);
  const { advices, summary } = buildAdvices(hist);
  return { history: hist, advices, summary };
}

module.exports = { buildAdvices, runScenario };
