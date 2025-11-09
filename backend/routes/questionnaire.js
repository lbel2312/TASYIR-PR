const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth'); // Tu devras créer ce middleware

// Middleware d'authentification
router.use(auth);

// 📝 Soumettre le questionnaire
router.post('/soumettre', (req, res) => {
    console.log('🔍 Début de soumission du questionnaire');
    console.log('🔍 Utilisateur ID reçu:', req.user.id);
    console.log('🔍 Utilisateur complet:', req.user);
    
    // Vérifier si l'utilisateur existe dans la base de données
    db.query('SELECT id, nom, prenom, email FROM utilisateurs WHERE id = ?', [req.user.id], (err, results) => {
        if (err) {
            console.error('❌ Erreur lors de la vérification utilisateur:', err);
            return res.status(500).json({ message: 'Erreur serveur' });
        }
        
        if (results.length === 0) {
            console.error('❌ Utilisateur non trouvé dans la base de données. ID:', req.user.id);
            return res.status(404).json({ message: 'Utilisateur non trouvé. Veuillez vous reconnecter.' });
        }
        
        console.log('✅ Utilisateur trouvé:', results[0]);
        
        // Continuer avec le traitement normal
        const utilisateur = results[0];
        
    const {
        revenus_mensuels,              // revenu régulier (corrigé)
        revenu_supplementaire = 0,     // nouveaux champs
        reserve = 0,                   // réserve de sécurité
        depense_mensuelle = 0,         // total éventuel envoyé par l'app (optionnel)
        objectif,
        frequence_depenses,            // Quotidien | Hebdomadaire | Mensuel | Occasionnel
        tolerance_risque,
        categories,
        // dépenses fixes
        loyer = 0,
        electricite = 0,
        eau = 0,
        internet = 0,
        // dépenses variables
        nourriture = 0,
        transport = 0,
        loisirs = 0,
        sante = 0,
        // crédit
        a_credit = 0,
        montant_credit = 0
    } = req.body;
    const utilisateur_id = req.user.id;
    
    console.log('🔍 Utilisateur ID final:', utilisateur_id);
    console.log('🔍 Type de utilisateur_id:', typeof utilisateur_id);

    const ensureQuestionnaireTable = (cb) => {
        const createSql =
            'CREATE TABLE IF NOT EXISTS questionnaire (\n' +
            '  id INT AUTO_INCREMENT PRIMARY KEY,\n' +
            '  utilisateur_id INT NOT NULL,\n' +
            '  revenus_mensuels DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  revenu_supplementaire DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  depense_mensuelle DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  objectif VARCHAR(255),\n' +
            '  frequence_depenses VARCHAR(50),\n' +
            '  tolerance_risque VARCHAR(50),\n' +
            '  loyer DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  electricite DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  eau DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  internet DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  nourriture DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  transport DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  loisirs DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  sante DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  a_credit TINYINT(1) NOT NULL DEFAULT 0,\n' +
            '  montant_credit DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  total_revenus DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  total_depenses DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  capacite_epargne DECIMAL(12,2) NOT NULL DEFAULT 0,\n' +
            '  prochain_suivi DATE NULL,\n' +
            '  rapport_json TEXT NULL,\n' +
            '  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,\n' +
            '  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP\n' +
            ')';
        db.query(createSql, (err) => {
            if (err) {
                console.error('Erreur lors de la création de la table questionnaire:', err);
                return cb(err);
            }
            
            // Vérifier et ajouter les colonnes manquantes
            const columnsToCheck = [
                { name: 'depense_mensuelle', type: 'DECIMAL(12,2) NOT NULL DEFAULT 0' },
                { name: 'frequence_depenses', type: 'VARCHAR(50)' },
                { name: 'tolerance_risque', type: 'VARCHAR(50)' },
                { name: 'a_credit', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
                { name: 'montant_credit', type: 'DECIMAL(12,2) NOT NULL DEFAULT 0' }
            ];
            
            let columnsChecked = 0;
            columnsToCheck.forEach(column => {
                db.query(`SHOW COLUMNS FROM questionnaire LIKE '${column.name}'`, (err, results) => {
                    if (err) {
                        console.error(`Erreur lors de la vérification de la colonne ${column.name}:`, err);
                        return cb(err);
                    }
                    
                    if (results.length === 0) {
                        console.log(`Ajout de la colonne ${column.name}...`);
                        db.query(`ALTER TABLE questionnaire ADD COLUMN ${column.name} ${column.type}`, (err) => {
                            if (err) {
                                console.error(`Erreur lors de l'ajout de la colonne ${column.name}:`, err);
                                return cb(err);
                            }
                            console.log(`Colonne ${column.name} ajoutée avec succès`);
                            columnsChecked++;
                            if (columnsChecked === columnsToCheck.length) {
                                cb();
                            }
                        });
                    } else {
                        console.log(`Colonne ${column.name} existe déjà`);
                        columnsChecked++;
                        if (columnsChecked === columnsToCheck.length) {
                            cb();
                        }
                    }
                });
            });
        });
    };

    const ensureBudgetPreferencesTable = (cb) => {
        const createSql =
            'CREATE TABLE IF NOT EXISTS budget_preferences (\n' +
            '  utilisateur_id INT PRIMARY KEY,\n' +
            "  categories_json TEXT NOT NULL\n" +
            ')';
        db.query(createSql, cb);
    };

    // Vérifier si déjà soumis
    db.query('SELECT * FROM questionnaire WHERE utilisateur_id = ?', [utilisateur_id], (err, results) => {
        if (err) {
            console.error('❌ Erreur lors de la vérification du questionnaire:', err);
            if (err.code === 'ER_NO_SUCH_TABLE') {
                console.log('📝 Table questionnaire inexistante, création...');
                return ensureQuestionnaireTable(() => {
                    // Après création, considérer comme non soumis
                    proceed([]);
                });
            }
            return res.status(500).json({ 
                error: 'Erreur de base de données',
                details: err.message,
                code: err.code 
            });
        }
        proceed(results);
    });

    function proceed(results) {
        const existingQuestionnaire = results.length > 0 ? results[0] : null;
        
        // Si un questionnaire existe déjà, on le met à jour au lieu de refuser
        if (existingQuestionnaire) {
            console.log('📝 Questionnaire existant trouvé, mise à jour...');
            return updateQuestionnaire(existingQuestionnaire.id);
        }

        // Migration robuste: ajouter les colonnes manquantes via information_schema
        const dbName = process.env.DB_NAME;
        const columnsNeeded = {
            revenu_supplementaire: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            reserve: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            loyer: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            electricite: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            eau: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            internet: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            nourriture: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            transport: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            loisirs: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            sante: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            a_credit: 'TINYINT(1) NOT NULL DEFAULT 0',
            montant_credit: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            total_revenus: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            total_depenses: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            capacite_epargne: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
            prochain_suivi: 'DATE NULL',
            rapport_json: 'TEXT NULL'
        };

        const ensureColumn = (colName, colDef, cb) => {
            const checkSql = `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'questionnaire' AND COLUMN_NAME = ?`;
            db.query(checkSql, [dbName, colName], (chkErr, rows) => {
                if (chkErr) return cb(); // ne bloque pas
                if (rows && rows.length > 0) return cb();
                db.query(`ALTER TABLE questionnaire ADD COLUMN ${colName} ${colDef}`, () => cb());
            });
        };

        const colNames = Object.keys(columnsNeeded);
        const addNext = (i = 0) => {
            if (i >= colNames.length) return insertValues();
            const name = colNames[i];
            ensureColumn(name, columnsNeeded[name], () => addNext(i + 1));
        };
        addNext();

        function insertValues() {
            const total_revenus = Number(revenus_mensuels || 0) + Number(revenu_supplementaire || 0);
            const depenses_fixes = Number(loyer||0) + Number(electricite||0) + Number(eau||0) + Number(internet||0);
            const depenses_variables = Number(nourriture||0) + Number(transport||0) + Number(loisirs||0) + Number(sante||0);
            const total_depenses_calc = depenses_fixes + depenses_variables;
            const remboursements = Number(a_credit ? montant_credit : 0) || 0;
            const capacite_epargne = total_revenus - total_depenses_calc - remboursements;

            let prochain_suivi = null;
            const now = new Date();
            if (frequence_depenses === 'Quotidien') {
                prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
            } else if (frequence_depenses === 'Hebdomadaire') {
                prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
            } else if (frequence_depenses === 'Mensuel') {
                prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
            }

            const rapport = {
                total_revenus,
                depenses_fixes,
                depenses_variables,
                remboursements,
                total_depenses: total_depenses_calc,
                capacite_epargne,
                recommandation: capacite_epargne >= 0 ? 'Situation saine, pensez à automatiser votre épargne.' : "Dépenses supérieures aux revenus, ajustez vos catégories."
            };

            const insertQuery = 'INSERT INTO questionnaire (utilisateur_id, revenus_mensuels, revenu_supplementaire, reserve, depense_mensuelle, objectif, frequence_depenses, tolerance_risque, loyer, electricite, eau, internet, nourriture, transport, loisirs, sante, a_credit, montant_credit, total_revenus, total_depenses, capacite_epargne, prochain_suivi, rapport_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
            db.query(
                insertQuery,
                [
                    utilisateur_id,
                    Number(revenus_mensuels)||0,
                    Number(revenu_supplementaire)||0,
                    Number(reserve)||0,
                    Number(depense_mensuelle)||0,
                    objectif || null,
                    frequence_depenses || null,
                    tolerance_risque || null,
                    Number(loyer)||0,
                    Number(electricite)||0,
                    Number(eau)||0,
                    Number(internet)||0,
                    Number(nourriture)||0,
                    Number(transport)||0,
                    Number(loisirs)||0,
                    Number(sante)||0,
                    a_credit ? 1 : 0,
                    Number(montant_credit)||0,
                    total_revenus,
                    total_depenses_calc,
                    capacite_epargne,
                    prochain_suivi ? new Date(prochain_suivi) : null,
                    JSON.stringify(rapport)
                ],
                (insertErr2) => {
                    if (insertErr2) {
                        console.error('❌ Erreur d\'insertion complète:', insertErr2);
                        console.error('❌ Requête qui a échoué:', insertQuery);
                        console.error('❌ Valeurs:', [
                            utilisateur_id,
                            Number(revenus_mensuels)||0,
                            Number(revenu_supplementaire)||0,
                            Number(depense_mensuelle)||0,
                            objectif || null,
                            frequence_depenses || null,
                            tolerance_risque || null,
                            Number(loyer)||0,
                            Number(electricite)||0,
                            Number(eau)||0,
                            Number(internet)||0,
                            Number(nourriture)||0,
                            Number(transport)||0,
                            Number(loisirs)||0,
                            Number(sante)||0,
                            a_credit ? 1 : 0,
                            Number(montant_credit)||0,
                            total_revenus,
                            total_depenses_calc,
                            capacite_epargne,
                            prochain_suivi ? new Date(prochain_suivi) : null,
                            JSON.stringify(rapport)
                        ]);
                        return res.status(500).json({ 
                            error: insertErr2.message,
                            details: 'Erreur lors de l\'insertion du questionnaire',
                            query: insertQuery
                        });
                    }

                    // Enregistrer également les préférences/budgets
                    if (categories && typeof categories === 'object') {
                        const categoriesJson = JSON.stringify(categories);
                        const prefQuery =
                            'INSERT INTO budget_preferences (utilisateur_id, categories_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE categories_json = VALUES(categories_json)';
                        db.query(prefQuery, [utilisateur_id, categoriesJson], (prefErr) => {
                            if (prefErr) {
                                if (prefErr.code === 'ER_NO_SUCH_TABLE') {
                                    return ensureBudgetPreferencesTable(() => {
                                        db.query(prefQuery, [utilisateur_id, categoriesJson], () => finalize());
                                    });
                                }
                            }
                            finalize();
                        });
                    } else {
                        finalize();
                    }
                }
            );
        }

        // Insérer les réponses
        // (remplacé par insertValues() ci-dessus)
    }

    function updateQuestionnaire(questionnaireId) {
        console.log('🔄 Mise à jour du questionnaire ID:', questionnaireId);
        
        const total_revenus = Number(revenus_mensuels || 0) + Number(revenu_supplementaire || 0);
        const depenses_fixes = Number(loyer||0) + Number(electricite||0) + Number(eau||0) + Number(internet||0);
        const depenses_variables = Number(nourriture||0) + Number(transport||0) + Number(loisirs||0) + Number(sante||0);
        const total_depenses_calc = depenses_fixes + depenses_variables;
        const remboursements = Number(a_credit ? montant_credit : 0) || 0;
        const capacite_epargne = total_revenus - total_depenses_calc - remboursements;

        let prochain_suivi = null;
        const now = new Date();
        if (frequence_depenses === 'Quotidien') {
            prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        } else if (frequence_depenses === 'Hebdomadaire') {
            prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
        } else if (frequence_depenses === 'Mensuel') {
            prochain_suivi = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
        }

        const rapport = {
            total_revenus,
            depenses_fixes,
            depenses_variables,
            remboursements,
            total_depenses: total_depenses_calc,
            capacite_epargne,
            recommandation: capacite_epargne >= 0 ? 'Situation saine, pensez à automatiser votre épargne.' : "Dépenses supérieures aux revenus, ajustez vos catégories."
        };

        const updateQuery = `
            UPDATE questionnaire SET 
                revenus_mensuels = ?, revenu_supplementaire = ?, reserve = ?, depense_mensuelle = ?, 
                objectif = ?, frequence_depenses = ?, tolerance_risque = ?,
                loyer = ?, electricite = ?, eau = ?, internet = ?, 
                nourriture = ?, transport = ?, loisirs = ?, sante = ?,
                a_credit = ?, montant_credit = ?, total_revenus = ?, 
                total_depenses = ?, capacite_epargne = ?, prochain_suivi = ?, 
                rapport_json = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `;
        
        db.query(
            updateQuery,
            [
                Number(revenus_mensuels)||0,
                Number(revenu_supplementaire)||0,
                Number(reserve)||0,
                Number(depense_mensuelle)||0,
                objectif || null,
                frequence_depenses || null,
                tolerance_risque || null,
                Number(loyer)||0,
                Number(electricite)||0,
                Number(eau)||0,
                Number(internet)||0,
                Number(nourriture)||0,
                Number(transport)||0,
                Number(loisirs)||0,
                Number(sante)||0,
                a_credit ? 1 : 0,
                Number(montant_credit)||0,
                total_revenus,
                total_depenses_calc,
                capacite_epargne,
                prochain_suivi ? new Date(prochain_suivi) : null,
                JSON.stringify(rapport),
                questionnaireId
            ],
            (updateErr) => {
                if (updateErr) {
                    console.error('❌ Erreur de mise à jour:', updateErr);
                    return res.status(500).json({ 
                        error: updateErr.message,
                        details: 'Erreur lors de la mise à jour du questionnaire'
                    });
                }

                // Mettre à jour les préférences/budgets
                if (categories && typeof categories === 'object') {
                    const categoriesJson = JSON.stringify(categories);
                    const prefQuery =
                        'INSERT INTO budget_preferences (utilisateur_id, categories_json) VALUES (?, ?) ON DUPLICATE KEY UPDATE categories_json = VALUES(categories_json)';
                    db.query(prefQuery, [utilisateur_id, categoriesJson], (prefErr) => {
                        if (prefErr && prefErr.code === 'ER_NO_SUCH_TABLE') {
                            return ensureBudgetPreferencesTable(() => {
                                db.query(prefQuery, [utilisateur_id, categoriesJson], () => finalize());
                            });
                        }
                        finalize();
                    });
                } else {
                    finalize();
                }
            }
        );
    }

    function finalize() {
        db.query('UPDATE utilisateurs SET questionnaire_rempli = 1 WHERE id = ?', [utilisateur_id], (updErr) => {
            if (updErr && updErr.code === 'ER_BAD_FIELD_ERROR') {
                // La colonne n'existe pas; on ignore pour ne pas bloquer
                return res.json({ message: 'Questionnaire soumis avec succès ! (flag non stocké car colonne manquante)' });
            }
            if (updErr) {
                console.warn('UPDATE questionnaire_rempli error:', updErr.message);
            }
            return res.json({ message: 'Questionnaire soumis avec succès !' });
        });
    }
    }); // Fermeture de la fonction de vérification utilisateur
});

// 📝 Mettre à jour les dépenses du questionnaire
router.put('/update-expenses', (req, res) => {
    console.log('🔍 update-expenses appelé avec:', req.body);
    console.log('🔍 Utilisateur ID:', req.user?.id);
    
    const {
        loyer = 0,
        electricite = 0,
        eau = 0,
        internet = 0,
        nourriture = 0,
        transport = 0,
        loisirs = 0,
        sante = 0,
        ...customCategories
    } = req.body;
    const utilisateur_id = req.user.id;

    console.log('🔍 Dépenses reçues:', {
        loyer, electricite, eau, internet, nourriture, transport, loisirs, sante
    });
    console.log('🔍 Catégories personnalisées reçues:', customCategories);

    // Calculer les nouveaux totaux
    const depenses_fixes = Number(loyer||0) + Number(electricite||0) + Number(eau||0) + Number(internet||0);
    const depenses_variables = Number(nourriture||0) + Number(transport||0) + Number(loisirs||0) + Number(sante||0);
    
    // Ajouter les catégories personnalisées au total
    let depenses_personnalisees = 0;
    const categories_personnalisees = {};
    
    Object.entries(customCategories).forEach(([categoryName, amount]) => {
        const numAmount = Number(amount);
        if (categoryName !== 'autre' && numAmount > 0) {
            categories_personnalisees[categoryName] = numAmount;
            depenses_personnalisees += numAmount;
        }
        // Les catégories avec des valeurs <= 0 ou nulles ne sont pas ajoutées
    });
    
    const total_depenses_calc = depenses_fixes + depenses_variables + depenses_personnalisees;

    console.log('🔍 Calculs:', {
        depenses_fixes, depenses_variables, depenses_personnalisees, total_depenses_calc,
        categories_personnalisees
    });

    // Récupérer les revenus actuels et les catégories personnalisées existantes
    db.query('SELECT revenus_mensuels, revenu_supplementaire, a_credit, montant_credit, categories_personnalisees FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1', [utilisateur_id], (err, results) => {
        if (err) {
            console.error('❌ Erreur lors de la récupération des données:', err);
            return res.status(500).json({ error: err.message });
        }
        if (!results || results.length === 0) {
            console.error('❌ Aucun questionnaire trouvé pour utilisateur:', utilisateur_id);
            return res.status(404).json({ error: 'Questionnaire non trouvé' });
        }

        console.log('🔍 Données actuelles récupérées:', results[0]);

        const currentData = results[0];
        const total_revenus = Number(currentData.revenus_mensuels || 0) + Number(currentData.revenu_supplementaire || 0);
        const remboursements = Number(currentData.a_credit ? currentData.montant_credit : 0) || 0;
        const capacite_epargne = total_revenus - total_depenses_calc - remboursements;

        // Fusionner avec les catégories personnalisées existantes
        let existingCustomCategories = {};
        if (currentData.categories_personnalisees) {
            try {
                existingCustomCategories = JSON.parse(currentData.categories_personnalisees);
            } catch (e) {
                console.warn('⚠️ Erreur parsing JSON categories_personnalisees:', e);
                existingCustomCategories = {};
            }
        }

        // Remplacer complètement les catégories personnalisées (pas de fusion)
        // Cela permet de supprimer les catégories qui ne sont plus présentes
        const updatedCustomCategories = categories_personnalisees;
        const categories_personnalisees_json = JSON.stringify(updatedCustomCategories);

        console.log('🔍 Calculs finaux:', {
            total_revenus, remboursements, capacite_epargne,
            existingCustomCategories, updatedCustomCategories
        });

        // Mettre à jour les dépenses
        const updateQuery = `
            UPDATE questionnaire 
            SET loyer = ?, electricite = ?, eau = ?, internet = ?, 
                nourriture = ?, transport = ?, loisirs = ?, sante = ?,
                total_depenses = ?, capacite_epargne = ?, categories_personnalisees = ?
            WHERE utilisateur_id = ? AND id = (SELECT id FROM (SELECT id FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1) as temp)
        `;
        
        const updateValues = [
            Number(loyer)||0, Number(electricite)||0, Number(eau)||0, Number(internet)||0,
            Number(nourriture)||0, Number(transport)||0, Number(loisirs)||0, Number(sante)||0,
            total_depenses_calc, capacite_epargne, categories_personnalisees_json, utilisateur_id, utilisateur_id
        ];

        console.log('🔍 Requête UPDATE:', updateQuery);
        console.log('🔍 Valeurs UPDATE:', updateValues);
        
        db.query(updateQuery, updateValues, (updateErr) => {
            if (updateErr) {
                console.error('❌ Erreur lors de la mise à jour:', updateErr);
                return res.status(500).json({ error: updateErr.message });
            }
            
            console.log('✅ Mise à jour réussie');
            res.json({ 
                message: 'Dépenses mises à jour avec succès',
                total_depenses: total_depenses_calc,
                capacite_epargne: capacite_epargne,
                categories_personnalisees: updatedCustomCategories
            });
        });
    });
});

// 📝 Mettre à jour les revenus
router.put('/update-income', (req, res) => {
    console.log('🔍 Début de mise à jour des revenus');
    console.log('🔍 Utilisateur ID reçu:', req.user.id);
    
    const { income } = req.body;
    const utilisateur_id = req.user.id;
    
    if (!income || isNaN(Number(income))) {
        return res.status(400).json({ error: 'Montant de revenu invalide' });
    }
    
    // Vérifier si l'utilisateur existe dans la base de données
    db.query('SELECT id FROM utilisateurs WHERE id = ?', [utilisateur_id], (err, results) => {
        if (err) {
            console.error('❌ Erreur lors de la vérification utilisateur:', err);
            return res.status(500).json({ message: 'Erreur serveur' });
        }
        
        if (results.length === 0) {
            console.error('❌ Utilisateur non trouvé dans la base de données. ID:', utilisateur_id);
            return res.status(404).json({ message: 'Utilisateur non trouvé. Veuillez vous reconnecter.' });
        }
        
        // Récupérer le questionnaire le plus récent
        db.query('SELECT id, revenus_mensuels, revenu_supplementaire FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1', [utilisateur_id], (err, results) => {
            if (err) {
                console.error('❌ Erreur lors de la récupération du questionnaire:', err);
                return res.status(500).json({ error: err.message });
            }
            
            if (results.length === 0) {
                console.error('❌ Aucun questionnaire trouvé pour utilisateur:', utilisateur_id);
                return res.status(404).json({ error: 'Questionnaire non trouvé' });
            }
            
            const currentData = results[0];
            const newRevenuSupplementaire = Number(currentData.revenu_supplementaire || 0) + Number(income);
            
            // Mettre à jour le revenu supplémentaire
            const updateQuery = `
                UPDATE questionnaire 
                SET revenu_supplementaire = ?, updated_at = CURRENT_TIMESTAMP
                WHERE utilisateur_id = ? AND id = ?
            `;
            
            const updateValues = [newRevenuSupplementaire, utilisateur_id, currentData.id];
            
            console.log('🔍 Requête UPDATE revenus:', updateQuery);
            console.log('🔍 Valeurs UPDATE revenus:', updateValues);
            
            db.query(updateQuery, updateValues, (updateErr) => {
                if (updateErr) {
                    console.error('❌ Erreur lors de la mise à jour des revenus:', updateErr);
                    return res.status(500).json({ error: updateErr.message });
                }
                
                console.log('✅ Mise à jour des revenus réussie');
                res.json({ 
                    message: 'Revenus mis à jour avec succès',
                    revenu_supplementaire: newRevenuSupplementaire,
                    revenu_total: Number(currentData.revenus_mensuels || 0) + newRevenuSupplementaire
                });
            });
        });
    });
});

// Route pour mettre à jour les revenus du questionnaire
router.put('/update-questionnaire-income', (req, res) => {
  console.log('🔍 update-questionnaire-income appelé avec:', req.body);
  const utilisateur_id = req.user.id;
  
  const { revenus_mensuels, revenu_supplementaire } = req.body;
  
  if (revenus_mensuels === undefined || revenu_supplementaire === undefined) {
    return res.status(400).json({ error: 'Champs revenus_mensuels et revenu_supplementaire requis' });
  }

  // Récupérer le questionnaire le plus récent
  db.query('SELECT id, total_revenus, total_depenses FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1', [utilisateur_id], (err, results) => {
    if (err) {
      console.error('❌ Erreur lors de la récupération du questionnaire:', err);
      return res.status(500).json({ error: err.message });
    }
    
    if (results.length === 0) {
      console.error('❌ Aucun questionnaire trouvé pour utilisateur:', utilisateur_id);
      return res.status(404).json({ error: 'Questionnaire non trouvé' });
    }
    
    const currentData = results[0];
    const newTotalRevenus = Number(revenus_mensuels) + Number(revenu_supplementaire);
    const newCapaciteEpargne = newTotalRevenus - Number(currentData.total_depenses);
    
    // Mettre à jour les revenus du questionnaire
    const updateQuery = `
      UPDATE questionnaire 
      SET revenus_mensuels = ?, revenu_supplementaire = ?, total_revenus = ?, capacite_epargne = ?, updated_at = CURRENT_TIMESTAMP
      WHERE utilisateur_id = ? AND id = ?
    `;
    
    const updateValues = [Number(revenus_mensuels), Number(revenu_supplementaire), newTotalRevenus, newCapaciteEpargne, utilisateur_id, currentData.id];
    
    console.log('🔍 Requête UPDATE revenus questionnaire:', updateQuery);
    console.log('🔍 Valeurs UPDATE revenus questionnaire:', updateValues);
    
    db.query(updateQuery, updateValues, (updateErr) => {
      if (updateErr) {
        console.error('❌ Erreur lors de la mise à jour des revenus du questionnaire:', updateErr);
        return res.status(500).json({ error: updateErr.message });
      }
      
      console.log('✅ Revenus du questionnaire mis à jour avec succès');
      res.json({ 
        message: 'Revenus du questionnaire mis à jour avec succès',
        revenus_mensuels: Number(revenus_mensuels),
        revenu_supplementaire: Number(revenu_supplementaire),
        total_revenus: newTotalRevenus,
        capacite_epargne: newCapaciteEpargne
      });
    });
  });
});

module.exports = router;