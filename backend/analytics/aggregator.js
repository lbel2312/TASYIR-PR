const db = require('../models/database');

function monthKey(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  return `${y}-${m}`;
}

function isFixedCategory(name) {
  const fixed = ['logement', 'loyer', 'electricite', 'électricité', 'electricité', 'eau', 'internet', 'nourriture', 'transport', 'santé', 'sante'];
  return fixed.includes(String(name || '').toLowerCase());
}

async function fetchTransactions(userId, fromMonth, toMonth) {
  // fromMonth/toMonth: 'YYYY-MM' optional
  const params = [userId];
  let where = 'WHERE user_id = ?';
  if (fromMonth) {
    where += ' AND DATE_FORMAT(date, "%Y-%m") >= ?';
    params.push(fromMonth);
  }
  if (toMonth) {
    where += ' AND DATE_FORMAT(date, "%Y-%m") <= ?';
    params.push(toMonth);
  }
  const sql = `SELECT id, user_id, type, amount, category, date FROM transactions ${where} ORDER BY date ASC`;
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

function aggregateMonthly(transactions, goalsMonthlySavings = 0) {
  const byMonth = new Map();
  for (const tx of transactions) {
    const mk = monthKey(tx.date);
    if (!byMonth.has(mk)) {
      byMonth.set(mk, { month: mk, income: 0, expensesTotal: 0, expensesByCategory: {}, goalsSavings: 0 });
    }
    const bucket = byMonth.get(mk);
    const amt = Number(tx.amount) || 0;
    if (tx.type === 'income') {
      bucket.income += amt;
    } else {
      bucket.expensesTotal += Math.max(0, amt);
      const cat = String(tx.category || 'Autre');
      bucket.expensesByCategory[cat] = (bucket.expensesByCategory[cat] || 0) + Math.max(0, amt);
    }
  }
  // spread goalsSavings equally if provided as monthly amount
  if (goalsMonthlySavings > 0) {
    for (const [, bucket] of byMonth) {
      bucket.goalsSavings = goalsMonthlySavings;
    }
  }
  return Array.from(byMonth.values()).sort((a,b) => a.month.localeCompare(b.month));
}

module.exports = {
  fetchTransactions,
  aggregateMonthly,
  isFixedCategory,
  monthKey,
};
