const mysql = require('mysql2');

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'tasyir_db'
});

async function showCustomCategories() {
  try {
    console.log('🔍 Recherche des catégories personnalisées dans la base de données...');
    
    // Vérifier la structure de la colonne categories_personnalisees
    db.query('DESCRIBE questionnaire', (err, results) => {
      if (err) {
        console.error('❌ Erreur lors de la vérification de la table:', err);
        return;
      }
      
      console.log('📋 Structure de la table questionnaire:');
      results.forEach(row => {
        if (row.Field === 'categories_personnalisees') {
          console.log(`  - ${row.Field}: ${row.Type} ${row.Null === 'YES' ? '(NULL autorisé)' : '(NOT NULL)'}`);
        }
      });
      
      // Afficher toutes les entrées avec leurs catégories personnalisées
      db.query('SELECT id, utilisateur_id, total_depenses, categories_personnalisees FROM questionnaire ORDER BY id DESC', (err, rows) => {
        if (err) {
          console.error('❌ Erreur lors de la récupération des données:', err);
          return;
        }
        
        console.log('\n📊 Toutes les entrées dans la table questionnaire:');
        console.log('=' .repeat(80));
        
        rows.forEach((row, index) => {
          console.log(`\n📝 Entrée #${index + 1}:`);
          console.log(`   ID: ${row.id}`);
          console.log(`   Utilisateur ID: ${row.utilisateur_id}`);
          console.log(`   Total dépenses: ${row.total_depenses} MAD`);
          console.log(`   Catégories personnalisées: ${row.categories_personnalisees || 'NULL'}`);
          
          // Si des catégories personnalisées existent, les parser et afficher
          if (row.categories_personnalisees && row.categories_personnalisees !== 'null') {
            try {
              const customCategories = JSON.parse(row.categories_personnalisees);
              console.log(`   📋 Catégories détaillées:`);
              Object.entries(customCategories).forEach(([categoryName, amount]) => {
                console.log(`      - ${categoryName}: ${amount} MAD`);
              });
            } catch (e) {
              console.log(`   ⚠️ Erreur parsing JSON: ${e.message}`);
            }
          }
        });
        
        // Compter les entrées avec des catégories personnalisées
        const entriesWithCustomCategories = rows.filter(row => 
          row.categories_personnalisees && 
          row.categories_personnalisees !== 'null' && 
          row.categories_personnalisees !== ''
        );
        
        console.log('\n📈 Statistiques:');
        console.log(`   Total entrées: ${rows.length}`);
        console.log(`   Entrées avec catégories personnalisées: ${entriesWithCustomCategories.length}`);
        
        if (entriesWithCustomCategories.length === 0) {
          console.log('\n💡 Aucune catégorie personnalisée trouvée.');
          console.log('   Pour tester, ajoutez une dépense avec catégorie "Autre" via l\'interface web.');
        }
        
        db.end();
      });
    });
    
  } catch (error) {
    console.error('❌ Erreur:', error);
    db.end();
  }
}

showCustomCategories();
