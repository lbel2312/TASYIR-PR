const db = require('./models/database');

async function checkUsers() {
    console.log('👥 Vérification des utilisateurs...\n');
    
    try {
        const query = 'SELECT id, nom, prenom, email FROM utilisateurs ORDER BY id';
        
        db.query(query, (err, results) => {
            if (err) {
                console.error('❌ Erreur:', err);
                return;
            }
            
            console.log('📋 Utilisateurs dans la base de données:');
            results.forEach(user => {
                console.log(`  ID ${user.id}: ${user.prenom} ${user.nom} (${user.email})`);
            });
            
            if (results.length === 0) {
                console.log('❌ Aucun utilisateur trouvé');
            } else {
                console.log(`\n✅ ${results.length} utilisateur(s) trouvé(s)`);
                console.log('\n💡 Pour tester, utilisez les identifiants du premier utilisateur');
            }
            
            process.exit(0);
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
        process.exit(1);
    }
}

checkUsers();
