const mysql = require('mysql2');
require('dotenv').config();

const db = mysql.createConnection({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || '',
  database: process.env.DB_NAME || 'taysir'
});

db.connect((err) => {
  if (err) {
    console.error('❌ Erreur de connexion à la base de données:', err);
    return;
  }
  console.log('✅ Connecté à la base de données MySQL');
  
  // Vérifier si la colonne existe déjà
  db.query("SHOW COLUMNS FROM questionnaire LIKE 'categories_personnalisees'", (err, results) => {
    if (err) {
      console.error('❌ Erreur lors de la vérification de la colonne:', err);
      return;
    }
    
    if (results.length === 0) {
      // La colonne n'existe pas, l'ajouter
      const alterQuery = "ALTER TABLE questionnaire ADD COLUMN categories_personnalisees JSON DEFAULT NULL";
      db.query(alterQuery, (err, result) => {
        if (err) {
          console.error('❌ Erreur lors de l\'ajout de la colonne:', err);
        } else {
          console.log('✅ Colonne categories_personnalisees ajoutée avec succès');
        }
        db.end();
      });
    } else {
      console.log('✅ La colonne categories_personnalisees existe déjà');
      db.end();
    }
  });
});
