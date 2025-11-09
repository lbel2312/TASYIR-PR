const mysql = require('mysql2');
require('dotenv').config();

// Configuration de la base de données
const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'taysir_db'
});

// Fonction pour ajouter les colonnes manquantes
const fixDatabaseStructure = () => {
  console.log('🔧 Début de la correction de la structure de la base de données...');
  
  // Colonnes à vérifier et ajouter
  const columnsToAdd = [
    { name: 'a_credit', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
    { name: 'montant_credit', type: 'DECIMAL(12,2) NOT NULL DEFAULT 0' },
    { name: 'depense_mensuelle', type: 'DECIMAL(12,2) NOT NULL DEFAULT 0' },
    { name: 'frequence_depenses', type: 'VARCHAR(50)' },
    { name: 'tolerance_risque', type: 'VARCHAR(50)' }
  ];

  let columnsProcessed = 0;

  columnsToAdd.forEach(column => {
    // Vérifier si la colonne existe
    db.query(`SHOW COLUMNS FROM questionnaire LIKE '${column.name}'`, (err, results) => {
      if (err) {
        console.error(`❌ Erreur lors de la vérification de la colonne ${column.name}:`, err.message);
        return;
      }

      if (results.length === 0) {
        // La colonne n'existe pas, l'ajouter
        console.log(`➕ Ajout de la colonne ${column.name}...`);
        db.query(`ALTER TABLE questionnaire ADD COLUMN ${column.name} ${column.type}`, (err) => {
          if (err) {
            console.error(`❌ Erreur lors de l'ajout de la colonne ${column.name}:`, err.message);
          } else {
            console.log(`✅ Colonne ${column.name} ajoutée avec succès`);
          }
          columnsProcessed++;
          checkCompletion();
        });
      } else {
        console.log(`✅ Colonne ${column.name} existe déjà`);
        columnsProcessed++;
        checkCompletion();
      }
    });
  });

  function checkCompletion() {
    if (columnsProcessed === columnsToAdd.length) {
      console.log('🎉 Correction de la structure terminée !');
      console.log('📊 Vérification de la structure finale...');
      
      // Afficher la structure finale de la table
      db.query('DESCRIBE questionnaire', (err, results) => {
        if (err) {
          console.error('❌ Erreur lors de la vérification de la structure:', err.message);
        } else {
          console.log('📋 Structure de la table questionnaire:');
          results.forEach(row => {
            console.log(`  - ${row.Field}: ${row.Type} ${row.Null === 'NO' ? 'NOT NULL' : 'NULL'} ${row.Default ? `DEFAULT ${row.Default}` : ''}`);
          });
        }
        db.end();
      });
    }
  }
};

// Connexion à la base de données et exécution du script
db.connect((err) => {
  if (err) {
    console.error('❌ Erreur de connexion à la base de données:', err.message);
    return;
  }
  console.log('✅ Connexion à la base de données établie');
  fixDatabaseStructure();
});
