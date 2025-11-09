const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { fetchTransactions, aggregateMonthly } = require('../analytics/aggregator');
const { buildForecast, getActiveGoalsMonthlySavings } = require('../analytics/forecast');
const { buildAdvices, runScenario } = require('../analytics/advice');

// Secure all analytics endpoints
router.use(auth);

// GET /api/analytics/history?from=YYYY-MM&to=YYYY-MM
router.get('/history', async (req, res) => {
  try {
    const userId = req.user.id;
    const { from, to } = req.query;
    const txs = await fetchTransactions(userId, from, to);
    const goalsMonthly = await getActiveGoalsMonthlySavings(userId);
    const monthly = aggregateMonthly(txs, goalsMonthly);
    res.json({ history: monthly });
  } catch (e) {
    console.error('analytics/history error', e);
    res.status(500).json({ message: 'Erreur lors de la récupération de l\'historique.' });
  }
});

// GET /api/analytics/forecast?horizonMonths=12&includeGoalsSavings=true
router.get('/forecast', async (req, res) => {
  try {
    const userId = req.user.id;
    const horizonMonths = Number(req.query.horizonMonths || 12);
    const includeGoalsSavings = String(req.query.includeGoalsSavings || 'true') === 'true';
    const from = req.query.from;
    const to = req.query.to;
    const result = await buildForecast(userId, { horizonMonths, includeGoalsSavings, fromMonth: from, toMonth: to });
    res.json(result);
  } catch (e) {
    console.error('analytics/forecast error', e);
    res.status(500).json({ message: 'Erreur lors de la génération des prévisions.' });
  }
});

// GET /api/analytics/advice?windowMonths=12
router.get('/advice', async (req, res) => {
  try {
    const userId = req.user.id;
    const windowMonths = Number(req.query.windowMonths || 12);
    const to = new Date();
    const from = new Date(to);
    from.setMonth(from.getMonth() - (windowMonths - 1));
    const toKey = `${to.getFullYear()}-${String(to.getMonth() + 1).padStart(2, '0')}`;
    const fromKey = `${from.getFullYear()}-${String(from.getMonth() + 1).padStart(2, '0')}`;

    const txs = await fetchTransactions(userId, fromKey, toKey);
    const goalsMonthly = await getActiveGoalsMonthlySavings(userId);
    const monthly = aggregateMonthly(txs, goalsMonthly);
    const { advices, summary } = buildAdvices(monthly);
    res.json({ advices, summary });
  } catch (e) {
    console.error('analytics/advice error', e);
    res.status(500).json({ message: 'Erreur lors de la génération des conseils.' });
  }
});

// POST /api/analytics/run-scenario
router.post('/run-scenario', async (req, res) => {
  try {
    const scenario = req.body || {};
    const result = runScenario(scenario);
    res.json(result);
  } catch (e) {
    console.error('analytics/run-scenario error', e);
    res.status(500).json({ message: 'Erreur lors de l\'exécution du scénario.' });
  }
});

module.exports = router;
