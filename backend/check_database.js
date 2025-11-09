const mysql = require('mysql2');

// Configuration de la base de données
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'taysir'
});

async function checkDatabase() {
  try {
    console.log('🔍 Vérification de la base de données...');
    
    // Vérifier la structure de la table questionnaire
    db.query('DESCRIBE questionnaire', (err, results) => {
      if (err) {
        console.error('❌ Erreur lors de la vérification de la table:', err);
        return;
      }
      
      console.log('📋 Structure de la table questionnaire:');
      results.forEach(row => {
        console.log(`  - ${row.Field}: ${row.Type} ${row.Null === 'YES' ? '(NULL)' : '(NOT NULL)'}`);
      });
      
      // Vérifier les données existantes
      db.query('SELECT id, utilisateur_id, categories_personnalisees, total_depenses FROM questionnaire ORDER BY id DESC LIMIT 5', (err, rows) => {
        if (err) {
          console.error('❌ Erreur lors de la récupération des données:', err);
          return;
        }
        
        console.log('\n📊 Données récentes dans la table questionnaire:');
        rows.forEach(row => {
          console.log(`  - ID: ${row.id}, User: ${row.utilisateur_id}, Total: ${row.total_depenses}`);
          console.log(`    Catégories personnalisées: ${row.categories_personnalisees || 'NULL'}`);
        });
        
        // Vérifier s'il y a des catégories personnalisées
        const hasCustomCategories = rows.some(row => row.categories_personnalisees && row.categories_personnalisees !== 'null');
        
        if (!hasCustomCategories) {
          console.log('\n⚠️ Aucune catégorie personnalisée trouvée dans la base de données.');
          console.log('💡 Pour tester, ajoutez une dépense avec catégorie "Autre" via l\'interface.');
        } else {
          console.log('\n✅ Des catégories personnalisées existent dans la base de données.');
        }
        
        db.end();
      });
    });
    
  } catch (error) {
    console.error('❌ Erreur:', error);
    db.end();
  }
}

checkDatabase();
