const express = require('express');
const router = express.Router();
const axios = require('axios');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const auth = require('../middleware/auth');
const db = require('../models/database');
const { getQuestionnaireSnapshot } = require('../utils/financialCalculations');
require('dotenv').config();

// Clés IA
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const gemini = GOOGLE_API_KEY ? new GoogleGenerativeAI(GOOGLE_API_KEY) : null;

// ---------------- Période: parsing & SQL helpers ----------------
function startOfMonth(d) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}
function addMonths(d, n) {
  return new Date(d.getFullYear(), d.getMonth() + n, 1);
}
function startOfYear(d) {
  return new Date(d.getFullYear(), 0, 1);
}
function addYears(d, n) {
  return new Date(d.getFullYear() + n, 0, 1);
}
function formatYMD(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
function parsePeriodFromMessage(message = '') {
  const txt = (message || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const now = new Date();
  // this month
  if (/(ce\s*mois|mois\s*en\s*cours|this\s*month)/i.test(txt)) {
    const from = startOfMonth(now); const to = addMonths(from, 1);
    return { from, to, label: 'mois en cours' };
  }
  // last month
  if (/(mois\s*dernier|dernier\s*mois|last\s*month)/i.test(txt)) {
    const to = startOfMonth(now); const from = addMonths(to, -1);
    return { from, to, label: 'mois dernier' };
  }
  // this year
  if (/(cette\s*annee|cette\s*annee|this\s*year)/i.test(txt)) {
    const from = startOfYear(now); const to = addYears(from, 1);
    return { from, to, label: `année ${from.getFullYear()}` };
  }
  // last year
  if (/(l\s*annee\s*derniere|l'annee\s*derniere|last\s*year)/i.test(txt)) {
    const to = startOfYear(now); const from = addYears(to, -1);
    return { from, to, label: `année ${from.getFullYear()}` };
  }
  // explicit range: du YYYY-MM au YYYY-MM
  const ymRange = txt.match(/du\s*(20\d{2})[-\/.](\d{1,2})\s*au\s*(20\d{2})[-\/.](\d{1,2})/);
  if (ymRange) {
    const y1 = parseInt(ymRange[1], 10), m1 = parseInt(ymRange[2], 10) - 1;
    const y2 = parseInt(ymRange[3], 10), m2 = parseInt(ymRange[4], 10) - 1;
    const from = new Date(y1, m1, 1); const to = new Date(y2, m2 + 1, 1);
    return { from, to, label: `${y1}-${String(m1+1).padStart(2,'0')} → ${y2}-${String(m2+1).padStart(2,'0')}` };
  }
  // explicit date range: du DD/MM/YYYY au DD/MM/YYYY
  const dmyRange = txt.match(/du\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})\s*au\s*(\d{1,2})[\/-](\d{1,2})[\/-](20\d{2})/);
  if (dmyRange) {
    const d1 = new Date(parseInt(dmyRange[3],10), parseInt(dmyRange[2],10)-1, parseInt(dmyRange[1],10));
    const d2 = new Date(parseInt(dmyRange[6],10), parseInt(dmyRange[5],10)-1, parseInt(dmyRange[4],10));
    const from = d1; const to = addMonths(startOfMonth(d2), 1); // jusqu'à fin du mois de la date fin
    return { from, to, label: `${formatYMD(d1)} → ${formatYMD(d2)}` };
  }
  // explicit year YYYY (placé après les plages pour éviter les collisions)
  const yMatch = txt.match(/\b(20\d{2})\b/);
  if (yMatch) {
    const y = parseInt(yMatch[1], 10);
    const from = new Date(y, 0, 1); const to = new Date(y + 1, 0, 1);
    return { from, to, label: `année ${y}` };
  }
  // "mois année" (janvier 2025, fevrier 2024, etc.)
  const monthsFR = ['janvier','fevrier','février','mars','avril','mai','juin','juillet','aout','août','septembre','octobre','novembre','decembre','décembre'];
  for (let i = 0; i < monthsFR.length; i++) {
    const name = monthsFR[i];
    const idx = [0,1,2,3,4,5,6,7,7,8,9,10,11][i]; // map accents variants
  }
  const map = {
    'janvier':0,'fevrier':1,'février':1,'mars':2,'avril':3,'mai':4,'juin':5,'juillet':6,'aout':7,'août':7,'septembre':8,'octobre':9,'novembre':10,'decembre':11,'décembre':11
  };
  const mrx = txt.match(/\b(janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|octobre|novembre|decembre|décembre)\s+(20\d{2})\b/);
  if (mrx) {
    const m = map[mrx[1]]; const y = parseInt(mrx[2], 10);
    const from = new Date(y, m, 1); const to = new Date(y, m + 1, 1);
    return { from, to, label: `${mrx[1]} ${y}` };
  }
  // annual vs 12-months rolling
  // "12 mois" ⇒ fenêtre glissante 12 derniers mois
  if (/(sur\s*12\s*mois|12\s*mois)/i.test(txt)) {
    const to = now; const from = addMonths(startOfMonth(now), -12);
    return { from, to, label: '12 derniers mois' };
  }
  // "annuel/année" ⇒ année explicite si présente, sinon année en cours
  if (/(annuel|annuelle|annee|année|year|annual)/i.test(txt)) {
    const ym = txt.match(/\b(20\d{2})\b/);
    const y = ym ? parseInt(ym[1], 10) : now.getFullYear();
    const from = new Date(y, 0, 1); const to = new Date(y + 1, 0, 1);
    return { from, to, label: `année ${y}` };
  }
  // trimestre (Q1/Q2/Q3/Q4 YYYY ou "trimestre 1 2024")
  const qrx = txt.match(/(q[1-4]|trimestre\s*(1|2|3|4))\s*(?:de\s*)?(20\d{2})/);
  if (qrx) {
    const qStr = qrx[1]; const y = parseInt(qrx[3]||qrx[2],10);
    const qNum = /1|q1|trimestre\s*1/i.test(qStr) ? 1 : /2|q2/i.test(qStr) ? 2 : /3|q3/i.test(qStr) ? 3 : 4;
    const startMonth = (qNum-1)*3;
    const from = new Date(y, startMonth, 1); const to = new Date(y, startMonth+3, 1);
    return { from, to, label: `T${qNum} ${y}` };
  }
  // semestre (S1/S2 YYYY ou "semestre 1 2024")
  const srx = txt.match(/(s[12]|semestre\s*(1|2))\s*(?:de\s*)?(20\d{2})/);
  if (srx) {
    const sStr = srx[1]; const y = parseInt(srx[3]||srx[2],10);
    const sNum = /1|s1|semestre\s*1/i.test(sStr) ? 1 : 2;
    const startMonth = (sNum-1)*6;
    const from = new Date(y, startMonth, 1); const to = new Date(y, startMonth+6, 1);
    return { from, to, label: `S${sNum} ${y}` };
  }
  return null;
}

// Utils: somme revenus/dépenses sur une période et agrégation mensuelle
async function sumByType(userId, range, type) {
  const params = [userId];
  let filter = '';
  if (range && range.from && range.to) { filter = 'AND date >= ? AND date < ?'; params.push(formatYMD(range.from), formatYMD(range.to)); }
  const result = await db.execute(`
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM transactions
    WHERE utilisateur_id = ? AND type = '${type}' ${filter}
  `, params);
  const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : [];
  const row = Array.isArray(rows) && rows[0] ? rows[0] : { total: 0 };
  return Number(row.total || 0);
}

async function monthlyAgg(userId, range) {
  const params = [userId, formatYMD(range.from), formatYMD(range.to)];
  const [incR, expR] = await Promise.all([
    db.execute(`
      SELECT DATE_FORMAT(date, '%Y-%m') AS m, SUM(amount) AS s
      FROM transactions WHERE utilisateur_id = ? AND type='income' AND date >= ? AND date < ?
      GROUP BY DATE_FORMAT(date, '%Y-%m') ORDER BY m ASC`, params),
    db.execute(`
      SELECT DATE_FORMAT(date, '%Y-%m') AS m, SUM(amount) AS s
      FROM transactions WHERE utilisateur_id = ? AND type='expense' AND date >= ? AND date < ?
      GROUP BY DATE_FORMAT(date, '%Y-%m') ORDER BY m ASC`, params)
  ]);
  const incRows = Array.isArray(incR) && Array.isArray(incR[0]) ? incR[0] : [];
  const expRows = Array.isArray(expR) && Array.isArray(expR[0]) ? expR[0] : [];
  const mapInc = new Map(incRows.map(r => [r.m, Number(r.s||0)]));
  const mapExp = new Map(expRows.map(r => [r.m, Number(r.s||0)]));
  const months = Array.from(new Set([...mapInc.keys(), ...mapExp.keys()])).sort();
  return months.map(m => ({ month: m, income: mapInc.get(m)||0, expenses: mapExp.get(m)||0, balance: (mapInc.get(m)||0)-(mapExp.get(m)||0) }));
}

// Fonction pour calculer les dépenses d’un utilisateur
// range: {from: Date, to: Date} ou null
async function getUserExpenses(userId, range = null) {
  let dateFilter = '';
  const params = [userId];
  if (range && range.from && range.to) {
    dateFilter = 'AND `date` >= ? AND `date` < ?';
    params.push(formatYMD(range.from), formatYMD(range.to));
  }
  const sql = `
    SELECT category, SUM(amount) AS total
    FROM transactions
    WHERE utilisateur_id = ? AND type = 'expense' ${dateFilter}
    GROUP BY category
  `;
  console.log('[SQL] getUserExpenses:', sql, params);
  const result = await db.execute(sql, params);
  const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : (Array.isArray(result) ? result : []);
  return rows || [];
}

// Fonction pour calculer les revenus d’un utilisateur
// range: {from: Date, to: Date} ou null
async function getUserIncomeTotal(userId, range = null) {
  let dateFilter = '';
  const params = [userId];
  if (range && range.from && range.to) {
    dateFilter = 'AND `date` >= ? AND `date` < ?';
    params.push(formatYMD(range.from), formatYMD(range.to));
  }
  const sql = `
    SELECT COALESCE(SUM(amount), 0) AS total
    FROM transactions
    WHERE utilisateur_id = ? AND type = 'income' ${dateFilter}
  `;
  console.log('[SQL] getUserIncomeTotal:', sql, params);
  const result = await db.execute(sql, params);
  const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : (Array.isArray(result) ? result : []);
  const row = Array.isArray(rows) && rows[0] ? rows[0] : { total: 0 };
  return Number(row.total || 0);
}

// Endpoint principal du chatbot financier
router.post('/', auth, async (req, res) => {
  try {
    const userId = req.user.id; // ✅ automatique grâce au middleware auth
    const userMessage = req.body.message;
    const userInstructions = (req.body.instructions || '').toString();
    const isDetailed = !!req.body.detail;
    const period = (req.body.period || '').toString().toLowerCase(); // '' | '12m'
    const parsedRange = parsePeriodFromMessage(userMessage || '') || (period === '12m' ? { from: new Date(new Date().getFullYear(), new Date().getMonth()-11, 1), to: addMonths(startOfMonth(new Date()), 1), label: '12 derniers mois' } : null);

    // Récupérer le financialContext du frontend en premier (plus précis)
    const financialContext = req.body.financialContext;
    const useCalculatedData = financialContext && typeof financialContext === 'object';
    
    // Récupérer les dépenses/revenus selon la période demandée
    const scopeLabel = parsedRange ? 'range' : (period === '12m' ? '12m' : 'all');
    const expenses = await getUserExpenses(userId, parsedRange);
    // Revenus issus des transactions (fallback)
    const txIncome = await getUserIncomeTotal(userId, parsedRange);
    console.log('  - userId:', userId);
    if (parsedRange) {
      console.log('  - range.from:', formatYMD(parsedRange.from), 'range.to:', formatYMD(parsedRange.to), 'label:', parsedRange.label);
    }
    console.log('  - expenses rows:', Array.isArray(expenses) ? expenses.length : 0, 'txIncome:', txIncome);
    const totalExpensesFromTx = expenses.reduce((sum, row) => sum + row.total, 0);
    // Revenus par défaut (questionnaire) + revenus supplémentaires (même base que le dashboard)
    const q = await getQuestionnaireSnapshot(userId).catch(() => null);
    const defaultIncome = Number(q?.revenus_mensuels || 0);
    const extraIncome = Number(q?.revenu_supplementaire || 0);
    const baselineIncome = (defaultIncome + extraIncome) || txIncome;
    
    // Sélection de la source des dépenses selon la période:
    // - pour 12 mois: utiliser EXCLUSIVEMENT les transactions sur 12 mois (demandé par l'utilisateur)
    // - sinon: fallback questionnaire (overview.total_depenses) puis transactions
    let totalExpenses;
    if (period === '12m') {
      totalExpenses = totalExpensesFromTx;
    } else {
      const totalExpensesFromOverview = Number(q?.total_depenses || 0);
      totalExpenses = totalExpensesFromOverview > 0 ? totalExpensesFromOverview : totalExpensesFromTx;
    }
    
    // Utiliser les données du financialContext si disponibles, sinon les données de la base
    let effectiveExpenses = useCalculatedData ? financialContext.depenses : totalExpenses;
    let effectiveIncome = useCalculatedData ? financialContext.revenus : baselineIncome;
    // IMPORTANT: si une période précise est détectée (parsedRange) ou 12m demandé, forcer les totaux issus des transactions
    if (typeof parsedRange === 'object' || period === '12m') {
      effectiveExpenses = totalExpensesFromTx;
      effectiveIncome = txIncome;
    }
    
    // Logs de diagnostic
    console.log('🔍 Chatbot - Données financières:');
    console.log('  - financialContext disponible:', useCalculatedData);
    console.log('  - période demandée:', parsedRange ? `${formatYMD(parsedRange.from)} -> ${formatYMD(parsedRange.to)} (${parsedRange.label})` : (period === '12m' ? '12 derniers mois' : 'mois/total'));
    if (useCalculatedData) {
      console.log('  - Dépenses (financialContext):', effectiveExpenses);
      console.log('  - Revenus (financialContext):', effectiveIncome);
    } else {
      console.log('  - Dépenses (BDD):', effectiveExpenses);
      console.log('  - Revenus (BDD):', effectiveIncome);
    }

    // Helpers pour matcher une catégorie demandée dans la question (fuzzy + accents)
    const norm = (s = '') => s.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const levenshtein = (a = '', b = '') => {
      const m = a.length, n = b.length;
      const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
      for (let i = 0; i <= m; i++) dp[i][0] = i;
      for (let j = 0; j <= n; j++) dp[0][j] = j;
      for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
      }
      return dp[m][n];
    };
    const findCategoryMatch = (text, cats) => {
      const t = norm(text);
      let best = null; let bestScore = Infinity;
      for (const row of cats) {
        const name = row.category || '';
        const n = norm(name);
        if (!n) continue;
        if (t.includes(n)) return { name, total: Number(row.total || 0) };
        // distance sur fenêtres de même longueur pour tolérer petites fautes
        const window = t.slice(0, Math.min(t.length, n.length + 3));
        const d = levenshtein(window, n);
        if (d < bestScore) { bestScore = d; best = { name, total: Number(row.total || 0), d }; }
      }
      if (best && best.d <= 2) return { name: best.name, total: best.total };
      return null;
    };

    // --------- Fast-path: faisabilité d'un objectif (montant + durée) ---------
    const frWords = {
      'un': 1, 'une': 1, 'deux': 2, 'trois': 3, 'quatre': 4, 'cinq': 5,
      'six': 6, 'sept': 7, 'huit': 8, 'neuf': 9, 'dix': 10, 'onze': 11, 'douze': 12
    };
    const parseNumberFR = (s = '') => {
      const txt = s.toLowerCase().trim();
      if (frWords[txt] != null) return frWords[txt];
      const n = Number(txt.replace(/\s/g, '').replace(/\.(?=\d)/g, '').replace(/,(?=\d)/g, '.'));
      return isFinite(n) ? n : null;
    };
    const parseAmountMAD = (text = '') => {
      const m = text.match(/(\d{1,3}(?:[\s.,]\d{3})+|\d+)(?:\s*(?:mad|dh|dhs))?/i);
      if (!m) return null;
      const val = parseNumberFR(m[1]);
      return val != null ? val : null;
    };
    const parseDurationMonths = (text = '') => {
      const lower = (text || '').toLowerCase();
      // "24 mois" ou "24mois"
      let m = lower.match(/(\d{1,3})\s*mois/);
      if (m) return parseInt(m[1], 10);
      // "2 ans" / "2 an"
      m = lower.match(/(\d{1,3})\s*a(?:n|ns|nnée|nnées)\b/);
      if (m) return parseInt(m[1], 10) * 12;
      // mots français: "deux ans"
      m = lower.match(/\b(un|une|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze)\s*a(?:n|ns|nnée|nnées)\b/);
      if (m) return frWords[m[1]] * 12;
      return null;
    };
    const mentionsGoal = /(objectif|but|goal)/i.test(userMessage || '');
    const amountAsked = parseAmountMAD(userMessage || '');
    const monthsAsked = parseDurationMonths(userMessage || '');
    if (mentionsGoal && amountAsked && monthsAsked) {
      const monthlyNeeded = amountAsked / monthsAsked;
      const monthlyIncome = baselineIncome; // revenus_mensuels + revenu_supplementaire
      const monthlyExpensesQ = Number(q?.total_depenses || 0);
      const monthlyCapacity = Math.max(0, monthlyIncome - monthlyExpensesQ);
      const fmt = (x) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'MAD' }).format(x);
      const feas = monthlyCapacity >= monthlyNeeded;
      const reply = [
        `Pour atteindre ${fmt(amountAsked)} en ${monthsAsked} mois, il faut épargner ~${fmt(monthlyNeeded)} par mois.`,
        `Votre capacité d'épargne estimée, selon vos données actuelles, est d'environ ${fmt(monthlyCapacity)} par mois.`,
        feas
          ? `C'est réalisable avec votre budget actuel.`
          : `Ce n'est pas réalisable en l'état. Il manque ~${fmt(Math.max(0, monthlyNeeded - monthlyCapacity))} par mois.`
      ].join('\n');
      return res.json({ reply });
    }

    // --------- Fast-path: demandes annuelles explicites (12 mois) ---------
    const asksAnnual = /(annuel|annuelle|par\s*an|sur\s*12\s*mois|12\s*mois|toute\s*l'annee|toute\s*l\s*ann[eé]e|cette\s*ann[eé]e|l'ann[eé]e\s*derni[eè]re|year|annual)/i.test(userMessage || '');
    if (asksAnnual) {
      const isArabic = /[\u0600-\u06FF]/.test(userMessage || '');
      const asksIncome = /(revenu|revenus|income|salaire|دخل|راتب)/i.test(userMessage || '');
      const asksExpenses = /(d[ée]pense|depense|charges|expense|مصروف|مصاريف)/i.test(userMessage || '');
      const asksTransactions = /(transaction|transactions|حركة|حركات)/i.test(userMessage || '');
      const total12mIncome = txIncome; // déjà filtré 12m ci-dessus
      const total12mExpenses = totalExpensesFromTx; // somme des catégories sur 12m
      const total12mAll = total12mIncome + total12mExpenses;
      // Fallback option: si la période est une année civile et que le total dépenses est 0,
      // proposer aussi le total sur 12 mois glissants se terminant à la fin de cette année
      let rollingInfo = null;
      if (parsedRange && /année\s+\d{4}/i.test(parsedRange.label) && total12mExpenses === 0) {
        const rollTo = parsedRange.to; // 1er jour de l'année suivante
        const rollFrom = addMonths(startOfMonth(rollTo), -12);
        const [rollInc, rollExp] = await Promise.all([
          getUserIncomeTotal(userId, { from: rollFrom, to: rollTo }),
          (async () => {
            const rows = await getUserExpenses(userId, { from: rollFrom, to: rollTo });
            return rows.reduce((s,r)=>s+Number(r.total||0),0);
          })()
        ]);
        rollingInfo = { from: rollFrom, to: rollTo, inc: rollInc, exp: rollExp };
      }
      const avgIncome = total12mIncome / 12;
      const avgExpenses = total12mExpenses / 12;
      const fmt = (x) => new Intl.NumberFormat(isArabic ? 'ar-MA' : 'fr-FR', { style: 'currency', currency: 'MAD' }).format(Number(x || 0));
      const label = parsedRange ? parsedRange.label : '12 derniers mois';
      let reply;
      if (asksIncome && !asksExpenses) {
        reply = isArabic
          ? `إجمالي الدخل خلال ${label}: ${fmt(total12mIncome)} (بمتوسط شهري ≈ ${fmt(avgIncome)}).`
          : `Total revenus sur ${label}: ${fmt(total12mIncome)} (moyenne mensuelle ≈ ${fmt(avgIncome)}).`;
      } else if (asksExpenses && !asksIncome) {
        reply = isArabic
          ? `إجمالي المصاريف خلال ${label}: ${fmt(total12mExpenses)} (بمتوسط شهري ≈ ${fmt(avgExpenses)}).`
          : `Total dépenses sur ${label}: ${fmt(total12mExpenses)} (moyenne mensuelle ≈ ${fmt(avgExpenses)}).`;
        if (rollingInfo) {
          reply += isArabic
            ? `\n(كمرجع) على مدار 12 شهراً منزلقاً حتى نهاية ${parsedRange.label}: ${fmt(rollingInfo.exp)}.`
            : `\n(Référence) Sur 12 mois glissants jusqu'à fin ${parsedRange.label}: ${fmt(rollingInfo.exp)}.`;
        }
      } else if (asksTransactions) {
        reply = isArabic
          ? `إجمالي الحركات (دخل + مصاريف) خلال ${label}: ${fmt(total12mAll)}. دخل: ${fmt(total12mIncome)}، مصاريف: ${fmt(total12mExpenses)}.`
          : `Total des transactions (revenus + dépenses) sur ${label}: ${fmt(total12mAll)}. Revenus: ${fmt(total12mIncome)}, Dépenses: ${fmt(total12mExpenses)}.`;
        if (rollingInfo) {
          const allRoll = rollingInfo.inc + rollingInfo.exp;
          reply += isArabic
            ? `\n(مرجعي) 12 شهراً منزلقاً: الإجمالي ${fmt(allRoll)}.`
            : `\n(Référence) 12 mois glissants: total ${fmt(allRoll)}.`;
        }
      } else {
        // Par défaut, donner revenus + dépenses pour la période
        reply = isArabic
          ? `خلال ${label} — الدخل: ${fmt(total12mIncome)}، المصاريف: ${fmt(total12mExpenses)}، الصافي: ${fmt(total12mIncome - total12mExpenses)}.`
          : `Sur ${label} — revenus: ${fmt(total12mIncome)}, dépenses: ${fmt(total12mExpenses)}, solde: ${fmt(total12mIncome - total12mExpenses)}.`;
        if (rollingInfo) {
          reply += isArabic
            ? `\n(مرجعي) 12 شهراً منزلقاً: الدخل ${fmt(rollingInfo.inc)}، المصاريف ${fmt(rollingInfo.exp)}.`
            : `\n(Référence) 12 mois glissants: revenus ${fmt(rollingInfo.inc)}, dépenses ${fmt(rollingInfo.exp)}.`;
        }
      }
      return res.json({ reply });
    }

    // Si la question demande le montant d'une catégorie spécifique, répondre exactement cette valeur
    const asksAmount = /(montant|combien|depense|dépense|co[uû]t|كم|قيمة)/i.test(userMessage || '');
    const catMatch = findCategoryMatch(userMessage || '', Array.isArray(expenses) ? expenses : []);
    if (asksAmount && catMatch) {
      const val = catMatch.total.toFixed(2);
      const reply = /[\u0600-\u06FF]/.test(userMessage || '')
        ? `مصروف فئة "${catMatch.name}": ${val} MAD`
        : `Dépense pour la catégorie "${catMatch.name}": ${val} MAD`;
      return res.json({ reply });
    }

    // --------- Détail mensuel demandé: "par mois", "détail mensuel" sur la période ---------
    const asksMonthlyDetail = /(par\s*mois|detail\s*mensuel|d[eé]tail\s*mensuel|mensuellement)/i.test(userMessage || '');
    if (asksMonthlyDetail && parsedRange) {
      // Récupération groupée par mois sur la période
      const paramsTx = [userId, formatYMD(parsedRange.from), formatYMD(parsedRange.to)];
      const resIncome = await db.execute(`
        SELECT DATE_FORMAT(\`date\`, '%Y-%m') AS m, SUM(amount) AS s
        FROM transactions
        WHERE utilisateur_id = ? AND type = 'income' AND \`date\` >= ? AND \`date\` < ?
        GROUP BY DATE_FORMAT(\`date\`, '%Y-%m')
        ORDER BY m ASC
      `, paramsTx);
      const resExpense = await db.execute(`
        SELECT DATE_FORMAT(\`date\`, '%Y-%m') AS m, SUM(amount) AS s
        FROM transactions
        WHERE utilisateur_id = ? AND type = 'expense' AND \`date\` >= ? AND \`date\` < ?
        GROUP BY DATE_FORMAT(\`date\`, '%Y-%m')
        ORDER BY m ASC
      `, paramsTx);
      const incRows = Array.isArray(resIncome) && Array.isArray(resIncome[0]) ? resIncome[0] : [];
      const expRows = Array.isArray(resExpense) && Array.isArray(resExpense[0]) ? resExpense[0] : [];
      const mapInc = new Map(incRows.map(r => [r.m, Number(r.s||0)]));
      const mapExp = new Map(expRows.map(r => [r.m, Number(r.s||0)]));
      const months = new Set([...mapInc.keys(), ...mapExp.keys()]);
      const ordered = Array.from(months).sort();
      const isArabic = /[\u0600-\u06FF]/.test(userMessage || '');
      const fmt = (x) => new Intl.NumberFormat(isArabic ? 'ar-MA' : 'fr-FR', { style: 'currency', currency: 'MAD' }).format(Number(x||0));
      const lines = ordered.map(m => {
        const inc = mapInc.get(m) || 0; const exp = mapExp.get(m) || 0;
        const bal = inc - exp;
        return `${m}: revenus ${fmt(inc)}, dépenses ${fmt(exp)}, solde ${fmt(bal)}`;
      });
      const header = isArabic
        ? `تفصيل شهري للفترة (${parsedRange.label}):`
        : `Détail mensuel pour la période (${parsedRange.label}):`;
      const reply = lines.length ? `${header}\n${lines.join('\n')}` : `${header}\n${isArabic ? 'لا توجد معاملات مسجلة في هذه الفترة.' : 'Aucune transaction enregistrée sur cette période.'}`;
      return res.json({ reply });
    }

    // --------- Comparaison entre périodes (par rapport/vs) ---------
    const asksCompare = /(par\s*rapport|compar|vs|contre|مقارن|مقارنة)/i.test(userMessage || '');
    if (asksCompare) {
      const baseRange = parsedRange || { from: startOfMonth(new Date()), to: addMonths(startOfMonth(new Date()), 1), label: 'mois en cours' };
      const durationMs = baseRange.to.getTime() - baseRange.from.getTime();
      const prevRange = { from: new Date(baseRange.from.getTime() - durationMs), to: baseRange.from, label: 'période précédente' };
      const [incNow, expNow, incPrev, expPrev] = await Promise.all([
        sumByType(userId, baseRange, 'income'),
        sumByType(userId, baseRange, 'expense'),
        sumByType(userId, prevRange, 'income'),
        sumByType(userId, prevRange, 'expense')
      ]);
      const balNow = incNow - expNow; const balPrev = incPrev - expPrev;
      const pct = (a,b) => (b === 0 ? null : ((a-b)/b)*100);
      const isArabic = /[\u0600-\u06FF]/.test(userMessage || '');
      const fmt = (x) => new Intl.NumberFormat(isArabic ? 'ar-MA' : 'fr-FR', { style: 'currency', currency: 'MAD' }).format(Number(x||0));
      const pInc = pct(incNow, incPrev); const pExp = pct(expNow, expPrev); const pBal = pct(balNow, balPrev);
      const num = (v) => v==null ? (isArabic ? '—' : '—') : `${(v>0?'+':'')}${v.toFixed(1)}%`;
      const reply = isArabic ?
        `مقارنة ${baseRange.label} مع الفترة السابقة:\nالدخل: ${fmt(incNow)} (${num(pInc)}) مقابل ${fmt(incPrev)}\nالمصاريف: ${fmt(expNow)} (${num(pExp)}) مقابل ${fmt(expPrev)}\nالصافي: ${fmt(balNow)} (${num(pBal)}) مقابل ${fmt(balPrev)}` :
        `Comparaison ${baseRange.label} vs période précédente:\nRevenus: ${fmt(incNow)} (${num(pInc)}) vs ${fmt(incPrev)}\nDépenses: ${fmt(expNow)} (${num(pExp)}) vs ${fmt(expPrev)}\nSolde: ${fmt(balNow)} (${num(pBal)}) vs ${fmt(balPrev)}`;
      return res.json({ reply });
    }

    // --------- Statistiques (min/max/moyenne) sur la période ---------
    const asksStats = /(stat|moyenne|min|max|pic|plus\s*haut|plus\s*bas|médiane|median)/i.test(userMessage || '');
    if (asksStats && parsedRange) {
      const series = await monthlyAgg(userId, parsedRange);
      if (!series.length) {
        const noData = /[\u0600-\u06FF]/.test(userMessage || '') ? 'لا توجد بيانات في هذه الفترة.' : 'Aucune donnée sur cette période.';
        return res.json({ reply: noData });
      }
      const pick = (arr, key, fn) => arr.reduce((best, x) => best==null || fn(x[key], best[key]) ? x : best, null);
      const sum = (arr, key) => arr.reduce((s,x)=>s+x[key],0);
      const minExp = pick(series, 'expenses', (a,b)=>a<b);
      const maxExp = pick(series, 'expenses', (a,b)=>a>b);
      const avgExp = sum(series,'expenses')/series.length;
      const minInc = pick(series, 'income', (a,b)=>a<b);
      const maxInc = pick(series, 'income', (a,b)=>a>b);
      const avgInc = sum(series,'income')/series.length;
      const isArabic = /[\u0600-\u06FF]/.test(userMessage || '');
      const fmt = (x) => new Intl.NumberFormat(isArabic ? 'ar-MA' : 'fr-FR', { style: 'currency', currency: 'MAD' }).format(Number(x||0));
      const reply = isArabic ?
        `إحصائيات للفترة (${parsedRange.label}):\nأقل مصاريف: ${minExp.month} = ${fmt(minExp.expenses)}\nأعلى مصاريف: ${maxExp.month} = ${fmt(maxExp.expenses)}\nمتوسط المصاريف: ${fmt(avgExp)}\nأقل دخل: ${minInc.month} = ${fmt(minInc.income)}\nأعلى دخل: ${maxInc.month} = ${fmt(maxInc.income)}\nمتوسط الدخل: ${fmt(avgInc)}` :
        `Statistiques pour la période (${parsedRange.label}):\nDépenses min: ${minExp.month} = ${fmt(minExp.expenses)}\nDépenses max: ${maxExp.month} = ${fmt(maxExp.expenses)}\nDépenses moyennes: ${fmt(avgExp)}\nRevenus min: ${minInc.month} = ${fmt(minInc.income)}\nRevenus max: ${maxInc.month} = ${fmt(maxInc.income)}\nRevenus moyens: ${fmt(avgInc)}`;
      return res.json({ reply });
    }

    // Fast-path: questions de date (aujourd'hui / demain)
    const lowerMsg = (userMessage || '').toString().toLowerCase();
    const asksTomorrow = /(demain|tomorrow|غد|غداً)/i.test(lowerMsg);
    const asksToday = /(aujourd'hui|aujourdhui|today|اليوم)/i.test(lowerMsg);
    const asksDate = /(quelle\s+date|date\s+de|ما\s+هو\s+تاريخ|ما\s+تاريخ)/i.test(lowerMsg);
    if ((asksTomorrow || asksToday) && asksDate) {
      const now = new Date();
      const target = new Date(now.getTime() + (asksTomorrow ? 24 : 0) * 60 * 60 * 1000);
      const isArMsg = /[\u0600-\u06FF]/.test(userMessage || '');
      const locale = isArMsg ? 'ar-MA' : 'fr-FR';
      const fmt = new Intl.DateTimeFormat(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      const dateStr = fmt.format(target);
      const reply = isArMsg
        ? (asksTomorrow ? `غداً سيكون ${dateStr}.` : `اليوم هو ${dateStr}.`)
        : (asksTomorrow ? `Demain sera le ${dateStr}.` : `Aujourd'hui nous sommes le ${dateStr}.`);
      return res.json({ reply });
    }

    // Détecter si l'utilisateur demande des conseils AVANT les fast-paths
    const asksForAdviceEarly = /(conseil|conseils|conseilles|conseiller|conseillé|conseillée|suggestion|suggestions|recommandation|recommandations|astuce|astuces|comment|faire|mieux|améliorer|optimiser|réduire|gérer|gestion|stratégie|plan|aide|guide|identifier|analyser|analyse)/i.test(userMessage || '');
    
    // LOGS DE DIAGNOSTIC COMPLETS
    console.log('\n🔍🔍🔍 DIAGNOSTIC CHATBOT - NOUVELLE REQUÊTE 🔍🔍🔍');
    console.log('  Message utilisateur:', userMessage);
    console.log('  asksForAdviceEarly détecté:', asksForAdviceEarly);
    console.log('  isDetailed (req.body.detail):', isDetailed);
    console.log('  OPENAI_API_KEY configuré:', !!OPENAI_API_KEY);
    console.log('  GOOGLE_API_KEY configuré:', !!GOOGLE_API_KEY);
    console.log('  financialContext disponible:', useCalculatedData);
    
    // Détection rapide: question sur la catégorie la plus dépensière → réponse directe SANS OpenAI
    // MAIS seulement si ce n'est PAS une demande de conseils ou d'analyse
    const msg = (userMessage || '').toString().toLowerCase();
    const isArabic = /[\u0600-\u06FF]/.test(userMessage || '');
    const asksMostExpensive = /(identifier|identifier|trouver|liste|listes|quelles|quels).*(cat[ée]gor|cat[ée]gorie).*(plus|les|plus|co[ûu]teux|co[ûu]teuses|chère|chères|dépens|dépensière)/i.test(userMessage || '')
      || /cat[ée]gorie.+(plus|la).+depens|cat[ée]gorie.+d[ée]pens|cat[ée]gorie.+(plus|la).+cher|cat[ée]gorie.+(plus|la).+co[ûu]teux/i.test(userMessage || '')
      || /cat[ée]gorie.+d[ée]pens[iî]ere/i.test(userMessage || '')
      || /most\s+expens|top\s+category/i.test(msg)
      || /أكثر\s+فئة|الأكثر\s+إنفاقاً/.test(userMessage || '');
    
    // Si c'est une demande de conseils/analyse, NE PAS utiliser le fast-path, laisser passer à l'IA
    if (asksMostExpensive && !asksForAdviceEarly && Array.isArray(expenses) && expenses.length) {
      const max = expenses.reduce((a, b) => (a.total >= b.total ? a : b));
      const name = max.category;
      const val = Number(max.total || 0).toFixed(2);
      const monthsScope = '12';
      // Utiliser effectiveExpenses pour le calcul du pourcentage
      const totalForCalc = effectiveExpenses > 0 ? effectiveExpenses : totalExpenses;
      const pct = totalForCalc > 0 ? ((max.total / totalForCalc) * 100).toFixed(0) : '0';
      const text = isArabic
        ? `أكثر فئة إنفاقاً لديك هي ${name} بمجموع ${val} MAD خلال آخر ${monthsScope} شهراً (${pct}%).`
        : `Votre catégorie la plus dépensière est ${name}, avec un total de ${val} MAD sur les ${monthsScope} derniers mois (${pct}%).`;
      return res.json({ reply: text });
    }
    
    // Si aucune dépense trouvée mais que l'utilisateur demande la catégorie la plus chère (sans demande de conseils)
    if (asksMostExpensive && !asksForAdviceEarly && (!Array.isArray(expenses) || expenses.length === 0 || effectiveExpenses === 0)) {
      const text = isArabic
        ? `عذراً، لا توجد بيانات نفقات مسجلة حالياً. يرجى إضافة بعض النفقات أولاً.`
        : `Désolé, aucune dépense n'est enregistrée actuellement. Veuillez d'abord ajouter des dépenses.`;
      return res.json({ reply: text });
    }

    // Détection rapide: toute demande avec X% → réponse CHIFFRÉE exacte SANS OpenAI
    // MAIS seulement si ce n'est PAS une demande de conseils ou d'analyse
    const percentMatch = (userMessage || '').toString().match(/(\d+(?:[\.,]\d+)?)\s*%/);
    const mentionsSavings = /(epargn|épargn|epargne|epargner|economis|saving|ادخار|توفير)/i.test(userMessage || '');
    const mentionsExpenses = /(depens|dépens|dépenses|charges|expense|مصروف|مصاريف)/i.test(userMessage || '');
    const mentionsIncome = /(revenu|revenus|salaire|income|دخل|راتب)/i.test(userMessage || '');
    const mentionsCategories = /(cat[ée]gor|par\s+cat[ée]gor|breakdown|répartition|ventilation|فئة|تصنيف)/i.test(userMessage || '');
    // CORRECTION: Ne pas intercepter si c'est une demande de conseils
    if (percentMatch && (mentionsSavings || mentionsIncome || mentionsExpenses) && !asksForAdviceEarly) {
      const p = parseFloat(percentMatch[1].replace(',', '.')) || 0;
      const baseLabel = mentionsExpenses ? 'expenses' : (mentionsIncome ? 'income' : 'income');
      // Utiliser les données effectives (financialContext ou base de données)
      const base = baseLabel === 'expenses' ? effectiveExpenses : effectiveIncome;
      
      // Vérifier que base n'est pas 0 ou NaN
      if (!base || base === 0 || isNaN(base)) {
        console.warn(`⚠️ Base de calcul invalide pour ${baseLabel}:`, base);
        const fallbackMessage = isArabic
          ? `عذراً، لم أتمكن من الوصول إلى بيانات ${baseLabel === 'expenses' ? 'المصاريف' : 'الدخل'} الخاصة بك. يرجى التحقق من إدخال البيانات.`
          : `Désolé, je n'ai pas pu accéder à vos données de ${baseLabel === 'expenses' ? 'dépenses' : 'revenus'}. Veuillez vérifier que vos données sont bien enregistrées.`;
        return res.json({ reply: fallbackMessage });
      }
      
      const cible = (base * p) / 100;
      const hebdo = cible / 4.3;
      const isAr = isArabic;
      let reply = isAr
        ? (baseLabel === 'expenses'
            ? `ادخار ${p}% من المصاريف يعادل تقريباً ${cible.toFixed(2)} MAD شهرياً (حوالي ${hebdo.toFixed(2)} MAD أسبوعياً).`
            : `ادخار ${p}% من الدخل يعادل تقريباً ${cible.toFixed(2)} MAD شهرياً (حوالي ${hebdo.toFixed(2)} MAD أسبوعياً).`)
        : (baseLabel === 'expenses'
            ? `Épargner ${p}% de vos dépenses équivaut à environ ${cible.toFixed(2)} MAD par mois (soit ~${hebdo.toFixed(2)} MAD par semaine).`
            : `Épargner ${p}% de vos revenus correspond à environ ${cible.toFixed(2)} MAD par mois (soit ~${hebdo.toFixed(2)} MAD par semaine).`);
      if (mentionsCategories && Array.isArray(expenses) && expenses.length) {
        const lines = expenses
          .sort((a,b) => (b.total||0) - (a.total||0))
          .map(e => `${e.category}: ${Number(e.total||0).toFixed(2)} MAD`);
        reply += isAr
          ? `\nتفصيل حسب الفئات:\n${lines.join('\n')}`
          : `\nDétail par catégories:\n${lines.join('\n')}`;
      }
      return res.json({ reply });
    }

    // Demande explicite des montants par catégorie (sans pourcentage)
    // MAIS seulement si ce n'est PAS une demande de conseils ou d'analyse
    if (mentionsCategories && !asksForAdviceEarly && Array.isArray(expenses) && expenses.length) {
      const lines = expenses
        .sort((a,b) => (b.total||0) - (a.total||0))
        .map(e => `${e.category}: ${Number(e.total||0).toFixed(2)} MAD`);
      const totalToShow = effectiveExpenses > 0 ? effectiveExpenses : totalExpenses;
      const reply = isArabic
        ? `تفصيل المصاريف حسب الفئات:\n${lines.join('\n')}\nالمجموع: ${totalToShow.toFixed(2)} MAD`
        : `Montants par catégorie:\n${lines.join('\n')}\nTotal: ${totalToShow.toFixed(2)} MAD`;
      return res.json({ reply });
    }

    // Détecter si l'utilisateur demande des conseils financiers (inclut les fautes d'orthographe courantes)
    // Utiliser la détection précoce si elle existe, sinon détecter maintenant
    const asksForAdvice = asksForAdviceEarly || /(conseil|conseils|conseilles|conseiller|conseillé|conseillée|suggestion|suggestions|recommandation|recommandations|astuce|astuces|comment|faire|mieux|améliorer|optimiser|réduire|gérer|gestion|stratégie|plan|aide|guide|identifier|analyser|analyse)/i.test(userMessage || '');
    
    // Si la clé OpenAI est absente, répondre avec un fallback local pour éviter les erreurs de connexion
    // MAIS seulement si ce n'est PAS une demande de conseils (car on ne peut pas donner de conseils sans IA)
    if (!OPENAI_API_KEY && !asksForAdvice) {
      const lines = (Array.isArray(expenses) ? expenses : [])
        .sort((a,b) => (b.total||0) - (a.total||0))
        .map(e => `${e.category}: ${Number(e.total||0).toFixed(2)} MAD`);
      const reply = isArabic
        ? `لا يمكن الوصول لخدمة الذكاء الاصطناعي حالياً. هذا ملخص سريع:
المصاريف حسب الفئات:
${lines.join('\n')}
إجمالي المصاريف: ${totalExpenses.toFixed(2)} MAD.
الدخل المقدر: ${baselineIncome.toFixed(2)} MAD.`
        : `Service IA indisponible pour le moment. Voici un résumé local:
Montants par catégorie:\n${lines.join('\n')}\nTotal dépenses: ${totalExpenses.toFixed(2)} MAD.\nRevenus considérés: ${baselineIncome.toFixed(2)} MAD.`;
      return res.json({ reply });
    }
    
    // Si OpenAI n'est pas configuré mais que l'utilisateur demande des conseils
    if (!OPENAI_API_KEY && asksForAdvice) {
      const reply = isArabic
        ? `عذراً، لا يمكنني تقديم نصائح مالية بدون خدمة الذكاء الاصطناعي. يرجى التحقق من إعدادات الخادم.`
        : `Désolé, je ne peux pas fournir de conseils financiers sans l'API OpenAI. Veuillez vérifier la configuration du serveur (OPENAI_API_KEY).`;
      return res.json({ reply });
    }
    
    // Construire le contexte pour GPT
    let contextBase = `Tu es un assistant financier personnel.
Consignes de rédaction:
- Ton professionnel, clair et facile à lire.
- Structure toujours la réponse avec des titres Markdown (###), des paragraphes courts (2-3 phrases), et des listes à puces pour les éléments clés.
- Utilise des retours à la ligne pour aérer.
- Lorsque des chiffres sont donnés, formate-les avec des séparateurs de milliers et l'unité MAD.
- Fournis UNIQUEMENT ce qui répond à la question et termine par un point final.

Instructions du client: ${userInstructions}

${useCalculatedData 
  ? `Données financières calculées (utilise ces valeurs EXACTES):
Revenus: ${financialContext.revenus.toFixed(2)} MAD
Dépenses: ${financialContext.depenses.toFixed(2)} MAD
Solde réel: ${financialContext.soldeReel.toFixed(2)} MAD
Réserve: ${financialContext.reserve.toFixed(2)} MAD
Budget restant: ${financialContext.budgetRestant.toFixed(2)} MAD

⚠️ IMPORTANT: Utilise UNIQUEMENT ces valeurs calculées. Les dépenses sont de ${financialContext.depenses.toFixed(2)} MAD (PAS 0 MAD).`
  : `Données utilisateur (dépenses réelles):
${expenses.length > 0 ? expenses.map(e => `${e.category}: ${e.total.toFixed(2)} MAD`).join('\n') : 'Aucune dépense enregistrée'}
Total dépenses: ${effectiveExpenses.toFixed(2)} MAD.
Revenus (base questionnaire): ${defaultIncome.toFixed(2)} MAD
Revenus supplémentaires: ${extraIncome.toFixed(2)} MAD
Revenus considérés par le chatbot: ${effectiveIncome.toFixed(2)} MAD.`}`;

    // Ajout d'un marqueur de période + garde-fou contre l'extrapolation
    if (period === '12m') {
      contextBase += `

Période: 12 derniers mois (annuel).
⚠️ N'extrapole PAS à partir d'un montant mensuel. Utilise UNIQUEMENT les totaux issus des transactions sur 12 mois.
Références rapides: Total dépenses 12m = ${totalExpensesFromTx.toFixed(2)} MAD; Total revenus 12m = ${txIncome.toFixed(2)} MAD; Moyennes mensuelles ≈ dépenses ${(totalExpensesFromTx/12).toFixed(2)} MAD, revenus ${(txIncome/12).toFixed(2)} MAD.`;
    }

    // Si l'utilisateur demande des conseils ou d'identifier des catégories, adapter le contexte
    const asksToIdentifyCategories = /(identifier|identifier|trouver|liste|listes|quelles|quels).*(cat[ée]gor|cat[ée]gorie|dépens|dépenses)/i.test(userMessage || '');
    
    if (asksForAdvice) {
      contextBase += `\n\n⚠️⚠️⚠️ TRÈS IMPORTANT - DEMANDE DE CONSEILS FINANCIERS ⚠️⚠️⚠️

L'utilisateur demande explicitement des conseils financiers. Tu DOIS absolument fournir:

1. ANALYSE COMPLÈTE de sa situation:
   - Analyser ses revenus (${useCalculatedData ? financialContext.revenus.toFixed(2) : effectiveIncome.toFixed(2)} MAD)
   - Analyser ses dépenses (${useCalculatedData ? financialContext.depenses.toFixed(2) : effectiveExpenses.toFixed(2)} MAD)
   - Analyser son solde réel (${useCalculatedData ? financialContext.soldeReel.toFixed(2) : (effectiveIncome - effectiveExpenses).toFixed(2)} MAD)
   - Identifier les points forts et faibles de sa situation

2. RECOMMANDATIONS PRATIQUES ET ACTIONNABLES:
   - Au moins 3-5 conseils concrets pour optimiser son budget
   - Des stratégies spécifiques basées sur ses données réelles
   - Des suggestions d'actions immédiates qu'il peut prendre

3. STRUCTURE DE RÉPONSE:
   - Utilise des titres Markdown (###) pour organiser la réponse
   - Utilise des listes à puces pour les conseils
   - Sois détaillé et complet (minimum 200 mots)

🚫 INTERDICTIONS ABSOLUES:
- NE réponds PAS seulement avec "Total dépenses: X MAD"
- NE donnes PAS juste un chiffre sans explication
- NE termines PAS sans donner au moins 3 conseils pratiques

✅ EXEMPLE DE BONNE RÉPONSE:
### Analyse de votre situation financière
[Analyse détaillée avec revenus, dépenses, solde]

### Recommandations pour optimiser votre budget
- [Conseil 1 concret et actionnable]
- [Conseil 2 concret et actionnable]
- [Conseil 3 concret et actionnable]

### Actions immédiates
[Actions spécifiques à mettre en place]`;
    } else if (asksToIdentifyCategories) {
      contextBase += `\n\n⚠️ IMPORTANT: L'utilisateur demande d'identifier les catégories de dépenses les plus coûteuses.

Tu DOIS:
1. Lister TOUTES les catégories de dépenses par ordre décroissant (de la plus coûteuse à la moins coûteuse)
2. Pour chaque catégorie, indiquer le montant total et le pourcentage par rapport au total
3. Utiliser une structure claire avec des titres et des listes
4. NE PAS répondre seulement avec "Total dépenses: X MAD"

Structure de réponse attendue:
### Catégories de dépenses les plus coûteuses
1. [Catégorie 1]: [Montant] MAD ([%]% du total)
2. [Catégorie 2]: [Montant] MAD ([%]% du total)
3. [Catégorie 3]: [Montant] MAD ([%]% du total)
...`;
    }
    
    // Ajouter info de période si un range est détecté
    let context = contextBase;
    if (parsedRange) {
      context += `\n\nPériode demandée: du ${formatYMD(parsedRange.from)} au ${formatYMD(parsedRange.to)} (${parsedRange.label}).\nUtilise UNIQUEMENT les données de cette période, sans extrapolation.`;
    } else if (period === '12m') {
      context += `\n\nPériode: 12 derniers mois.`;
    }

    context = isDetailed && !asksForAdvice
      ? contextBase + `\n\nMode détaillé: Développe la réponse en restant strictement sur la question posée, en 2 à 4 paragraphes maximum (phrases complètes), sans puces, sans listes d'actions ni conseils d'action. Pas de titres, pas de sections 'Actions/Conseils'.`
      : context;

    // LOGS AVANT APPEL IA
    console.log('  asksForAdvice final:', asksForAdvice);
    console.log('  asksToIdentifyCategories:', asksToIdentifyCategories);
    console.log('  Mode détaillé activé:', isDetailed && !asksForAdvice);
    console.log('  Longueur du contexte:', context.length, 'caractères');
    
    // Appel IA: forcer l'utilisation de Gemini si disponible, sinon reformulation polie
    let botReply = '';
    let finishReason = undefined;
    if (gemini) {
      try {
        console.log('  🤖 Tentative avec Gemini...');
        const model = gemini.getGenerativeModel({ model: 'gemini-1.5-pro' });
        const prompt = `${context}\n\nUtilisateur: ${userMessage}`;
        const result = await model.generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] });
        botReply = result?.response?.text?.() || '';
        console.log('  ✅ Réponse Gemini reçue:', botReply ? botReply.substring(0, 100) + '...' : 'VIDE');
      } catch (e) {
        console.error('  ❌ Erreur Gemini:', e.message);
        if (e.response) {
          console.error('    Status:', e.response.status);
          console.error('    Data:', e.response.data);
        }
        botReply = '';
      }
    }

    if (!botReply && OPENAI_API_KEY) {
      try {
        console.log('  🤖 Tentative avec OpenAI...');
        const aiResponse = await axios.post(
          'https://api.openai.com/v1/chat/completions',
          {
            model: 'gpt-4o-mini',
            messages: [
              { role: 'system', content: context },
              { role: 'user', content: userMessage }
            ],
            temperature: asksForAdvice ? 0.7 : 0.3,
            max_tokens: asksForAdvice ? 800 : 400
          },
          {
            headers: {
              Authorization: `Bearer ${OPENAI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            timeout: 30000 // 30 secondes de timeout
          }
        );
        botReply = aiResponse.data.choices?.[0]?.message?.content || '';
        finishReason = aiResponse.data.choices?.[0]?.finish_reason;
        console.log('  ✅ Réponse OpenAI reçue:', botReply ? botReply.substring(0, 150) + '...' : 'VIDE');
        console.log('  Finish reason:', finishReason);
        if (finishReason === 'length') {
          console.warn('  ⚠️  Réponse tronquée (max_tokens atteint)');
        }
      } catch (e) {
        console.error('  ❌ Erreur OpenAI:', e.message);
        if (e.response) {
          console.error('    Status:', e.response.status);
          console.error('    Data:', JSON.stringify(e.response.data, null, 2));
        }
        if (e.code === 'ECONNABORTED') {
          console.error('    ⚠️  Timeout - La requête a pris trop de temps');
        }
        botReply = '';
      }
    } else if (!OPENAI_API_KEY && !gemini) {
      console.warn('  ⚠️  Aucune API IA configurée!');
    }

    // LOGS FINAUX
    console.log('  📤 Réponse finale:', botReply ? botReply.substring(0, 150) + '...' : 'VIDE');
    console.log('  Longueur réponse:', botReply ? botReply.length : 0, 'caractères');
    console.log('🔍🔍🔍 FIN DIAGNOSTIC 🔍🔍🔍\n');
    
    if (!botReply.trim()) {
      console.warn('  ⚠️  PROBLÈME: Aucune réponse générée par l\'IA!');
      console.warn('  Causes possibles:');
      console.warn('    - OpenAI/Gemini non configuré');
      console.warn('    - Erreur API (vérifier les logs ci-dessus)');
      console.warn('    - Timeout de la requête');
      const clarify = /[\u0600-\u06FF]/.test(userMessage || '')
        ? 'لم أفهم السؤال جيداً، هل يمكنك إعادة صياغته؟'
        : 'Je n’ai pas bien compris la question, pouvez-vous la reformuler ?';
      return res.json({ reply: clarify });
    }

    // VÉRIFICATION FINALE: Si c'est une demande de conseils mais que la réponse est trop courte ou ne contient que "Total dépenses"
    if (asksForAdvice && botReply.trim()) {
      const replyLower = botReply.toLowerCase();
      const isOnlyTotal = /^(total\s*d[ée]penses?|إجمالي\s*المصاريف)[:\s]*[\d\s,\.]+/i.test(botReply.trim());
      if (isOnlyTotal || (botReply.length < 50 && !replyLower.includes('conseil') && !replyLower.includes('recommandation') && !replyLower.includes('suggestion'))) {
        console.warn('  ⚠️  PROBLÈME: Réponse trop courte ou seulement le total pour une demande de conseils!');
        console.warn('  Réponse reçue:', botReply.substring(0, 100));
        // Ne pas retourner cette réponse, laisser l'utilisateur savoir qu'il y a un problème
        const clarify = /[\u0600-\u06FF]/.test(userMessage || '')
          ? 'عذراً، لم أتمكن من توليد نصيحة مفصلة. يرجى المحاولة مرة أخرى أو إعادة صياغة السؤال.'
          : 'Désolé, je n\'ai pas pu générer de conseils détaillés. Veuillez réessayer ou reformuler votre question.';
        return res.json({ reply: clarify });
      }
    }

    return res.json({ reply: botReply });

  } catch (error) {
    console.error("Erreur chatbot financier:", error);
    const isArabic = /[\u0600-\u06FF]/.test((req.body && req.body.message) || '');
    const clarify = isArabic
      ? 'لم أفهم السؤال جيداً، هل يمكنك إعادة صياغته؟'
      : 'Je n’ai pas bien compris la question, pouvez-vous la reformuler ?';
    return res.json({ reply: clarify });
  }
});

// Endpoint pour sauvegarder l'historique des conversations
router.post('/chat_history', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const { sender, message, created_at } = req.body;
    
    const query = `
      INSERT INTO chatbot_history (utilisateur_id, sender, message, created_at) 
      VALUES (?, ?, ?, ?)
    `;
    
    await db.execute(query, [userId, sender, message, created_at]);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur lors de la sauvegarde de l\'historique:', error);
    res.status(500).json({ message: 'Erreur lors de la sauvegarde de l\'historique' });
  }
});

// Endpoint pour charger l'historique des conversations
router.get('/chat_history', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const query = `
      SELECT id, sender, message, created_at 
      FROM chatbot_history 
      WHERE utilisateur_id = ? 
      ORDER BY created_at ASC
    `;
    const result = await db.execute(query, [userId]);
    const rows = Array.isArray(result) && Array.isArray(result[0]) ? result[0] : (Array.isArray(result) ? result : []);
    res.json(rows || []);
  } catch (error) {
    console.error('Erreur lors du chargement de l\'historique:', error);
    res.status(500).json({ message: 'Erreur lors du chargement de l\'historique' });
  }
});

// Endpoint pour effacer l'historique des conversations de l'utilisateur
router.delete('/chat_history', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const del = `DELETE FROM chatbot_history WHERE utilisateur_id = ?`;
    await db.execute(del, [userId]);
    res.json({ success: true });
  } catch (error) {
    console.error('Erreur lors de l\'effacement de l\'historique:', error);
    res.status(500).json({ message: 'Erreur lors de l\'effacement de l\'historique' });
  }
});

 

module.exports = router;
