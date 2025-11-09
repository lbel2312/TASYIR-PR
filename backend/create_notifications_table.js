const db = require('./models/database');

// Créer la table notifications
const createNotificationsTable = () => {
  const createTableQuery = `
    CREATE TABLE IF NOT EXISTS notifications (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;

  db.query(createTableQuery, (err, result) => {
    if (err) {
      console.error('❌ Erreur création table notifications:', err);
      process.exit(1);
    } else {
      console.log('✅ Table notifications créée avec succès');
      process.exit(0);
    }
  });
};

// Exécuter la création
createNotificationsTable();
