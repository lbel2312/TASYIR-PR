const db = require('./models/database');

// Déboguer les objectifs dans la base de données
async function debugGoals() {
    console.log('🔍 Débogage des objectifs dans la base de données...\n');
    
    try {
        // Vérifier la structure de la table
        console.log('📋 Structure de la table financial_goals:');
        db.query('DESCRIBE financial_goals', (err, structure) => {
            if (err) {
                console.error('❌ Erreur structure:', err);
                return;
            }
            console.log(structure);
            
            // Vérifier tous les objectifs (tous utilisateurs)
            console.log('\n📊 Tous les objectifs dans la base:');
            db.query('SELECT * FROM financial_goals ORDER BY created_at DESC', (err, allGoals) => {
                if (err) {
                    console.error('❌ Erreur récupération:', err);
                    return;
                }
                
                console.log('Nombre total d\'objectifs:', allGoals.length);
                allGoals.forEach((goal, index) => {
                    console.log(`${index + 1}. ID: ${goal.id}, User: ${goal.utilisateur_id}, Title: ${goal.title}, Status: ${goal.status}`);
                });
                
                // Vérifier spécifiquement l'utilisateur 1
                console.log('\n👤 Objectifs pour utilisateur 1:');
                db.query('SELECT * FROM financial_goals WHERE utilisateur_id = 1', (err, userGoals) => {
                    if (err) {
                        console.error('❌ Erreur utilisateur 1:', err);
                        return;
                    }
                    
                    console.log('Objectifs utilisateur 1:', userGoals.length);
                    userGoals.forEach((goal, index) => {
                        console.log(`${index + 1}. ${goal.title} (${goal.status}) - ${goal.target_amount} DH`);
                    });
                });
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
    }
}

debugGoals();
