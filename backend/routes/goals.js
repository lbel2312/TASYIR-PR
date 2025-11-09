const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth');
const { validateGoalCreation, calculateMonthsBetween } = require('../utils/financialCalculations');

router.use(auth);

// Créer la table des objectifs si elle n'existe pas et s'assurer des colonnes
const ensureGoalsTable = (cb) => {
    const createSql = `
        CREATE TABLE IF NOT EXISTS financial_goals (
            id INT AUTO_INCREMENT PRIMARY KEY,
            utilisateur_id INT NOT NULL,
            title VARCHAR(255) NOT NULL,
            description TEXT,
            target_amount DECIMAL(12,2) NOT NULL,
            current_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
            due_date DATE,
            status ENUM('active', 'completed', 'cancelled') DEFAULT 'active',
            reserved_amount_used DECIMAL(12,2) NOT NULL DEFAULT 0,
            monthly_savings DECIMAL(12,2) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX (utilisateur_id),
            CONSTRAINT fk_goals_user FOREIGN KEY (utilisateur_id)
                REFERENCES utilisateurs(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `;
    db.query(createSql, (err) => {
        if (err) return cb(err);
        // S'assurer que la colonne reserved_amount_used existe
        db.query("SHOW COLUMNS FROM financial_goals LIKE 'reserved_amount_used'", (chkErr, rows) => {
            if (chkErr) return cb(chkErr);
            if (!rows || rows.length === 0) {
                db.query("ALTER TABLE financial_goals ADD COLUMN reserved_amount_used DECIMAL(12,2) NOT NULL DEFAULT 0", () => {
                    // Ajouter la colonne monthly_savings si elle n'existe pas
                    db.query("SHOW COLUMNS FROM financial_goals LIKE 'monthly_savings'", (monthlyErr, monthlyRows) => {
                        if (monthlyErr) return cb(monthlyErr);
                        if (!monthlyRows || monthlyRows.length === 0) {
                            db.query("ALTER TABLE financial_goals ADD COLUMN monthly_savings DECIMAL(12,2) DEFAULT NULL", () => {
                                // Ajouter la colonne last_monthly_deduction si elle n'existe pas
                                db.query("SHOW COLUMNS FROM financial_goals LIKE 'last_monthly_deduction'", (deductionErr, deductionRows) => {
                                    if (deductionErr) return cb(deductionErr);
                                    if (!deductionRows || deductionRows.length === 0) {
                                        db.query("ALTER TABLE financial_goals ADD COLUMN last_monthly_deduction DATE DEFAULT NULL", () => cb());
                                    } else {
                                        cb();
                                    }
                                });
                            });
                        } else {
                            // Vérifier si last_monthly_deduction existe
                            db.query("SHOW COLUMNS FROM financial_goals LIKE 'last_monthly_deduction'", (deductionErr, deductionRows) => {
                                if (deductionErr) return cb(deductionErr);
                                if (!deductionRows || deductionRows.length === 0) {
                                    db.query("ALTER TABLE financial_goals ADD COLUMN last_monthly_deduction DATE DEFAULT NULL", () => cb());
                                } else {
                                    cb();
                                }
                            });
                        }
                    });
                });
            } else {
                // Vérifier si monthly_savings existe
                db.query("SHOW COLUMNS FROM financial_goals LIKE 'monthly_savings'", (monthlyErr, monthlyRows) => {
                    if (monthlyErr) return cb(monthlyErr);
                    if (!monthlyRows || monthlyRows.length === 0) {
                        db.query("ALTER TABLE financial_goals ADD COLUMN monthly_savings DECIMAL(12,2) DEFAULT NULL", () => {
                            // Ajouter la colonne last_monthly_deduction si elle n'existe pas
                            db.query("SHOW COLUMNS FROM financial_goals LIKE 'last_monthly_deduction'", (deductionErr, deductionRows) => {
                                if (deductionErr) return cb(deductionErr);
                                if (!deductionRows || deductionRows.length === 0) {
                                    db.query("ALTER TABLE financial_goals ADD COLUMN last_monthly_deduction DATE DEFAULT NULL", () => cb());
                                } else {
                                    cb();
                                }
                            });
                        });
                    } else {
                        // Vérifier si last_monthly_deduction existe
                        db.query("SHOW COLUMNS FROM financial_goals LIKE 'last_monthly_deduction'", (deductionErr, deductionRows) => {
                            if (deductionErr) return cb(deductionErr);
                            if (!deductionRows || deductionRows.length === 0) {
                                db.query("ALTER TABLE financial_goals ADD COLUMN last_monthly_deduction DATE DEFAULT NULL", () => cb());
                            } else {
                                cb();
                            }
                        });
                    }
                });
            }
        });
    });
};

// Récupérer tous les objectifs de l'utilisateur
router.get('/', (req, res) => {
    const utilisateur_id = req.user.id;

    ensureGoalsTable(() => {
        const query = 'SELECT * FROM financial_goals WHERE utilisateur_id = ? ORDER BY created_at DESC';
        db.query(query, [utilisateur_id], (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(results || []);
        });
    });
});

// Créer un nouvel objectif
router.post('/', async (req, res) => {
    const utilisateur_id = req.user.id;
    const { title, description, target_amount, current_amount, due_date, use_reserve, reserve_amount_to_use, additional_budget, monthly_savings } = req.body;

    console.log(' Création d\'objectif - Données reçues:', {
        utilisateur_id,
        title,
        description,
        target_amount,
        current_amount,
        due_date,
        use_reserve,
        monthly_savings
    });

    if (!title || !target_amount || !due_date) {
        console.log(' Validation échouée - champs obligatoires manquants');
        return res.status(400).json({ error: 'Le titre, le montant cible et la date limite sont requis' });
    }

    try {
        // Valider l'objectif avec la logique financière
        const validation = await validateGoalCreation(utilisateur_id, {
            target_amount,
            current_amount,
            due_date,
            use_reserve,
            reserve_amount_to_use,
            additional_budget
        });

        if (!validation.valid) {
            console.log(' Validation financière échouée:', validation.message);
            return res.status(400).json({ 
                error: validation.message,
                details: validation,
                reason: validation.reason || undefined
            });
        }

        // Si la validation est réussie, créer l'objectif
        ensureGoalsTable(() => {
            // Déterminer la mensualité à enregistrer si absente
            const today = new Date();
            const months = calculateMonthsBetween(today, new Date(due_date));
            const remaining = Math.max(0, Number(target_amount) - Number(current_amount || 0));
            const computedMonthly = months > 0 ? remaining / months : 0;
            const monthlyToSave = (monthly_savings !== undefined && monthly_savings !== null)
              ? parseFloat(monthly_savings)
              : (validation?.montantMensuel ?? computedMonthly);

            const insertQuery = `
                INSERT INTO financial_goals (
                    utilisateur_id, 
                    title, 
                    description, 
                    target_amount, 
                    current_amount, 
                    due_date,
                    status,
                    reserved_amount_used,
                    monthly_savings
                ) VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
            `;
            
            const values = [
                utilisateur_id,
                title,
                description || null,
                parseFloat(target_amount),
                parseFloat(current_amount) || 0,
                due_date,
                use_reserve ? (validation?.details?.reserveApplied || 0) : 0,
                Number(monthlyToSave)
            ];

            console.log(' Exécution de la requête SQL:', insertQuery);
            console.log(' Valeurs:', values);
            
            db.query(insertQuery, values, (err, result) => {
                if (err) {
                    console.error(' Erreur SQL:', err);
                    return res.status(500).json({ error: err.message });
                }
                
                console.log(' Objectif créé avec succès, ID:', result.insertId);
                
                // Récupérer l'objectif créé
                const selectQuery = 'SELECT * FROM financial_goals WHERE id = ?';
                db.query(selectQuery, [result.insertId], (selectErr, results) => {
                    if (selectErr) {
                        console.error(' Erreur lors de la récupération:', selectErr);
                        return res.status(500).json({ error: selectErr.message });
                    }
                    
                    const newGoal = results[0];
                    console.log(' Objectif récupéré:', newGoal);
                    
                    // Retourner également les informations de validation
                    res.status(201).json({
                        ...newGoal,
                        validation: {
                            message: validation.message,
                            montantMensuel: validation.montantMensuel,
                            details: validation.details
                        },
                        reason: validation.reason || undefined
                    });
                });
            });
        });
    } catch (error) {
        console.error(' Erreur lors de la validation de l\'objectif:', error);
        res.status(500).json({ 
            error: 'Une erreur est survenue lors de la validation de l\'objectif',
            details: error.message 
        });
    }
});

// Mettre à jour un objectif
router.put('/:id', (req, res) => {
    const utilisateur_id = req.user.id;
    const goal_id = req.params.id;
    const { title, description, target_amount, current_amount, due_date, status } = req.body;

    ensureGoalsTable(() => {
        const updateQuery = `
            UPDATE financial_goals 
            SET title = ?, description = ?, target_amount = ?, current_amount = ?, due_date = ?, status = ?
            WHERE id = ? AND utilisateur_id = ?
        `;
        
        db.query(updateQuery, [
            title,
            description || null,
            Number(target_amount),
            Number(current_amount) || 0,
            due_date || null,
            status || 'active',
            goal_id,
            utilisateur_id
        ], (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Objectif non trouvé' });
            }
            
            // Recalculer la mensualité automatiquement
            const selectQuery = 'SELECT * FROM financial_goals WHERE id = ?';
            db.query(selectQuery, [goal_id], (selectErr, results) => {
                if (selectErr) return res.status(500).json({ error: selectErr.message });
                const g = results[0];
                if (!g) return res.status(404).json({ error: 'Objectif non trouvé' });
                const today = new Date();
                const months = g.due_date ? calculateMonthsBetween(today, new Date(g.due_date)) : 0;
                const remaining = Math.max(0, Number(g.target_amount || 0) - Number(g.current_amount || 0));
                const monthly = (g.status === 'completed') ? 0 : (months > 0 ? (remaining / months) : 0);
                db.query('UPDATE financial_goals SET monthly_savings = ? WHERE id = ? AND utilisateur_id = ?', [Number(monthly), goal_id, utilisateur_id], (uErr) => {
                    if (uErr) return res.status(500).json({ error: uErr.message });
                    // Retourner l'objectif mis à jour
                    db.query(selectQuery, [goal_id], (s2Err, rows2) => {
                        if (s2Err) return res.status(500).json({ error: s2Err.message });
                        res.json(rows2[0]);
                    });
                });
            });
        });
    });
});

// Supprimer un objectif
router.delete('/:id', (req, res) => {
    const utilisateur_id = req.user.id;
    const goal_id = req.params.id;

    ensureGoalsTable(() => {
        const deleteQuery = 'DELETE FROM financial_goals WHERE id = ? AND utilisateur_id = ?';
        db.query(deleteQuery, [goal_id, utilisateur_id], (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Objectif non trouvé' });
            }
            res.json({ message: 'Objectif supprimé avec succès' });
        });
    });
});

// Mettre à jour le montant actuel d'un objectif
router.patch('/:id/update-amount', (req, res) => {
    const utilisateur_id = req.user.id;
    const goal_id = req.params.id;
    const { current_amount } = req.body;

    if (current_amount === undefined) {
        return res.status(400).json({ error: 'Le montant actuel est requis' });
    }

    ensureGoalsTable(() => {
        const updateQuery = `
            UPDATE financial_goals 
            SET current_amount = ?, 
                status = CASE WHEN ? >= target_amount THEN 'completed' ELSE status END
            WHERE id = ? AND utilisateur_id = ?
        `;
        
        db.query(updateQuery, [
            Number(current_amount),
            Number(current_amount),
            goal_id,
            utilisateur_id
        ], (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            if (result.affectedRows === 0) {
                return res.status(404).json({ error: 'Objectif non trouvé' });
            }
            
            // Recalculer la mensualité après mise à jour du montant actuel
            const selectQuery = 'SELECT * FROM financial_goals WHERE id = ?';
            db.query(selectQuery, [goal_id], (selectErr, results) => {
                if (selectErr) return res.status(500).json({ error: selectErr.message });
                const g = results[0];
                if (!g) return res.status(404).json({ error: 'Objectif non trouvé' });
                const today = new Date();
                const months = g.due_date ? calculateMonthsBetween(today, new Date(g.due_date)) : 0;
                const remaining = Math.max(0, Number(g.target_amount || 0) - Number(g.current_amount || 0));
                const monthly = (g.status === 'completed') ? 0 : (months > 0 ? (remaining / months) : 0);
                db.query('UPDATE financial_goals SET monthly_savings = ? WHERE id = ? AND utilisateur_id = ?', [Number(monthly), goal_id, utilisateur_id], (uErr) => {
                    if (uErr) return res.status(500).json({ error: uErr.message });
                    db.query(selectQuery, [goal_id], (s2Err, rows2) => {
                        if (s2Err) return res.status(500).json({ error: s2Err.message });
                        res.json(rows2[0]);
                    });
                });
            });
        });
    });
});

// Récupérer les statistiques des objectifs
router.get('/stats', (req, res) => {
    const utilisateur_id = req.user.id;

    ensureGoalsTable(() => {
        const statsQuery = `
            SELECT 
                COUNT(*) as total_goals,
                COUNT(CASE WHEN status = 'active' THEN 1 END) as active_goals,
                COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_goals,
                SUM(target_amount) as total_target,
                SUM(current_amount) as total_saved,
                AVG(CASE WHEN status = 'active' THEN (current_amount / target_amount) * 100 END) as avg_progress
            FROM financial_goals 
            WHERE utilisateur_id = ?
        `;
        
        db.query(statsQuery, [utilisateur_id], (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json(results[0] || {
                total_goals: 0,
                active_goals: 0,
                completed_goals: 0,
                total_target: 0,
                total_saved: 0,
                avg_progress: 0
            });
        });
    });
});

// Débit mensuel automatique pour tous les objectifs actifs
router.post('/process-monthly-deductions', (req, res) => {
    const utilisateur_id = req.user.id;

    ensureGoalsTable(() => {
        // Récupérer tous les objectifs actifs avec une épargne mensuelle définie
        const selectQuery = `
            SELECT id, title, current_amount, target_amount, monthly_savings, last_monthly_deduction, status
            FROM financial_goals 
            WHERE utilisateur_id = ? AND status = 'active' AND monthly_savings > 0
        `;
        
        db.query(selectQuery, [utilisateur_id], (err, goals) => {
            if (err) return res.status(500).json({ error: err.message });
            
            if (!goals || goals.length === 0) {
                return res.json({ 
                    message: 'Aucun objectif actif avec épargne mensuelle définie',
                    processed: 0,
                    updated: []
                });
            }

            const today = new Date();
            const currentMonth = today.getFullYear() * 12 + today.getMonth();
            const updatedGoals = [];
            let processedCount = 0;

            // Traiter chaque objectif
            const processGoal = (goal, callback) => {
                const monthlySavings = Number(goal.monthly_savings || 0);
                if (monthlySavings <= 0) {
                    return callback(null);
                }

                let shouldDeduct = false;
                
                // Si jamais de déduction effectuée, faire la première déduction
                if (!goal.last_monthly_deduction) {
                    shouldDeduct = true;
                } else {
                    // Vérifier si un mois complet est passé depuis la dernière déduction
                    const lastDeduction = new Date(goal.last_monthly_deduction);
                    const lastDeductionMonth = lastDeduction.getFullYear() * 12 + lastDeduction.getMonth();
                    
                    // Déduire si on est dans un mois différent et au moins 28 jours se sont écoulés
                    const daysDiff = Math.floor((today - lastDeduction) / (1000 * 60 * 60 * 24));
                    if (currentMonth > lastDeductionMonth && daysDiff >= 28) {
                        shouldDeduct = true;
                    }
                }

                if (!shouldDeduct) {
                    return callback(null);
                }

                // Calculer le nouveau montant actuel
                const currentAmount = Number(goal.current_amount || 0);
                const targetAmount = Number(goal.target_amount || 0);
                const newCurrentAmount = Math.min(currentAmount + monthlySavings, targetAmount);
                
                // Déterminer le nouveau statut
                const newStatus = newCurrentAmount >= targetAmount ? 'completed' : 'active';
                const todayStr = today.toISOString().split('T')[0];

                // Mettre à jour l'objectif
                const updateQuery = `
                    UPDATE financial_goals 
                    SET current_amount = ?, 
                        status = ?,
                        last_monthly_deduction = ?
                    WHERE id = ? AND utilisateur_id = ?
                `;
                
                db.query(updateQuery, [
                    newCurrentAmount,
                    newStatus,
                    todayStr,
                    goal.id,
                    utilisateur_id
                ], (updateErr) => {
                    if (updateErr) {
                        console.error(`Erreur lors de la mise à jour de l'objectif ${goal.id}:`, updateErr);
                        return callback(updateErr);
                    }
                    
                    processedCount++;
                    updatedGoals.push({
                        id: goal.id,
                        title: goal.title,
                        previousAmount: currentAmount,
                        newAmount: newCurrentAmount,
                        amountAdded: newCurrentAmount - currentAmount,
                        status: newStatus,
                        progress: targetAmount > 0 ? ((newCurrentAmount / targetAmount) * 100).toFixed(1) : 0
                    });
                    
                    callback(null);
                });
            };

            // Traiter tous les objectifs séquentiellement
            let index = 0;
            const processNext = () => {
                if (index >= goals.length) {
                    return res.json({
                        message: `Débit mensuel effectué pour ${processedCount} objectif(s)`,
                        processed: processedCount,
                        updated: updatedGoals
                    });
                }
                
                processGoal(goals[index], (err) => {
                    if (err) {
                        console.error('Erreur lors du traitement d\'un objectif:', err);
                    }
                    index++;
                    processNext();
                });
            };

            processNext();
        });
    });
});

module.exports = router;
