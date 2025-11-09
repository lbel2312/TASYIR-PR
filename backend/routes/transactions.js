const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth');

// Toutes les routes nécessitent un token
router.use(auth);

// Ajouter une transaction
router.post('/', (req, res) => {
  const utilisateur_id = req.user.id;
  const { description, amount, type, category, date } = req.body;
  
  console.log('🔍 Données reçues pour transaction:', { description, amount, type, category, date });
  
  // Validation améliorée
  if (amount === undefined || amount === null || amount === '') {
    console.log('❌ Montant manquant:', amount);
    return res.status(400).json({ error: 'Le montant est requis' });
  }
  // Assainir le montant pour accepter : espaces, espaces insécables, virgules décimales, symbole de devise
  let cleanedAmount = amount;
  if (typeof cleanedAmount === 'string') {
    cleanedAmount = cleanedAmount
      .replace(/[\s\u00A0\u202F]/g, '')  // espaces, NBSP, NNBSP
      .replace(',', '.')                   // virgule -> point
      .replace(/[A-Za-z]+/g, '');          // supprimer lettres (ex: MAD)
    // Si plusieurs points existent (ex: '3.000.50' après remplacement),
    // garder uniquement le dernier comme séparateur décimal
    if ((cleanedAmount.match(/\./g) || []).length > 1) {
      const parts = cleanedAmount.split('.');
      const last = parts.pop();
      cleanedAmount = parts.join('') + '.' + last;
    }
  }
  const numericAmount = Number(cleanedAmount);
  console.log('🔍 Conversion du montant:', { original: amount, cleaned: cleanedAmount, converted: numericAmount, isNaN: isNaN(numericAmount) });
  
  if (isNaN(numericAmount)) {
    console.log('❌ Montant non numérique:', amount);
    return res.status(400).json({ error: 'Le montant doit être un nombre valide' });
  }
  
  if (numericAmount <= 0) {
    console.log('❌ Montant non positif:', numericAmount);
    return res.status(400).json({ error: 'Le montant doit être supérieur à 0' });
  }
  
  if (numericAmount > 10000000) {
    console.log('❌ Montant trop élevé:', numericAmount);
    return res.status(400).json({ error: 'Le montant ne peut pas dépasser 10.000.000 MAD' });
  }
  
  if (!type || !category) {
    return res.status(400).json({ error: 'Le type et la catégorie sont requis' });
  }
  
  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ error: 'Le type doit être "income" ou "expense"' });
  }
  
  console.log('✅ Validation réussie, montant:', numericAmount);
  
  const query = `INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                 VALUES (?, ?, ?, ?, ?, ?)`;
  db.query(query, [utilisateur_id, description || '', numericAmount, type, category, date || new Date()], (err, result) => {
    if (err) {
      console.error('❌ Erreur base de données:', err);
      return res.status(500).json({ error: err.message });
    }
    console.log('✅ Transaction créée avec succès, ID:', result.insertId);

    // === Gestion du dépassement et report au mois suivant (carryover) ===
    // Appliquer uniquement pour les dépenses
    if (type === 'expense') {
      try {
        const txDate = date ? new Date(date) : new Date();
        const monthStart = new Date(txDate.getFullYear(), txDate.getMonth(), 1);
        const nextMonth = new Date(txDate.getFullYear(), txDate.getMonth() + 1, 1);
        const yyyyMmNext = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;

        // 1) S'assurer de l'existence de la table de reports
        const createTableSql = `
          CREATE TABLE IF NOT EXISTS budget_carryovers (
            id INT AUTO_INCREMENT PRIMARY KEY,
            utilisateur_id INT NOT NULL,
            category VARCHAR(255) NOT NULL,
            month CHAR(7) NOT NULL,
            carryover_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
            UNIQUE KEY uniq_user_cat_month (utilisateur_id, category, month)
          ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        `;
        db.query(createTableSql, [], (ctErr) => {
          if (ctErr) {
            console.warn('⚠️ Impossible de créer/valider la table budget_carryovers:', ctErr.message);
            return; // ne bloque pas la création de transaction
          }

          // 2) Récupérer total dépensé ce mois pour cette catégorie
          const sumSql = `
            SELECT COALESCE(SUM(amount),0) AS total
            FROM transactions
            WHERE utilisateur_id = ? AND type = 'expense' AND category = ?
              AND date >= DATE_FORMAT(?, '%Y-%m-01') AND date < DATE_FORMAT(DATE_ADD(?, INTERVAL 1 MONTH), '%Y-%m-01')
          `;
          db.query(sumSql, [utilisateur_id, category, monthStart, monthStart], (sumErr, sumRows) => {
            if (sumErr) {
              console.warn('⚠️ Impossible de calculer la somme mensuelle pour carryover:', sumErr.message);
              return;
            }
            const totalSpent = Number(sumRows?.[0]?.total || 0);

            // 3) Récupérer le dernier questionnaire pour obtenir le budget de la catégorie
            const qSql = `SELECT * FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`;
            db.query(qSql, [utilisateur_id], (qErr, qRows) => {
              if (qErr || !qRows || qRows.length === 0) {
                if (qErr) console.warn('⚠️ Impossible de charger questionnaire pour carryover:', qErr?.message);
                return;
              }
              const q = qRows[0];
              let budgets = {
                loyer: Number(q.loyer) || 0,
                electricite: Number(q.electricite) || 0,
                eau: Number(q.eau) || 0,
                internet: Number(q.internet) || 0,
                nourriture: Number(q.nourriture) || 0,
                transport: Number(q.transport) || 0,
                loisirs: Number(q.loisirs) || 0,
                sante: Number(q.sante) || 0
              };
              // Inclure catégories personnalisées
              try {
                const custom = q.categories_personnalisees ? JSON.parse(q.categories_personnalisees) : {};
                if (custom && typeof custom === 'object') {
                  Object.entries(custom).forEach(([k, v]) => { budgets[String(k).toLowerCase()] = Number(v) || 0; });
                }
              } catch {}

              const budgetKey = String(category || '').toLowerCase();
              const budgetForCategory = Number(budgets[budgetKey] || 0);

              // 4) Calculer le dépassement
              const overspend = Math.max(0, totalSpent - budgetForCategory);
              if (overspend > 0 && budgetForCategory > 0) {
                // Upsert report pour le mois suivant
                const upsertSql = `
                  INSERT INTO budget_carryovers (utilisateur_id, category, month, carryover_amount)
                  VALUES (?, ?, ?, ?)
                  ON DUPLICATE KEY UPDATE carryover_amount = VALUES(carryover_amount)
                `;
                db.query(upsertSql, [utilisateur_id, budgetKey, yyyyMmNext, overspend], (uErr) => {
                  if (uErr) console.warn('⚠️ Échec upsert carryover:', uErr.message);
                  else console.log('✅ Carryover mis à jour pour', { utilisateur_id, category: budgetKey, month: yyyyMmNext, overspend });
                });
              } else {
                // Aucun dépassement -> supprimer un éventuel report existant pour le mois suivant
                const delSql = `DELETE FROM budget_carryovers WHERE utilisateur_id = ? AND category = ? AND month = ?`;
                db.query(delSql, [utilisateur_id, budgetKey, yyyyMmNext], (dErr) => {
                  if (dErr) console.warn('⚠️ Échec suppression carryover (pas bloquant):', dErr.message);
                });
              }
            });
          });
        });
      } catch (coErr) {
        console.warn('⚠️ Erreur logique carryover (ignorée):', coErr?.message);
      }
    }
    
    // Créer une notification automatique avec envoi d'email
    const notificationTitle = type === 'income' ? '💰 Nouveau revenu ajouté' : '💸 Nouvelle dépense enregistrée';
    const notificationMessage = type === 'income' 
      ? `Vous avez ajouté un revenu de ${numericAmount.toLocaleString('fr-MA')} MAD pour "${description || 'Transaction'}"`
      : `Vous avez enregistré une dépense de ${numericAmount.toLocaleString('fr-MA')} MAD pour "${description || 'Transaction'}"`;
    
    // Récupérer les informations utilisateur pour l'email
    db.query('SELECT prenom, nom, email FROM utilisateurs WHERE id = ?', [utilisateur_id], async (userErr, userResults) => {
      if (userErr) {
        console.error('❌ Erreur récupération utilisateur:', userErr);
        return;
      }

      if (userResults.length > 0) {
        const user = userResults[0];
        const userName = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Utilisateur';
        const userEmail = user.email;

        // Créer la notification dans la base de données
        const notificationQuery = `
          INSERT INTO notifications (utilisateur_id, title, message, type, priority, created_at, is_read)
          VALUES (?, ?, ?, ?, ?, NOW(), 0)
        `;
        
        db.query(notificationQuery, [utilisateur_id, notificationTitle, notificationMessage, 'success', 'normal'], async (notifErr, notifResult) => {
          if (notifErr) {
            console.error('⚠️ Erreur création notification:', notifErr);
            return;
          }

          console.log('✅ Notification créée pour la transaction');
          
          // Préparer l'email automatique si l'utilisateur a une adresse email
          if (userEmail) {
            const emailService = require('../services/emailService');
            const notification = {
              id: notifResult.insertId,
              title: notificationTitle,
              message: notificationMessage,
              type: 'success',
              priority: 'normal',
              created_at: new Date()
            };

            try {
              const emailResult = await emailService.sendNotificationEmail(userEmail, userName, notification);
              if (emailResult && emailResult.success) {
                console.log('📧 Email automatique préparé pour la transaction');
              }
            } catch (emailError) {
              console.error('❌ Erreur préparation email:', emailError);
            }
          }
        });
      }
    });
    
    res.status(201).json({ id: result.insertId });
  });
});

// Récupérer toutes les transactions
router.get('/', (req, res) => {
  const utilisateur_id = req.user.id;
  console.log('📊 Récupération de toutes les transactions pour utilisateur:', utilisateur_id);
  
  db.query(
    `SELECT id, description, amount, type, category, DATE_FORMAT(date, '%Y-%m-%d') as date, created_at
     FROM transactions WHERE utilisateur_id = ? ORDER BY date DESC, id DESC`,
    [utilisateur_id],
    (err, rows) => {
      if (err) {
        console.error('❌ Erreur lors de la récupération des transactions:', err);
        return res.status(500).json({ error: err.message });
      }
      console.log(`✅ ${rows.length} transactions récupérées`);
      res.json(rows);
    }
  );
});

// Liste des transactions récentes
router.get('/recent', (req, res) => {
  const utilisateur_id = req.user.id;
  db.query(
    `SELECT id, description, amount, type, category, DATE_FORMAT(date, '%Y-%m-%d') as date
     FROM transactions WHERE utilisateur_id = ? ORDER BY date DESC, id DESC LIMIT 20`,
    [utilisateur_id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// Agrégats quotidiens (revenus/dépenses par jour pour la période donnée)
router.get('/daily-summary', (req, res) => {
  const utilisateur_id = req.user.id;
  const { days = 7 } = req.query;
  const query = `
    SELECT 
      DATE(date) as day,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
      SUM(CASE WHEN type = 'expense' THEN -amount ELSE 0 END) as expenses
    FROM transactions
    WHERE utilisateur_id = ? AND date >= DATE_SUB(CURDATE(), INTERVAL ? DAY)
    GROUP BY DATE(date)
    ORDER BY day DESC;`;
  db.query(query, [utilisateur_id, Number(days)], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Agrégats par catégorie (dépenses et revenus)
router.get('/by-category', (req, res) => {
  const utilisateur_id = req.user.id;
  const { period = '30' } = req.query; // 'today' | '7' | '30' | 'all' | 'month'
  let dateFilter = '';
  if (period === 'today') {
    dateFilter = 'AND DATE(date) = CURDATE()';
  } else if (period === '7' || period === '30') {
    dateFilter = `AND date >= DATE_SUB(CURDATE(), INTERVAL ${Number(period)} DAY)`;
  } else if (period === 'month') {
    // From first day of current month up to today
    dateFilter = `AND date >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`;
  }

  const query = `
    SELECT 
      category,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expenses
    FROM transactions
    WHERE utilisateur_id = ? ${dateFilter}
    GROUP BY category
    ORDER BY total_expenses DESC, total_income DESC;`;
  db.query(query, [utilisateur_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Supprimer une transaction
router.delete('/:id', (req, res) => {
  const utilisateur_id = req.user.id;
  const transaction_id = req.params.id;
  
  console.log('🗑️ Tentative de suppression de transaction:', { utilisateur_id, transaction_id });
  
  // Vérifier que la transaction appartient à l'utilisateur
  db.query(
    'SELECT id, amount, type FROM transactions WHERE id = ? AND utilisateur_id = ?',
    [transaction_id, utilisateur_id],
    (err, rows) => {
      if (err) {
        console.error('❌ Erreur lors de la vérification de la transaction:', err);
        return res.status(500).json({ error: err.message });
      }
      
      if (rows.length === 0) {
        console.log('❌ Transaction non trouvée ou non autorisée');
        return res.status(404).json({ error: 'Transaction non trouvée ou non autorisée' });
      }
      
      const transaction = rows[0];
      console.log('✅ Transaction trouvée:', transaction);
      
      // Supprimer la transaction
      db.query(
        'DELETE FROM transactions WHERE id = ? AND utilisateur_id = ?',
        [transaction_id, utilisateur_id],
        (deleteErr, deleteResult) => {
          if (deleteErr) {
            console.error('❌ Erreur lors de la suppression:', deleteErr);
            return res.status(500).json({ error: deleteErr.message });
          }
          
          console.log('✅ Transaction supprimée avec succès');
          res.json({ 
            message: 'Transaction supprimée avec succès',
            deletedTransaction: transaction
          });
        }
      );
    }
  );
});

// Modifier une transaction
router.put('/:id', (req, res) => {
  const utilisateur_id = req.user.id;
  const transaction_id = req.params.id;
  const { description, amount } = req.body;
  
  console.log('✏️ Tentative de modification de transaction:', { utilisateur_id, transaction_id, description, amount });
  
  // Validation des données
  if (description === undefined || amount === undefined) {
    return res.status(400).json({ error: 'La description et le montant sont requis' });
  }
  
  const numericAmount = Number(amount);
  if (isNaN(numericAmount) || numericAmount <= 0) {
    return res.status(400).json({ error: 'Le montant doit être un nombre positif' });
  }
  
  if (numericAmount > 10000000) {
    return res.status(400).json({ error: 'Le montant ne peut pas dépasser 10.000.000 MAD' });
  }
  
  // Vérifier que la transaction appartient à l'utilisateur
  db.query(
    'SELECT id, amount, type FROM transactions WHERE id = ? AND utilisateur_id = ?',
    [transaction_id, utilisateur_id],
    (err, rows) => {
      if (err) {
        console.error('❌ Erreur lors de la vérification de la transaction:', err);
        return res.status(500).json({ error: err.message });
      }
      
      if (rows.length === 0) {
        console.log('❌ Transaction non trouvée ou non autorisée');
        return res.status(404).json({ error: 'Transaction non trouvée ou non autorisée' });
      }
      
      const transaction = rows[0];
      console.log('✅ Transaction trouvée:', transaction);
      
      // Mettre à jour la transaction
      db.query(
        'UPDATE transactions SET description = ?, amount = ? WHERE id = ? AND utilisateur_id = ?',
        [description, numericAmount, transaction_id, utilisateur_id],
        (updateErr, updateResult) => {
          if (updateErr) {
            console.error('❌ Erreur lors de la modification:', updateErr);
            return res.status(500).json({ error: updateErr.message });
          }
          
          console.log('✅ Transaction modifiée avec succès');

          // Propager l'édition aux agrégats du questionnaire (dernier enregistrement)
          const oldAmount = Number(transaction.amount) || 0;
          const delta = numericAmount - oldAmount;
          const txType = transaction.type; // 'income' | 'expense'

          // Récupérer les valeurs actuelles nécessaires
          const qSelect = `SELECT id, total_revenus, total_depenses, revenus_mensuels, revenu_supplementaire, a_credit, montant_credit
                           FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1`;
          db.query(qSelect, [utilisateur_id], (qErr, qRows) => {
            if (qErr) {
              console.warn('⚠️ Impossible de récupérer le questionnaire pour mise à jour agrégats:', qErr.message);
              // Retourner tout de même la réponse de succès pour la transaction
              return res.json({ 
                message: 'Transaction modifiée avec succès',
                updatedTransaction: {
                  id: transaction_id,
                  description,
                  amount: numericAmount,
                  type: transaction.type
                }
              });
            }

            if (!qRows || qRows.length === 0) {
              console.warn('⚠️ Aucun questionnaire trouvé pour utilisateur, agrégats non mis à jour');
              return res.json({ 
                message: 'Transaction modifiée avec succès',
                updatedTransaction: {
                  id: transaction_id,
                  description,
                  amount: numericAmount,
                  type: transaction.type
                }
              });
            }

            const q = qRows[0];
            let new_total_depenses = Number(q.total_depenses) || 0;
            let new_revenu_supplementaire = Number(q.revenu_supplementaire) || 0;
            let new_total_revenus = Number(q.total_revenus) || (Number(q.revenus_mensuels)||0) + (Number(q.revenu_supplementaire)||0);

            if (txType === 'expense') {
              new_total_depenses = Math.max(0, new_total_depenses + delta); // delta positif augmente les dépenses
            } else if (txType === 'income') {
              new_revenu_supplementaire = Math.max(0, new_revenu_supplementaire + delta);
              const baseIncome = Number(q.revenus_mensuels) || 0;
              new_total_revenus = Math.max(0, baseIncome + new_revenu_supplementaire);
            }

            const remboursements = (q.a_credit ? Number(q.montant_credit) : 0) || 0;
            const new_capacite = new_total_revenus - new_total_depenses - remboursements;

            let updateSql;
            let updateParams;
            if (txType === 'expense') {
              updateSql = `UPDATE questionnaire SET total_depenses = ?, capacite_epargne = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
              updateParams = [new_total_depenses, new_capacite, q.id];
            } else {
              updateSql = `UPDATE questionnaire SET revenu_supplementaire = ?, total_revenus = ?, capacite_epargne = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
              updateParams = [new_revenu_supplementaire, new_total_revenus, new_capacite, q.id];
            }

            db.query(updateSql, updateParams, (uErr) => {
              if (uErr) {
                console.warn('⚠️ Échec mise à jour des agrégats questionnaire après édition:', uErr.message);
              } else {
                console.log('✅ Agrégats questionnaire mis à jour après édition');
              }
              // Répondre enfin
              res.json({ 
                message: 'Transaction modifiée avec succès',
                updatedTransaction: {
                  id: transaction_id,
                  description,
                  amount: numericAmount,
                  type: transaction.type
                }
              });
            });
          });
        }
      );
    }
  );
});

module.exports = router;


