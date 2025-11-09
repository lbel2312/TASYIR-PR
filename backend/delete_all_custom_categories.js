const db = require('./models/database');

console.log('🗑️ Suppression de TOUTES les catégories personnalisées...');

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

      // Supprimer TOUTES les catégories personnalisées
      if (Object.keys(categories).length > 0) {
        console.log(`🗑️ Suppression de toutes les catégories personnalisées pour le questionnaire ${row.id}`);
        
        // Mettre à jour avec un objet vide
        db.query('UPDATE questionnaire SET categories_personnalisees = ? WHERE id = ?', ['{}', row.id], (updateErr) => {
          if (updateErr) {
            console.error(`❌ Erreur lors de la mise à jour du questionnaire ${row.id}:`, updateErr);
          } else {
            console.log(`✅ Questionnaire ${row.id} nettoyé - toutes les catégories supprimées`);
          }
        });
      } else {
        console.log(`✅ Questionnaire ${row.id} déjà propre (aucune catégorie personnalisée)`);
      }
    } catch (parseErr) {
      console.error(`❌ Erreur parsing JSON pour le questionnaire ${row.id}:`, parseErr);
    }
  });

  console.log('🗑️ Suppression de toutes les catégories personnalisées terminée !');
  process.exit(0);
});
