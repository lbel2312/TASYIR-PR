const axios = require('axios');

async function debugApiData() {
    console.log('🔍 Debug des données API...\n');
    
    try {
        // Simuler une requête API comme le frontend
        const token = 'your-token-here'; // Remplacez par un vrai token si nécessaire
        
        // Test direct de l'endpoint overview
        console.log('📡 Test de l\'endpoint /api/questionnaire-overview/overview...');
        
        // Pour le test, utilisons directement la base de données
        const db = require('./models/database');
        
        // 1. Vérifier les données du questionnaire
        const questionnaireQuery = `
            SELECT * FROM questionnaire 
            WHERE utilisateur_id = 1 
            ORDER BY created_at DESC 
            LIMIT 1
        `;
        
        db.query(questionnaireQuery, (err, questionnaireRows) => {
            if (err) {
                console.error('❌ Erreur questionnaire:', err);
                return;
            }
            
            if (questionnaireRows.length > 0) {
                const q = questionnaireRows[0];
                console.log('📋 Données questionnaire:');
                console.log('   - total_revenus:', q.total_revenus);
                console.log('   - total_depenses:', q.total_depenses);
                console.log('   - revenus_mensuels:', q.revenus_mensuels);
                console.log('   - revenu_supplementaire:', q.revenu_supplementaire);
                console.log('   - reserve:', q.reserve);
                console.log('   - capacite_epargne:', q.capacite_epargne);
                
                // Calculer ce que devrait retourner l'API
                const totalRevenus = Number(q.total_revenus) || 0;
                const totalDepenses = Number(q.total_depenses) || 0;
                const revenusMensuels = Number(q.revenus_mensuels) || 0;
                const revenuSupplementaire = Number(q.revenu_supplementaire) || 0;
                const reserve = Number(q.reserve) || 0;
                
                console.log('\n🧮 Calculs:');
                console.log('   - Capacité brute (revenus - dépenses):', totalRevenus - totalDepenses);
                console.log('   - Revenus totaux (mensuel + supplémentaire):', revenusMensuels + revenuSupplementaire);
                
            } else {
                console.log('❌ Aucune donnée questionnaire trouvée');
            }
            
            // 2. Vérifier les transactions
            const transactionsQuery = 'SELECT COALESCE(SUM(amount), 0) AS balance FROM transactions WHERE utilisateur_id = 1';
            db.query(transactionsQuery, (err, transactionRows) => {
                if (err) {
                    console.error('❌ Erreur transactions:', err);
                    return;
                }
                
                const realBalance = Number(transactionRows[0]?.balance || 0);
                console.log('\n💰 Solde réel (transactions):', realBalance, 'DH');
                
                // 3. Vérifier les objectifs
                const goalsQuery = `
                    SELECT id, title, target_amount, current_amount, due_date, status
                    FROM financial_goals 
                    WHERE utilisateur_id = 1 AND status = 'active'
                `;
                
                db.query(goalsQuery, (err, goalRows) => {
                    if (err) {
                        console.error('❌ Erreur objectifs:', err);
                        return;
                    }
                    
                    console.log('\n🎯 Objectifs actifs:', goalRows.length);
                    
                    if (goalRows.length > 0) {
                        let totalEngagements = 0;
                        const today = new Date();
                        
                        goalRows.forEach(goal => {
                            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
                            if (goal.due_date) {
                                const due = new Date(goal.due_date);
                                if (due > today) {
                                    const months = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
                                    const monthly = remaining / months;
                                    totalEngagements += monthly;
                                    console.log(`   - ${goal.title}: ${monthly.toFixed(2)} DH/mois`);
                                }
                            }
                        });
                        
                        console.log('📈 Total engagements mensuels:', totalEngagements.toFixed(2), 'DH');
                        
                        // Calcul final
                        const reserve = 5000; // D'après l'interface
                        const budgetDisponible = realBalance + reserve;
                        const soldeReelApresObjectifs = Math.max(0, budgetDisponible - reserve - totalEngagements);
                        
                        console.log('\n🎯 Calcul final:');
                        console.log('   - Budget disponible:', budgetDisponible.toFixed(2), 'DH');
                        console.log('   - Réserve:', reserve, 'DH');
                        console.log('   - Solde réel après objectifs:', soldeReelApresObjectifs.toFixed(2), 'DH');
                        
                    } else {
                        console.log('   - Aucun objectif actif');
                        
                        // Calcul sans objectifs
                        const reserve = 5000;
                        const budgetDisponible = realBalance + reserve;
                        const soldeReelApresObjectifs = Math.max(0, budgetDisponible - reserve);
                        
                        console.log('\n🎯 Calcul sans objectifs:');
                        console.log('   - Budget disponible:', budgetDisponible.toFixed(2), 'DH');
                        console.log('   - Réserve:', reserve, 'DH');
                        console.log('   - Solde réel après objectifs:', soldeReelApresObjectifs.toFixed(2), 'DH');
                        
                        console.log('\n🚨 PROBLÈME:');
                        console.log('   - Interface affiche: 818.217,60 MAD');
                        console.log('   - Calcul correct devrait être:', soldeReelApresObjectifs.toFixed(2), 'DH');
                        console.log('   - Différence:', (818217.60 - soldeReelApresObjectifs).toFixed(2), 'MAD');
                    }
                    
                    console.log('\n✅ Debug terminé');
                });
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error.message);
    }
}

debugApiData();
