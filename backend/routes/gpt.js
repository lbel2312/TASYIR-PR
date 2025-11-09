const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const db = require('../models/database');
const auth = require('../middleware/auth');
require('dotenv').config();

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

function queryAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.query(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

router.post('/', auth, async (req, res) => {
  try {
    const { message } = req.body || {};
    if (!message || typeof message !== 'string' || message.length > 1000) {
      return res.status(400).json({ error: 'Message invalide' });
    }
    const userId = req.user.id;

    const normalize = (s='') => s.toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const nmsg = normalize(message);
    const smallTalkRe = /\b(merci|thank\s*you|thanks|salut|bonjour|bonsoir|hello|hi|au\s*revoir|good\s*bye|goodbye|bye|\bby\b|ciao|bonne\s*journee|bonne\s*journee|bonne\s*soiree|a\s*bientot|a\s*plus|see\s*you)\b|شكرا|شكراً|مرحبا|السلام\s*عليكم|اهلا|مع\s*السلامة|الى\s*اللقاء/i;
    if (smallTalkRe.test(nmsg) || smallTalkRe.test(message)) {
      const completion = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: "Tu es un assistant poli. Réponds très brièvement et de manière naturelle aux salutations/ remerciements/ au revoir, sans aucun conseil financier ni contenu supplémentaire." },
          { role: 'user', content: message }
        ],
        temperature: 0.2,
        max_tokens: 40
      });
      const reply = completion.choices?.[0]?.message?.content || 'Merci !';
      return res.json({ response: reply });
    }

    const matchPercent = String(message).match(/(\d{1,3})(?:\s*)%/);
    const matchNumber = String(message).match(/(\d{1,3})(?!\s*%)/);
    const reductionPercent = matchPercent ? parseFloat(matchPercent[1]) : (matchNumber ? parseFloat(matchNumber[1]) : null);

    const expensesRows = await queryAsync(
      `SELECT category, SUM(amount) AS total
       FROM transactions
       WHERE utilisateur_id = ? AND type = 'expense' AND date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)
       GROUP BY category
       ORDER BY total DESC`,
      [userId]
    );

    const incomeExpense = await queryAsync(
      `SELECT 
         SUM(CASE WHEN type='income' THEN amount ELSE 0 END) AS total_income,
         SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS total_expenses
       FROM transactions
       WHERE utilisateur_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL 12 MONTH)`,
      [userId]
    );

    const goals = await queryAsync(
      `SELECT title, monthly_savings, status FROM financial_goals WHERE utilisateur_id = ? AND status = 'active'`,
      [userId]
    ).catch(() => []);

    // Totaux sur 12 mois (utilisés dans plusieurs branches)
    const totalExpenses = (incomeExpense?.[0]?.total_expenses !== undefined)
      ? Number(incomeExpense[0].total_expenses)
      : (expensesRows || []).reduce((s, r) => s + Number(r.total || r.amount || 0), 0);
    const totalIncome = Number(incomeExpense?.[0]?.total_income || 0);

    // Agrégats du MOIS COURANT pour le raisonnement contextuel
    const monthlyByCategory = await queryAsync(
      `SELECT category, SUM(amount) AS total_expenses
       FROM transactions
       WHERE utilisateur_id = ? AND type='expense'
         AND DATE_FORMAT(date, '%Y-%m') = DATE_FORMAT(CURDATE(), '%Y-%m')
       GROUP BY category
       ORDER BY total_expenses DESC`,
      [userId]
    );
    const monthlyTotalExpenses = monthlyByCategory.reduce((s,r)=> s + Number(r.total_expenses || 0), 0);

    // Revenus et réserve depuis le dernier questionnaire (overview allégé)
    const qr = await queryAsync(
      `SELECT total_revenus, reserve FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`,
      [userId]
    ).catch(() => []);
    const latestOverview = qr?.[0] || {};
    const currentMonthlyIncome = Number(latestOverview.total_revenus || 0);
    const currentReserve = Number(latestOverview.reserve || 0);
    const capacityMonthly = currentMonthlyIncome - monthlyTotalExpenses + currentReserve; // capacité mensuelle actuelle

    if (!expensesRows || expensesRows.length === 0) {
      return res.json({ response: "Je n'ai trouvé aucune dépense sur les 12 derniers mois pour générer une réponse fiable.", totalExpenses, totalIncome });
    }

    // Gestion des questions simples de données (fallback rapide)
    const isDataQuestion = /(catégorie|plus|chère|dépensière|expensive|most|combien|total|montant|revenus|revenu|income|إجمالي|مبلغ|كم|أكثر|فئة|إنفاق|إيرادات|دخل)/i.test(message);
    
    if (isDataQuestion) {
      // Question sur la catégorie la plus chère
      if (/(catégorie|plus|chère|دépensière|expensive|most|أكثر|فئة|إنفاق)/i.test(message)) {
        const topCategory = expensesRows[0]; // Déjà trié par total DESC
        const response = `Votre catégorie la plus dépensière est "${topCategory.category}" avec un total de ${Number(topCategory.total).toFixed(2)} MAD.`;
        return res.json({ response, totalExpenses, totalIncome });
      }
      
      // Question sur le total des dépenses
      if (/(combien|total|dépensé|montant|إجمالي|مبلغ|كم)/i.test(message)) {
        const response = `Votre total de dépenses: ${totalExpenses.toFixed(2)} MAD.`;
        return res.json({ response, totalExpenses, totalIncome });
      }
      
      // Question sur le total des revenus
      if (/(revenus|revenu|income|إيرادات|دخل)/i.test(message)) {
        const response = `Votre total de revenus: ${totalIncome.toFixed(2)} MAD.`;
        return res.json({ response, totalExpenses, totalIncome });
      }
    }

    const topCats = expensesRows.slice(0, 5);
    const activeGoals = (goals || []).filter(g => (g.status || 'active') === 'active');
    const goalsMonthly = activeGoals.reduce((s,g)=> s + Number(g.monthly_savings || 0), 0);

    let categoryReductions = [];
    if (reductionPercent && isFinite(reductionPercent) && reductionPercent > 0) {
      categoryReductions = expensesRows.map(r => ({
        category: r.category,
        total: Number(r.total || 0),
        reduction: Number(r.total || 0) * (reductionPercent/100)
      }));
    }

    const categoriesText = topCats.map(r => `${r.category}: ${Number(r.total).toFixed(2)} MAD`).join(', ');
    const reductionText = categoryReductions.slice(0,5).map(r => `- ${r.category}: ~${r.reduction.toFixed(2)} MAD`).join('\n');

    const wantsEstimate = /\b(estimation|estime|prévision|prévisions|projection|prévoir|prédire)\b/i.test(nmsg) || /\b(annee prochaine|l'annee prochaine|l annee prochaine|12\s*mois|prochaine annee|l'an prochain|lan prochain)\b/i.test(nmsg);
    const wantsAdvice = /\b(conseil|recommandation|réduire|reduire|économies|economies|optimiser|baisser)\b/i.test(nmsg) || !!reductionPercent;

    // Détection d'objectif d'épargne simple (montant + durée)
    const matchAmount = String(message).match(/(\d+[\s\u00A0\u202F]*\d*(?:[\.,]\d+)*)/);
    const matchHorizon = String(message).match(/(\d+)\s*(mois|month|months|mois\.|an|ans|année|années|year|years)/i);
    const targetAmount = matchAmount ? Number(String(matchAmount[1]).replace(/[\s\u00A0\u202F]/g,'').replace(',','.')) : 0;
    let targetMonths = 0;
    if (matchHorizon) {
      const n = Number(matchHorizon[1])||0; const u=(matchHorizon[2]||'').toLowerCase();
      targetMonths = (u.startsWith('an')||u.startsWith('ann')||u.startsWith('year')) ? n*12 : n;
    }
    const needMonthly = (targetAmount>0 && targetMonths>0) ? (targetAmount/targetMonths) : 0;
    const feasible = needMonthly>0 ? (capacityMonthly >= needMonthly) : null;

    let context;
    let system;
    if (wantsEstimate && !wantsAdvice) {
      context = `
Vous êtes un assistant financier qui répond en français, de façon concise et factuelle.
Données (12 derniers mois):
- Dépenses totales: ${totalExpenses.toFixed(2)} MAD
- Principales catégories: ${categoriesText}

Données du mois courant:
- Dépenses ce mois: ${monthlyTotalExpenses.toFixed(2)} MAD
- Capacité mensuelle actuelle (revenus du questionnaire - dépenses mois + réserve): ${capacityMonthly.toFixed(2)} MAD
Question utilisateur: "${message}"

Tâche: Donnez UNIQUEMENT une estimation des dépenses pour l'année prochaine basée sur l'historique récent. Indiquez le total estimé et, si pertinent, une ventilation par grandes catégories. N'ajoutez AUCUN conseil, AUCUNE action, ni texte superflu.
`;
      system = 'Assistant financier: donner seulement une estimation chiffrée, sans conseils.';
    } else {
      context = `
Vous êtes un assistant financier qui répond en français, de façon concise et actionnable.
Données (12 derniers mois):
- Revenus: ${totalIncome.toFixed(2)} MAD
- Dépenses: ${totalExpenses.toFixed(2)} MAD
- Principales catégories de dépenses: ${categoriesText}
- Objectifs actifs: ${activeGoals.length} (épargne mensuelle totale: ${goalsMonthly.toFixed(2)} MAD)

Données du mois courant:
- Dépenses ce mois: ${monthlyTotalExpenses.toFixed(2)} MAD
- Revenus questionnaire (dernier): ${currentMonthlyIncome.toFixed(2)} MAD
- Réserve: ${currentReserve.toFixed(2)} MAD
- Capacité mensuelle actuelle: ${capacityMonthly.toFixed(2)} MAD
Question utilisateur: "${message}"
${reductionPercent ? `Cible de réduction demandée: ${reductionPercent}% du total des dépenses.` : ''}
${reductionText ? `Réductions par catégorie proposées:\n${reductionText}` : ''}
${needMonthly>0 ? `\nRésumé calculé (NE PAS MODIFIER LES CHIFFRES):\n- Objectif d'épargne: ${targetAmount.toFixed(2)} MAD sur ${targetMonths} mois\n- Besoin mensuel: ${needMonthly.toFixed(2)} MAD\n- Capacité mensuelle actuelle: ${capacityMonthly.toFixed(2)} MAD\n- Faisabilité: ${feasible ? 'possible' : 'insuffisante'}\n` : ''}

Contraintes de réponse:
- S'appuyer uniquement sur ces données.
- Si une estimation est faite, préciser qu'elle est basée sur l'historique récent.
- Proposer 2–4 actions concrètes, surtout sur dépenses variables (ex: loisirs, alimentation).
${needMonthly>0 ? `- Si faisable: indiquer qu'elle l'est et préciser mensualité et hebdomadaire (~/4.3).\n- Si insuffisant: suggérer des pistes concrètes de réduction (2–3 catégories) et/ou allonger la durée.\n` : ''}`;
      system = 'Assistant financier spécialisé en budget personnel. Réponses concises, chiffrées, et pragmatiques.';
    }

    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: context }
      ],
      temperature: wantsEstimate && !wantsAdvice ? 0.2 : 0.3,
      max_tokens: wantsEstimate && !wantsAdvice ? 220 : 400
    });

    const reply = completion.choices?.[0]?.message?.content || "Je n’ai pas pu générer de réponse pour le moment.";

    res.json({
      response: reply,
      totalIncome,
      totalExpenses,
      reductionPercent: reductionPercent || 0,
      reductions: categoryReductions
    });
  } catch (error) {
    console.error('Erreur GPT:', error?.message || error);
    res.status(500).json({ error: "Erreur lors de la génération de la réponse GPT." });
  }
});

module.exports = router;
