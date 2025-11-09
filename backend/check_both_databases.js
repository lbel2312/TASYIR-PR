const mysql = require('mysql2');

async function checkDatabase(dbName) {
  return new Promise((resolve, reject) => {
    const db = mysql.createConnection({
      host: 'localhost',
      user: 'root',
      password: '',
      database: dbName
    });

    db.query('SHOW TABLES', (err, results) => {
      if (err) {
        console.log(`❌ Erreur avec ${dbName}:`, err.message);
        db.end();
        resolve(false);
        return;
      }

      console.log(`\n📋 Tables dans ${dbName}:`);
      results.forEach(row => {
        const tableName = Object.values(row)[0];
        console.log(`  - ${tableName}`);
      });

      // Vérifier si la table questionnaire existe
      const hasQuestionnaire = results.some(row => 
        Object.values(row)[0].toLowerCase() === 'questionnaire'
      );

      if (hasQuestionnaire) {
        console.log(`✅ ${dbName} contient la table 'questionnaire'`);
        
        // Vérifier les données dans questionnaire
        db.query('SELECT id, utilisateur_id, categories_personnalisees, total_depenses FROM questionnaire ORDER BY id DESC LIMIT 3', (err, rows) => {
          if (err) {
            console.log(`❌ Erreur lecture données ${dbName}:`, err.message);
          } else {
            console.log(`📊 Données récentes dans ${dbName}:`);
            rows.forEach(row => {
              console.log(`  - ID: ${row.id}, User: ${row.utilisateur_id}, Total: ${row.total_depenses}`);
              console.log(`    Catégories personnalisées: ${row.categories_personnalisees || 'NULL'}`);
            });
          }
          db.end();
          resolve(true);
        });
      } else {
        console.log(`❌ ${dbName} ne contient pas la table 'questionnaire'`);
        db.end();
        resolve(false);
      }
    });
  });
}

async function checkBothDatabases() {
  console.log('🔍 Vérification des bases de données TASYIR...');
  
  const db1 = await checkDatabase('tasyir');
  const db2 = await checkDatabase('tasyir_db');
  
  if (db1) {
    console.log('\n🎯 Base de données active: tasyir');
  } else if (db2) {
    console.log('\n🎯 Base de données active: tasyir_db');
  } else {
    console.log('\n⚠️ Aucune base de données TASYIR valide trouvée');
  }
}

checkBothDatabases();
