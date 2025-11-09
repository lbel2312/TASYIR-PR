const db = require('./models/database');

// Vérifier les données réelles de l'utilisateur
async function checkRealData() {
    console.log('🔍 Vérification des données réelles...\n');
    
    try {
        // Récupérer les objectifs actifs
        const goalsQuery = `
            SELECT id, title, target_amount, current_amount, due_date, status, reserved_amount_used
            FROM financial_goals 
            WHERE utilisateur_id = 1 AND status = 'active'
            ORDER BY created_at DESC
        `;
        
        db.query(goalsQuery, (err, goals) => {
            if (err) {
                console.error('❌ Erreur lors de la récupération des objectifs:', err);
                return;
            }
            
            console.log('📊 Objectifs actifs trouvés:', goals.length);
            goals.forEach((goal, index) => {
                console.log(`   ${index + 1}. ${goal.title}: ${goal.target_amount} DH (${goal.current_amount} DH épargné)`);
            });
            
            // Récupérer le solde réel
            const balanceQuery = 'SELECT COALESCE(SUM(amount), 0) AS balance FROM transactions WHERE utilisateur_id = 1';
            db.query(balanceQuery, (err, balanceResult) => {
                if (err) {
                    console.error('❌ Erreur lors de la récupération du solde:', err);
                    return;
                }
                
                const soldeReel = balanceResult[0]?.balance || 0;
                console.log('\n💰 Solde réel:', soldeReel, 'DH');
                
                // Calculer les engagements mensuels
                const today = new Date();
                let totalEngagements = 0;
                
                goals.forEach(goal => {
                    if (goal.due_date) {
                        const due = new Date(goal.due_date);
                        if (due > today) {
                            const months = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
                            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
                            const monthly = remaining / months;
                            totalEngagements += monthly;
                        }
                    }
                });
                
                console.log('📈 Engagements mensuels totaux:', totalEngagements, 'DH');
                console.log('📊 Solde réel après objectifs:', soldeReel - totalEngagements, 'DH');
                
                if (soldeReel - totalEngagements <= 0) {
                    console.log('🚨 PROBLÈME: Le solde réel après objectifs est insuffisant!');
                    console.log('🚨 Aucun nouvel objectif ne devrait être autorisé sans budget supplémentaire.');
                } else {
                    console.log('✅ Le solde réel après objectifs est suffisant pour de nouveaux objectifs.');
                }
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
    }
}

checkRealData();
