 const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth');

router.use(auth);

// Retourner le dernier questionnaire de l'utilisateur avec totaux calculés
router.get('/overview', (req, res) => {
  const utilisateur_id = req.user.id;
  const q = `SELECT * FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`;
  db.query(q, [utilisateur_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!rows || rows.length === 0) return res.json(null);
    const r = rows[0];
    // Parse rapport si présent
    let rapport = null;
    try { rapport = r.rapport_json ? JSON.parse(r.rapport_json) : null; } catch {}
    // Parser les catégories personnalisées
    let categoriesPersonnalisees = {};
    try {
      categoriesPersonnalisees = r.categories_personnalisees ? JSON.parse(r.categories_personnalisees) : {};
      console.log(' Catégories personnalisées parsées:', categoriesPersonnalisees);
    } catch (e) {
      console.error('Erreur parsing catégories personnalisées:', e);
      categoriesPersonnalisees = {};
    }

    // Préparer période courante et reports (carryovers) à déduire
    const now = new Date();
    const yyyyMmNow = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    // Récupérer le solde réel basé sur les transactions ET la réserve engagée dans les objectifs actifs
    const balanceQuery = 'SELECT COALESCE(SUM(amount), 0) AS real_balance FROM transactions WHERE utilisateur_id = ?';
    const reserveUsedQuery = `SELECT COALESCE(SUM(reserved_amount_used), 0) AS reserved_used
                              FROM financial_goals
                              WHERE utilisateur_id = ? AND status = 'active'`;
    db.query(balanceQuery, [utilisateur_id], (errBalance, balanceRows) => {
      if (errBalance) {
        console.error(' Erreur récupération solde réel:', errBalance);
        return res.status(500).json({ error: errBalance.message });
      }
      const realBalance = Number(balanceRows[0]?.real_balance || 0);

      db.query(reserveUsedQuery, [utilisateur_id], (errRes, reserveRows) => {
        if (errRes) {
          console.error(' Erreur récupération réserve engagée:', errRes);
          return res.status(500).json({ error: errRes.message });
        }
        const reserveUsed = Number(reserveRows[0]?.reserved_used || 0);
        const reserveRaw = Number(r.reserve) || 0;
        const reserveAfterGoals = Math.max(0, reserveRaw - reserveUsed);

        // Charger les reports à déduire pour le mois courant
        const carrySql = `SELECT category, carryover_amount FROM budget_carryovers WHERE utilisateur_id = ? AND month = ?`;
        db.query(carrySql, [utilisateur_id, yyyyMmNow], (cErr, cRows) => {
          const carryMap = new Map();
          if (!cErr && Array.isArray(cRows)) {
            cRows.forEach(rw => {
              const key = String(rw.category || '').toLowerCase();
              const amt = Number(rw.carryover_amount || 0);
              if (amt > 0) carryMap.set(key, amt);
            });
          }

          // Préparer budgets RAW (avant déduction des reports)
          const rawBudgets = {
            loyer: Number(r.loyer) || 0,
            electricite: Number(r.electricite) || 0,
            eau: Number(r.eau) || 0,
            internet: Number(r.internet) || 0,
            nourriture: Number(r.nourriture) || 0,
            transport: Number(r.transport) || 0,
            loisirs: Number(r.loisirs) || 0,
            sante: Number(r.sante) || 0
          };
          const rawCustom = categoriesPersonnalisees || {};

          // Déduire les reports des budgets (budgets nets)
          const adj = (key, val) => Math.max(0, (Number(val) || 0) - (carryMap.get(String(key).toLowerCase()) || 0));

          res.json({
            total_revenus: Number(r.total_revenus) || 0,
            total_depenses: Number(r.total_depenses) || 0,
            capacite_epargne: Number(r.capacite_epargne) || 0,
            prochain_suivi: r.prochain_suivi || null,
            // Revenus individuels du questionnaire
            revenus_mensuels: Number(r.revenus_mensuels) || 0,
            revenu_supplementaire: Number(r.revenu_supplementaire) || 0,
            reserve: reserveRaw,
            reserve_used_in_goals: reserveUsed,
            reserve_after_goals: reserveAfterGoals,
            // Solde réel basé sur les transactions (pour synchronisation)
            real_balance_from_transactions: realBalance,
            // Retourner les dépenses directement à la racine
            loyer: adj('loyer', r.loyer),
            electricite: adj('electricite', r.electricite),
            eau: adj('eau', r.eau),
            internet: adj('internet', r.internet),
            nourriture: adj('nourriture', r.nourriture),
            transport: adj('transport', r.transport),
            loisirs: adj('loisirs', r.loisirs),
            sante: adj('sante', r.sante),
            // Catégories personnalisées
            categories_personnalisees: Object.fromEntries(Object.entries(categoriesPersonnalisees).map(([k,v]) => [k, adj(k, v)])),
            carryovers: Object.fromEntries(Array.from(carryMap.entries())),
            // Budgets RAW (sans déduction), pour affichage exact des montants saisis
            budgets_raw: rawBudgets,
            categories_personnalisees_raw: rawCustom,
            // Garder aussi l'ancien format pour compatibilité
            categories: {
              loyer: adj('loyer', r.loyer),
              electricite: adj('electricite', r.electricite),
              eau: adj('eau', r.eau),
              internet: adj('internet', r.internet),
              nourriture: adj('nourriture', r.nourriture),
              transport: adj('transport', r.transport),
              loisirs: adj('loisirs', r.loisirs),
              sante: adj('sante', r.sante),
              ...Object.fromEntries(Object.entries(categoriesPersonnalisees).map(([k,v]) => [k, adj(k, v)]))
            },
            rapport
          });
        });
      });
    });
  });
});

// Route pour mettre à jour les dépenses
router.put('/update-expenses', (req, res) => {
  console.log('🔍 update-expenses (overview) appelé avec:', req.body);
  const utilisateur_id = req.user.id;
  
  // Extraire les catégories prédéfinies
  const {
    loyer, electricite, eau, internet, nourriture, transport, loisirs, sante,
    ...customCategories
  } = req.body;

  console.log('🔍 Catégories personnalisées reçues:', customCategories);

  // Calculer le total des dépenses (incluant les catégories personnalisées)
  const predefinedTotal = (Number(loyer) || 0) + (Number(electricite) || 0) + 
                         (Number(eau) || 0) + (Number(internet) || 0) + 
                         (Number(nourriture) || 0) + (Number(transport) || 0) + 
                         (Number(loisirs) || 0) + (Number(sante) || 0);
  
  const customTotal = Object.values(customCategories).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const total_depenses = predefinedTotal + customTotal;

  console.log('🔍 Calculs:', {
    predefinedTotal, customTotal, total_depenses,
    customCategories
  });

  // Récupérer le dernier questionnaire pour obtenir TOUS les revenus, la réserve et les catégories personnalisées existantes
  const getLastQuestionnaire = `SELECT total_revenus, revenus_mensuels, revenu_supplementaire, reserve, categories_personnalisees FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`;
  
  db.query(getLastQuestionnaire, [utilisateur_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const total_revenus = rows.length > 0 ? Number(rows[0].total_revenus) || 0 : 0;
    const revenus_mensuels = rows.length > 0 ? Number(rows[0].revenus_mensuels) || 0 : 0;
    const revenu_supplementaire = rows.length > 0 ? Number(rows[0].revenu_supplementaire) || 0 : 0;
    const reserve = rows.length > 0 ? Number(rows[0].reserve) || 0 : 0;
    const capacite_epargne = total_revenus - total_depenses;

    // RECONSTRUIRE les catégories personnalisées à partir de la requête uniquement
    // Objectif: supprimer celles absentes ou avec valeur <= 0
    const updatedCustomCategories = {};
    for (const [key, val] of Object.entries(customCategories)) {
      const numVal = Number(val);
      // Conserver les catégories explicitement envoyées, même si la valeur est 0
      if (!Number.isNaN(numVal) && numVal >= 0) {
        updatedCustomCategories[key] = numVal;
      }
    }
    const categories_personnalisees_json = JSON.stringify(updatedCustomCategories);

    console.log('🔍 Catégories personnalisées reconstruites:', updatedCustomCategories);

    // Créer un nouveau questionnaire avec les dépenses mises à jour ET en préservant les revenus et la réserve
    const insertQuery = `
      INSERT INTO questionnaire (
        utilisateur_id, total_revenus, total_depenses, capacite_epargne,
        revenus_mensuels, revenu_supplementaire, reserve,
        loyer, electricite, eau, internet, nourriture, transport, loisirs, sante,
        a_credit, montant_credit, categories_personnalisees
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
    `;

    const values = [
      utilisateur_id, total_revenus, total_depenses, capacite_epargne,
      revenus_mensuels, revenu_supplementaire, reserve,
      Number(loyer) || 0, Number(electricite) || 0, Number(eau) || 0,
      Number(internet) || 0, Number(nourriture) || 0, Number(transport) || 0,
      Number(loisirs) || 0, Number(sante) || 0,
      categories_personnalisees_json
    ];

    db.query(insertQuery, values, (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      
      console.log('✅ Dépenses mises à jour avec succès');
      res.json({
        message: 'Dépenses mises à jour avec succès',
        id: result.insertId,
        total_depenses,
        capacite_epargne,
        categories_personnalisees: updatedCustomCategories
      });
    });
  });
});

// Route pour mettre à jour les revenus
router.put('/update-income', (req, res) => {
  console.log('🔍 update-income appelé avec:', req.body);
  const utilisateur_id = req.user.id;
  const { total_revenus } = req.body;

  if (total_revenus === undefined) {
    return res.status(400).json({ error: 'Champ total_revenus requis' });
  }

  // Récupérer le dernier questionnaire pour obtenir les dépenses actuelles
  const getLastQuestionnaire = `SELECT total_depenses FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`;
  
  db.query(getLastQuestionnaire, [utilisateur_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    
    const total_depenses = rows.length > 0 ? Number(rows[0].total_depenses) || 0 : 0;
    const capacite_epargne = Number(total_revenus) - total_depenses;

    // Créer un nouveau questionnaire avec les revenus mis à jour
    const insertQuery = `
      INSERT INTO questionnaire (
        utilisateur_id, total_revenus, total_depenses, capacite_epargne,
        loyer, electricite, eau, internet, nourriture, transport, loisirs, sante,
        a_credit, montant_credit, categories_personnalisees
      ) VALUES (?, ?, ?, ?, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, '{}')
    `;

    const values = [
      utilisateur_id, 
      Number(total_revenus), 
      total_depenses, 
      capacite_epargne
    ];

    db.query(insertQuery, values, (err, result) => {
      if (err) return res.status(500).json({ error: err.message });
      
      console.log('✅ Revenus mis à jour avec succès');
      res.json({
        message: 'Revenus mis à jour avec succès',
        id: result.insertId,
        total_revenus: Number(total_revenus),
        total_depenses,
        capacite_epargne
      });
    });
  });
});

module.exports = router;


