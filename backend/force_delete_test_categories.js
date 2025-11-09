const db = require('./models/database');

console.log('🗑️ Suppression forcée des catégories test et testt...');

// Récupérer tous les questionnaires avec des catégories personnalisées
db.query('SELECT id, utilisateur_id, categories_personnalisees FROM questionnaire WHERE categories_personnalisees IS NOT NULL', (err, results) => {
  if (err) {
    console.error('❌ Erreur lors de la récupération des questionnaires:', err);
    return;
  }

  console.log(`🔍 ${results.length} questionnaires trouvés`);

  results.forEach((row) => {
    try {
      let categories = {};
      if (row.categories_personnalisees && row.categories_personnalisees !== '{}') {
        categories = JSON.parse(row.categories_personnalisees);
      }
      
      console.log(`📊 Questionnaire ${row.id} (utilisateur ${row.utilisateur_id}):`, categories);

      // Supprimer spécifiquement les catégories test et testt
      const cleanedCategories = {};
      let hasChanges = false;
      
      Object.entries(categories).forEach(([categoryName, value]) => {
        if (categoryName.toLowerCase() === 'test' || categoryName.toLowerCase() === 'testt') {
          console.log(`🗑️ Suppression forcée de la catégorie "${categoryName}"`);
          hasChanges = true;
        } else if (value && Number(value) > 0) {
          cleanedCategories[categoryName] = Number(value);
        }
      });

      // Mettre à jour la base de données si des changements ont été effectués
      if (hasChanges || Object.keys(categories).length !== Object.keys(cleanedCategories).length) {
        const cleanedJson = JSON.stringify(cleanedCategories);
        db.query('UPDATE questionnaire SET categories_personnalisees = ? WHERE id = ?', [cleanedJson, row.id], (updateErr) => {
          if (updateErr) {
            console.error(`❌ Erreur lors de la mise à jour du questionnaire ${row.id}:`, updateErr);
          } else {
            console.log(`✅ Questionnaire ${row.id} nettoyé:`, cleanedCategories);
          }
        });
      } else {
        console.log(`✅ Questionnaire ${row.id} déjà propre`);
      }
    } catch (parseErr) {
      console.error(`❌ Erreur parsing JSON pour le questionnaire ${row.id}:`, parseErr);
    }
  });

  console.log('🗑️ Suppression forcée terminée !');
  process.exit(0);
});
