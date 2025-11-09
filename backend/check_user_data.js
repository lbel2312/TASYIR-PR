const db = require('./models/database');

async function checkUserData() {
    console.log('🔍 Vérification des données de l\'utilisateur BEL Loubna...\n');
    
    try {
        // 1. Vérifier l'utilisateur
        console.log('👤 Informations utilisateur:');
        const userQuery = `SELECT * FROM utilisateurs WHERE nom = 'BEL' AND prenom = 'Loubna'`;
        db.query(userQuery, (err, users) => {
            if (err) {
                console.error('❌ Erreur:', err);
                return;
            }
            
            if (users.length === 0) {
                console.log('❌ Utilisateur BEL Loubna non trouvé');
                return;
            }
            
            const user = users[0];
            console.log(`✅ Utilisateur trouvé: ID=${user.id}, Email=${user.email}`);
            
            // 2. Vérifier les transactions
            console.log('\n💰 Transactions existantes:');
            const transactionsQuery = `SELECT * FROM transactions WHERE utilisateur_id = ? ORDER BY date DESC LIMIT 10`;
            db.query(transactionsQuery, [user.id], (err, transactions) => {
                if (err) {
                    console.error('❌ Erreur transactions:', err);
                    return;
                }
                
                console.log(`📊 Nombre de transactions: ${transactions.length}`);
                transactions.forEach(t => {
                    console.log(`  - ${t.date}: ${t.type} ${t.amount} DH (${t.category}) - ${t.description}`);
                });
                
                // 3. Vérifier le questionnaire
                console.log('\n📋 Questionnaire:');
                const questionnaireQuery = `SELECT * FROM questionnaire WHERE utilisateur_id = ?`;
                db.query(questionnaireQuery, [user.id], (err, questionnaire) => {
                    if (err) {
                        console.error('❌ Erreur questionnaire:', err);
                        return;
                    }
                    
                    if (questionnaire.length > 0) {
                        const q = questionnaire[0];
                        console.log(`✅ Questionnaire rempli:`);
                        console.log(`  - Revenus mensuels: ${q.revenus_mensuels} DH`);
                        console.log(`  - Dépenses mensuelles: ${q.depense_mensuelle} DH`);
                        console.log(`  - Capacité d'épargne: ${q.capacite_epargne} DH`);
                        console.log(`  - Loyer: ${q.loyer} DH`);
                        console.log(`  - Nourriture: ${q.nourriture} DH`);
                        console.log(`  - Transport: ${q.transport} DH`);
                    } else {
                        console.log('❌ Aucun questionnaire trouvé');
                    }
                    
                    // 4. Vérifier les objectifs
                    console.log('\n🎯 Objectifs financiers:');
                    const goalsQuery = `SELECT * FROM financial_goals WHERE utilisateur_id = ?`;
                    db.query(goalsQuery, [user.id], (err, goals) => {
                        if (err) {
                            console.error('❌ Erreur objectifs:', err);
                            return;
                        }
                        
                        console.log(`📈 Nombre d'objectifs: ${goals.length}`);
                        goals.forEach(g => {
                            console.log(`  - ${g.title}: ${g.current_amount}/${g.target_amount} DH (${g.status})`);
                        });
                        
                        process.exit(0);
                    });
                });
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
        process.exit(1);
    }
}

checkUserData();
