const mysql = require('mysql2');
require('dotenv').config();

// Configuration de la base de données
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'tasyir_db'
});

// Fonction pour réinitialiser le questionnaire
function resetQuestionnaire(userId) {
  console.log('🔄 Début de la réinitialisation du questionnaire...');
  
  // Supprimer les entrées existantes du questionnaire
  const deleteQuery = 'DELETE FROM questionnaire WHERE utilisateur_id = ?';
  
  db.query(deleteQuery, [userId], (err, results) => {
    if (err) {
      console.error('❌ Erreur lors de la suppression:', err);
      return;
    }
    
    console.log(`✅ ${results.affectedRows} entrée(s) supprimée(s) du questionnaire`);
    
    // Mettre à jour le flag utilisateur
    const updateUserQuery = 'UPDATE utilisateurs SET questionnaire_rempli = 0 WHERE id = ?';
    
    db.query(updateUserQuery, [userId], (err, results) => {
      if (err) {
        console.error('❌ Erreur lors de la mise à jour utilisateur:', err);
        return;
      }
      
      console.log(`✅ Utilisateur mis à jour: ${results.affectedRows} ligne(s) affectée(s)`);
      console.log('🎉 Questionnaire réinitialisé avec succès !');
      console.log('💡 L\'utilisateur peut maintenant soumettre un nouveau questionnaire.');
      
      db.end();
    });
  });
}

// Fonction pour lister tous les utilisateurs
function listUsers() {
  console.log('👥 Liste des utilisateurs:');
  
  const query = 'SELECT id, nom, prenom, email, questionnaire_rempli FROM utilisateurs';
  
  db.query(query, (err, results) => {
    if (err) {
      console.error('❌ Erreur lors de la récupération des utilisateurs:', err);
      return;
    }
    
    if (results.length === 0) {
      console.log('📭 Aucun utilisateur trouvé');
      return;
    }
    
    results.forEach(user => {
      const status = user.questionnaire_rempli ? '✅ Rempli' : '❌ Non rempli';
      console.log(`ID: ${user.id} | ${user.prenom} ${user.nom} | ${user.email} | ${status}`);
    });
    
    console.log('\n💡 Pour réinitialiser un questionnaire, utilisez:');
    console.log('node reset_questionnaire.js <user_id>');
  });
}

// Gestion des arguments de ligne de commande
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('🔍 Aucun ID utilisateur fourni. Affichage de la liste des utilisateurs...\n');
  listUsers();
} else {
  const userId = parseInt(args[0]);
  
  if (isNaN(userId)) {
    console.error('❌ ID utilisateur invalide. Veuillez fournir un nombre.');
    process.exit(1);
  }
  
  console.log(`🔄 Réinitialisation du questionnaire pour l'utilisateur ID: ${userId}`);
  resetQuestionnaire(userId);
}
