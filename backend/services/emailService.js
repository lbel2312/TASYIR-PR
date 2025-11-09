const nodemailer = require('nodemailer');

// Service email simplifié - utilise l'API du navigateur
class EmailService {
  constructor() {
    console.log('📧 Initialisation du service email');
    // Créer le transporter SMTP si les variables d'environnement sont présentes
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
    if (SMTP_HOST && SMTP_PORT && SMTP_USER && SMTP_PASS) {
      try {
        this.transporter = nodemailer.createTransport({
          host: SMTP_HOST,
          port: Number(SMTP_PORT),
          secure: String(SMTP_SECURE || 'false').toLowerCase() === 'true',
          auth: { user: SMTP_USER, pass: SMTP_PASS }
        });
        console.log('✅ Transporter SMTP configuré');
      } catch (e) {
        console.warn('⚠️ Impossible de configurer le transporter SMTP. Fallback mailto sera utilisé.', e?.message);
        this.transporter = null;
      }
    } else {
      console.log('ℹ️ SMTP non configuré (variables manquantes). Fallback mailto sera utilisé.');
      this.transporter = null;
    }
  }

  async sendNotificationEmail(userEmail, userName, notification) {
    try {
      if (!userEmail) {
        return { success: false, error: 'Adresse email manquante' };
      }

      console.log('📧 Préparation email vers:', userEmail);

      const subject = `🔔 ${notification.title}`;
      const text = this.generateTextTemplate(userName || 'Utilisateur', notification);
      const html = this.generateEmailTemplate(userName || 'Utilisateur', notification);

      // Si SMTP est configuré, envoi réel
      if (this.transporter) {
        const from = process.env.FROM_EMAIL || process.env.SMTP_USER;
        const info = await this.transporter.sendMail({
          from,
          to: userEmail,
          subject,
          text,
          html
        });
        console.log('✅ Email envoyé via SMTP. MessageId:', info.messageId);
        return { success: true, messageId: info.messageId };
      }

      // Fallback: fournir un lien mailto pour ouverture côté front
      const mailtoLink = `mailto:${userEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      console.log('ℹ️ SMTP absent. Fallback mailto préparé');
      return { success: true, mailtoLink, subject, body: text };

    } catch (error) {
      console.error('❌ Erreur envoi email automatique:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  generateEmailTemplate(userName, notification) {
    const currentDate = new Date().toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    return `
    <!DOCTYPE html>
    <html lang="fr">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Notification TASYIR</title>
        <style>
            body {
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                line-height: 1.6;
                color: #333;
                max-width: 600px;
                margin: 0 auto;
                padding: 20px;
                background-color: #f8fafc;
            }
            .container {
                background: white;
                border-radius: 12px;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                overflow: hidden;
            }
            .header {
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                text-align: center;
            }
            .header h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 600;
            }
            .content {
                padding: 30px;
            }
            .notification-card {
                background: #f8fafc;
                border-left: 4px solid #667eea;
                padding: 20px;
                margin: 20px 0;
                border-radius: 8px;
            }
            .notification-title {
                font-size: 18px;
                font-weight: 600;
                color: #2d3748;
                margin-bottom: 10px;
            }
            .notification-message {
                color: #4a5568;
                margin-bottom: 15px;
            }
            .notification-time {
                color: #718096;
                font-size: 14px;
            }
            .footer {
                background: #f7fafc;
                padding: 20px;
                text-align: center;
                color: #718096;
                font-size: 14px;
            }
            .button {
                display: inline-block;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 12px 24px;
                text-decoration: none;
                border-radius: 6px;
                font-weight: 500;
                margin: 20px 0;
            }
            .greeting {
                font-size: 16px;
                color: #4a5568;
                margin-bottom: 20px;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <div class="header">
                <h1>🔔 TASYIR</h1>
                <p>Gestionnaire Financier Personnel</p>
            </div>
            
            <div class="content">
                <div class="greeting">
                    Bonjour <strong>${userName}</strong>,
                </div>
                
                <p>Vous avez reçu une nouvelle notification dans votre tableau de bord TASYIR :</p>
                
                <div class="notification-card">
                    <div class="notification-title">${notification.title}</div>
                    <div class="notification-message">${notification.message}</div>
                    <div class="notification-time">📅 ${currentDate}</div>
                </div>
                
                <p>Connectez-vous à votre tableau de bord pour voir tous vos détails financiers.</p>
                
                <div style="text-align: center;">
                    <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/dashboard" class="button">
                        Accéder au Tableau de Bord
                    </a>
                </div>
            </div>
            
            <div class="footer">
                <p>Cet email a été envoyé automatiquement par TASYIR.</p>
                <p>Si vous ne souhaitez plus recevoir ces notifications, vous pouvez les désactiver dans vos paramètres.</p>
            </div>
        </div>
    </body>
    </html>
    `;
  }

  generateTextTemplate(userName, notification) {
    const currentDate = new Date().toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    return `
TASYIR - Notification Financière

Bonjour ${userName},

Vous avez reçu une nouvelle notification :

Titre: ${notification.title}
Message: ${notification.message}
Date: ${currentDate}

Connectez-vous à votre tableau de bord pour plus de détails :
${process.env.FRONTEND_URL || 'http://localhost:3001'}/dashboard

---
Cet email a été envoyé automatiquement par TASYIR.
    `;
  }

  async testConnection() {
    try {
      if (!this.transporter) {
        return { success: false, message: 'Transporter non initialisé' };
      }

      await this.transporter.verify();
      return { success: true, message: 'Connexion SMTP réussie' };
    } catch (error) {
      return { success: false, message: `Erreur connexion SMTP: ${error.message}` };
    }
  }
}

module.exports = new EmailService();
