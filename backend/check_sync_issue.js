const db = require('./models/database');

async function checkSyncIssue() {
    console.log('🔍 Vérification de la synchronisation des données...\n');
    
    try {
        // 1. Vérifier les transactions (solde réel)
        const balanceQuery = 'SELECT COALESCE(SUM(amount), 0) AS balance FROM transactions WHERE utilisateur_id = 1';
        db.query(balanceQuery, (err, balanceResult) => {
            if (err) {
                console.error('❌ Erreur balance:', err);
                return;
            }
            
            const soldeReel = balanceResult[0]?.balance || 0;
            console.log('💰 Solde réel (transactions):', soldeReel, 'DH');
            
            // 2. Vérifier les objectifs actifs
            const goalsQuery = `
                SELECT id, title, target_amount, current_amount, due_date, status, created_at
                FROM financial_goals 
                WHERE utilisateur_id = 1 AND status = 'active'
                ORDER BY created_at DESC
            `;
            
            db.query(goalsQuery, (err, goals) => {
                if (err) {
                    console.error('❌ Erreur objectifs:', err);
                    return;
                }
                
                console.log('\n📊 Objectifs actifs trouvés:', goals.length);
                
                if (goals.length > 0) {
                    let totalObjectifs = 0;
                    let totalEngagements = 0;
                    const today = new Date();
                    
                    goals.forEach(goal => {
                        const remaining = Math.max(0, goal.target_amount - goal.current_amount);
                        totalObjectifs += remaining;
                        
                        if (goal.due_date) {
                            const due = new Date(goal.due_date);
                            if (due > today) {
                                const months = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
                                const monthly = remaining / months;
                                totalEngagements += monthly;
                            }
                        }
                        
                        console.log(`   - ${goal.title}: ${goal.target_amount} DH (${remaining} DH restants)`);
                        console.log(`     Créé le: ${goal.created_at}`);
                    });
                    
                    console.log('\n📈 Total objectifs restants:', totalObjectifs, 'DH');
                    console.log('📈 Engagements mensuels totaux:', totalEngagements.toFixed(2), 'DH');
                    console.log('📊 Solde réel après objectifs:', (soldeReel - totalEngagements).toFixed(2), 'DH');
                    
                    // Vérifier la cohérence
                    if (totalObjectifs > soldeReel) {
                        console.log('🚨 PROBLÈME: Total objectifs > Solde réel !');
                        console.log('🚨 Cette situation ne devrait pas exister selon la validation.');
                    }
                }
                
                // 3. Vérifier le questionnaire (pour la réserve)
                const questionnaireQuery = `
                    SELECT reserve, revenus_mensuels, revenu_supplementaire, total_depenses
                    FROM questionnaire 
                    WHERE utilisateur_id = 1 
                    ORDER BY created_at DESC 
                    LIMIT 1
                `;
                
                db.query(questionnaireQuery, (err, questionnaireResult) => {
                    if (err) {
                        console.error('❌ Erreur questionnaire:', err);
                        return;
                    }
                    
                    if (questionnaireResult.length > 0) {
                        const q = questionnaireResult[0];
                        console.log('\n📋 Dernière réponse questionnaire:');
                        console.log('   - Réserve:', q.reserve, 'DH');
                        console.log('   - Revenus mensuels:', q.revenus_mensuels, 'DH');
                        console.log('   - Revenus supplémentaires:', q.revenu_supplementaire, 'DH');
                        console.log('   - Total dépenses:', q.total_depenses, 'DH');
                        
                        const revenusTotaux = (q.revenus_mensuels || 0) + (q.revenu_supplementaire || 0);
                        const capaciteBrute = revenusTotaux - (q.total_depenses || 0);
                        console.log('   - Capacité brute:', capaciteBrute, 'DH');
                    } else {
                        console.log('\n❌ Aucune réponse questionnaire trouvée');
                    }
                    
                    console.log('\n✅ Vérification terminée');
                });
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
    }
}

checkSyncIssue();
