const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth');
const emailService = require('../services/emailService');

// Middleware d'authentification pour toutes les routes
router.use(auth);

// Créer une nouvelle notification et envoyer un email
router.post('/', async (req, res) => {
  const utilisateur_id = req.user.id;
  const { title, message, type = 'info', priority = 'normal' } = req.body;

  try {
    console.log('📝 Création d\'une nouvelle notification:', { title, message, type, priority });

    // Validation des données
    if (!title || !message) {
      return res.status(400).json({ error: 'Le titre et le message sont requis' });
    }

    // Insérer la notification dans la base de données
    const insertQuery = `
      INSERT INTO notifications (utilisateur_id, title, message, type, priority, created_at, is_read)
      VALUES (?, ?, ?, ?, ?, NOW(), 0)
    `;

    db.query(insertQuery, [utilisateur_id, title, message, type, priority], async (err, result) => {
      if (err) {
        console.error('❌ Erreur création notification:', err);
        return res.status(500).json({ error: 'Erreur lors de la création de la notification' });
      }

      const notificationId = result.insertId;
      console.log('✅ Notification créée avec ID:', notificationId);

      // Récupérer les informations utilisateur pour l'email
      db.query('SELECT prenom, nom, email FROM utilisateurs WHERE id = ?', [utilisateur_id], async (err, userResults) => {
        if (err) {
          console.error('❌ Erreur récupération utilisateur:', err);
          return res.status(500).json({ error: 'Erreur lors de la récupération des informations utilisateur' });
        }

        if (userResults.length > 0) {
          const user = userResults[0];
          const userName = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Utilisateur';
          const userEmail = user.email;

          // Créer l'objet notification pour l'email
          const notification = {
            id: notificationId,
            title,
            message,
            type,
            priority,
            created_at: new Date()
          };

          // Préparer l'email de notification automatique
          if (userEmail) {
            console.log('📧 Préparation de l\'email automatique pour:', userEmail);
            const emailResult = await emailService.sendNotificationEmail(userEmail, userName, notification);
            
            if (emailResult && emailResult.success) {
              console.log('✅ Email automatique préparé avec succès');
              // Ajouter les informations d'email à la réponse
              notification.emailData = {
                mailtoLink: emailResult.mailtoLink,
                subject: emailResult.subject,
                body: emailResult.body
              };
            } else {
              console.log('⚠️ Échec de la préparation de l\'email');
            }
          } else {
            console.log('⚠️ Aucune adresse email trouvée pour l\'utilisateur');
          }
        }

        // Retourner la notification créée
        res.status(201).json({
          id: notificationId,
          title,
          message,
          type,
          priority,
          created_at: new Date(),
          is_read: false
        });
      });
    });

  } catch (error) {
    console.error('❌ Erreur générale création notification:', error);
    res.status(500).json({ error: 'Erreur interne du serveur' });
  }
});

// Récupérer toutes les notifications de l'utilisateur
router.get('/', (req, res) => {
  const utilisateur_id = req.user.id;

  const query = `
    SELECT id, title, message, type, priority, created_at, is_read
    FROM notifications 
    WHERE utilisateur_id = ? 
    ORDER BY created_at DESC
  `;

  db.query(query, [utilisateur_id], (err, results) => {
    if (err) {
      console.error('❌ Erreur récupération notifications:', err);
      return res.status(500).json({ error: 'Erreur lors de la récupération des notifications' });
    }

    res.json(results);
  });
});

// Marquer une notification comme lue
router.put('/:id/read', (req, res) => {
  const utilisateur_id = req.user.id;
  const notificationId = req.params.id;

  const query = `
    UPDATE notifications 
    SET is_read = 1 
    WHERE id = ? AND utilisateur_id = ?
  `;

  db.query(query, [notificationId, utilisateur_id], (err, result) => {
    if (err) {
      console.error('❌ Erreur marquage notification:', err);
      return res.status(500).json({ error: 'Erreur lors du marquage de la notification' });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Notification non trouvée' });
    }

    res.json({ message: 'Notification marquée comme lue' });
  });
});

// Supprimer une notification
router.delete('/:id', (req, res) => {
  const utilisateur_id = req.user.id;
  const notificationId = req.params.id;

  const query = `
    DELETE FROM notifications 
    WHERE id = ? AND utilisateur_id = ?
  `;

  db.query(query, [notificationId, utilisateur_id], (err, result) => {
    if (err) {
      console.error('❌ Erreur suppression notification:', err);
      return res.status(500).json({ error: 'Erreur lors de la suppression de la notification' });
    }

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Notification non trouvée' });
    }

    res.json({ message: 'Notification supprimée' });
  });
});

// Marquer toutes les notifications comme lues
router.put('/mark-all-read', (req, res) => {
  const utilisateur_id = req.user.id;

  const query = `
    UPDATE notifications 
    SET is_read = 1 
    WHERE utilisateur_id = ? AND is_read = 0
  `;

  db.query(query, [utilisateur_id], (err, result) => {
    if (err) {
      console.error('❌ Erreur marquage toutes notifications:', err);
      return res.status(500).json({ error: 'Erreur lors du marquage des notifications' });
    }

    res.json({ 
      message: 'Toutes les notifications ont été marquées comme lues',
      updated: result.affectedRows
    });
  });
});

// Récupérer le nombre de notifications non lues
router.get('/unread-count', (req, res) => {
  const utilisateur_id = req.user.id;

  const query = `
    SELECT COUNT(*) as unread_count
    FROM notifications 
    WHERE utilisateur_id = ? AND is_read = 0
  `;

  db.query(query, [utilisateur_id], (err, results) => {
    if (err) {
      console.error('❌ Erreur comptage notifications:', err);
      return res.status(500).json({ error: 'Erreur lors du comptage des notifications' });
    }

    res.json({ unread_count: results[0].unread_count });
  });
});

// Route de test pour créer une notification
router.post('/test', async (req, res) => {
  const utilisateur_id = req.user.id;
  
  try {
    console.log('🧪 Création d\'une notification de test pour l\'utilisateur:', utilisateur_id);
    
    const testNotification = {
      title: '🧪 Test de notification',
      message: 'Ceci est une notification de test pour vérifier le système d\'emails automatiques.',
      type: 'info',
      priority: 'normal'
    };
    
    // Insérer la notification dans la base de données
    const insertQuery = `
      INSERT INTO notifications (utilisateur_id, title, message, type, priority, created_at, is_read)
      VALUES (?, ?, ?, ?, ?, NOW(), 0)
    `;

    db.query(insertQuery, [utilisateur_id, testNotification.title, testNotification.message, testNotification.type, testNotification.priority], async (err, result) => {
      if (err) {
        console.error('❌ Erreur création notification test:', err);
        return res.status(500).json({ 
          error: 'Erreur lors de la création de la notification de test',
          details: err.message 
        });
      }

      const notificationId = result.insertId;
      console.log('✅ Notification de test créée avec ID:', notificationId);

      // Récupérer les informations utilisateur pour l'email
      db.query('SELECT prenom, nom, email FROM utilisateurs WHERE id = ?', [utilisateur_id], async (userErr, userResults) => {
        if (userErr) {
          console.error('❌ Erreur récupération utilisateur:', userErr);
          return res.status(500).json({ 
            error: 'Erreur lors de la récupération des informations utilisateur',
            details: userErr.message 
          });
        }

        let emailData = null;
        
        if (userResults.length > 0) {
          const user = userResults[0];
          const userName = `${user.prenom || ''} ${user.nom || ''}`.trim() || 'Utilisateur';
          const userEmail = user.email;

          // Créer l'objet notification pour l'email
          const notification = {
            id: notificationId,
            title: testNotification.title,
            message: testNotification.message,
            type: testNotification.type,
            priority: testNotification.priority,
            created_at: new Date()
          };

          // Préparer l'email automatique
          if (userEmail) {
            console.log('📧 Préparation de l\'email automatique pour:', userEmail);
            try {
              const emailResult = await emailService.sendNotificationEmail(userEmail, userName, notification);
              
              if (emailResult && emailResult.success) {
                console.log('✅ Email automatique préparé avec succès');
                emailData = {
                  mailtoLink: emailResult.mailtoLink,
                  subject: emailResult.subject,
                  body: emailResult.body
                };
              } else {
                console.log('⚠️ Échec de la préparation de l\'email:', emailResult?.error);
              }
            } catch (emailError) {
              console.error('❌ Erreur service email:', emailError);
            }
          } else {
            console.log('⚠️ Aucune adresse email trouvée pour l\'utilisateur');
          }
        }

        // Retourner la notification créée
        res.status(201).json({
          id: notificationId,
          title: testNotification.title,
          message: testNotification.message,
          type: testNotification.type,
          priority: testNotification.priority,
          created_at: new Date(),
          is_read: false,
          emailData: emailData
        });
      });
    });

  } catch (error) {
    console.error('❌ Erreur générale création notification test:', error);
    res.status(500).json({ 
      error: 'Erreur interne du serveur',
      details: error.message 
    });
  }
});

module.exports = router;
