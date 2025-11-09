const mysql = require('mysql2');
require('dotenv').config();

const DB_HOST = process.env.DB_HOST || 'localhost';
const DB_USER = process.env.DB_USER || 'root';
const DB_PASS = process.env.DB_PASS || '';
const DB_NAME = process.env.DB_NAME || 'taysir';
const DB_PORT = Number(process.env.DB_PORT || 3306);

// 1) Connexion sans base pour créer la base si nécessaire
const serverConnection = mysql.createConnection({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  port: DB_PORT
});

serverConnection.connect((err) => {
  if (err) {
    console.error('❌ Impossible de se connecter au serveur MySQL. Vérifiez DB_HOST/DB_USER/DB_PASS/DB_PORT');
    console.error(err.message);
    process.exit(1);
  }
  serverConnection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;`, (createErr) => {
    if (createErr) {
      console.error('❌ Impossible de créer/vérifier la base de données:', DB_NAME);
      console.error(createErr.message);
      process.exit(1);
    }
    serverConnection.end();

    // 2) Connexion à la base demandée
    db.connect((connErr) => {
      if (connErr) {
        console.error('❌ Échec connexion MySQL à la base', DB_NAME);
        console.error(connErr.message);
        process.exit(1);
      }
      console.log(`✅ Connecté à MySQL (${DB_HOST}:${DB_PORT}) base: ${DB_NAME}`);
    });
  });
});

const db = mysql.createConnection({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  port: DB_PORT
});

module.exports = db;