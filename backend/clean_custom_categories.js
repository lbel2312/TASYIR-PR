const db = require('./models/database');

console.log('🧹 Début du nettoyage des catégories personnalisées...');

// Récupérer tous les questionnaires avec des catégories personnalisées
db.query('SELECT id, utilisateur_id, categories_personnalisees FROM questionnaire WHERE categories_personnalisees IS NOT NULL AND categories_personnalisees != "{}"', (err, results) => {
  if (err) {
    console.error('❌ Erreur lors de la récupération des questionnaires:', err);
    return;
  }

  console.log(`🔍 ${results.length} questionnaires avec des catégories personnalisées trouvés`);

  results.forEach((row, index) => {
    try {
      const categories = JSON.parse(row.categories_personnalisees);
      console.log(`📊 Questionnaire ${row.id} (utilisateur ${row.utilisateur_id}):`, categories);

      // Nettoyer les catégories avec des valeurs nulles, vides ou 0
      const cleanedCategories = {};
      Object.entries(categories).forEach(([categoryName, value]) => {
        if (value && Number(value) > 0) {
          cleanedCategories[categoryName] = Number(value);
        } else {
          console.log(`🗑️ Suppression de la catégorie "${categoryName}" (valeur: ${value})`);
        }
      });

      // Mettre à jour la base de données si des changements ont été effectués
      if (JSON.stringify(categories) !== JSON.stringify(cleanedCategories)) {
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

  console.log('🧹 Nettoyage terminé !');
  process.exit(0);
});
