// Initialise les tables MySQL nécessaires si elles n'existent pas
// - utilisateurs
// - transactions

/**
 * Exécute la requête et ignore l'erreur si la table existe déjà
 */
function run(db, sql) {
  return new Promise((resolve) => {
    db.query(sql, () => resolve());
  });
}

function ensureColumn(db, table, colName, colDef) {
  return new Promise((resolve) => {
    const checkSql = `SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`;
    db.query(checkSql, [table, colName], (err, rows) => {
      if (err) return resolve();
      if (rows && rows.length > 0) return resolve();
      db.query(`ALTER TABLE ${table} ADD COLUMN ${colName} ${colDef}`, () => resolve());
    });
  });
}

async function initDatabase(db) {
  // Table des utilisateurs
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS utilisateurs (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nom VARCHAR(100) NOT NULL,
      prenom VARCHAR(100) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      mot_de_passe VARCHAR(255) NOT NULL,
      questionnaire_rempli TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );

  // S'assure que la colonne questionnaire_rempli existe (si table plus ancienne)
  await ensureColumn(db, 'utilisateurs', 'questionnaire_rempli', 'TINYINT(1) NOT NULL DEFAULT 0');

  // Table des transactions
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS transactions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      utilisateur_id INT NOT NULL,
      description VARCHAR(255) DEFAULT '',
      amount DECIMAL(12,2) NOT NULL,
      type ENUM('income','expense') NOT NULL,
      category VARCHAR(100) NOT NULL,
      date DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX (utilisateur_id),
      CONSTRAINT fk_transactions_user FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );

  // Table des objectifs financiers (goals)
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS financial_goals (
      id INT AUTO_INCREMENT PRIMARY KEY,
      utilisateur_id INT NOT NULL,
      name VARCHAR(255) NOT NULL,
      amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      current_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
      status ENUM('active','completed','paused') NOT NULL DEFAULT 'active',
      target_date DATE NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NULL DEFAULT NULL,
      INDEX (utilisateur_id),
      CONSTRAINT fk_goals_user FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );

  // Table du questionnaire
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS questionnaire (
      id INT AUTO_INCREMENT PRIMARY KEY,
      utilisateur_id INT NOT NULL,
      revenus_mensuels DECIMAL(12,2) NOT NULL DEFAULT 0,
      revenu_supplementaire DECIMAL(12,2) NOT NULL DEFAULT 0,
      reserve DECIMAL(12,2) NOT NULL DEFAULT 0,
      depense_mensuelle DECIMAL(12,2) NOT NULL DEFAULT 0,
      objectif VARCHAR(255),
      frequence_depenses VARCHAR(50),
      tolerance_risque VARCHAR(50),
      loyer DECIMAL(12,2) NOT NULL DEFAULT 0,
      electricite DECIMAL(12,2) NOT NULL DEFAULT 0,
      eau DECIMAL(12,2) NOT NULL DEFAULT 0,
      internet DECIMAL(12,2) NOT NULL DEFAULT 0,
      nourriture DECIMAL(12,2) NOT NULL DEFAULT 0,
      transport DECIMAL(12,2) NOT NULL DEFAULT 0,
      loisirs DECIMAL(12,2) NOT NULL DEFAULT 0,
      sante DECIMAL(12,2) NOT NULL DEFAULT 0,
      a_credit TINYINT(1) NOT NULL DEFAULT 0,
      montant_credit DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_revenus DECIMAL(12,2) NOT NULL DEFAULT 0,
      total_depenses DECIMAL(12,2) NOT NULL DEFAULT 0,
      capacite_epargne DECIMAL(12,2) NOT NULL DEFAULT 0,
      prochain_suivi DATE NULL,
      rapport_json TEXT NULL,
      categories_personnalisees JSON DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX (utilisateur_id),
      CONSTRAINT fk_questionnaire_user FOREIGN KEY (utilisateur_id)
        REFERENCES utilisateurs(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;`
  );

  // S'assurer que la colonne categories_personnalisees existe
  await ensureColumn(db, 'questionnaire', 'categories_personnalisees', 'JSON DEFAULT NULL');

  // Table des notifications
  await run(
    db,
    `CREATE TABLE IF NOT EXISTS notifications (
      id INT AUTO_INCREMENT PRIMARY KEY,
      utilisateur_id INT NOT NULL,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
      priority ENUM('low', 'normal', 'high', 'urgent') DEFAULT 'normal',
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
      INDEX idx_user_notifications (utilisateur_id),
      INDEX idx_created_at (created_at),
      INDEX idx_is_read (is_read)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;`
  );
}

module.exports = { initDatabase };


