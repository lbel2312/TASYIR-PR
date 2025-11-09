// Service email ultra-simple - utilise l'API du navigateur
class SimpleEmailService {
  constructor() {
    console.log('📧 Service email simple initialisé');
  }

  async sendNotificationEmail(userEmail, userName, notification) {
    try {
      console.log('📧 Envoi d\'email simple à:', userEmail);
      console.log('📧 Notification:', notification.title);
      
      // Créer un lien mailto pour ouvrir le client email
      const subject = encodeURIComponent(`🔔 ${notification.title}`);
      const body = encodeURIComponent(`
Bonjour ${userName},

Vous avez reçu une nouvelle notification de TASYIR :

${notification.title}
${notification.message}

Date: ${new Date().toLocaleDateString('fr-FR')}

Connectez-vous à votre tableau de bord pour plus de détails.
      `);
      
      const mailtoLink = `mailto:${userEmail}?subject=${subject}&body=${body}`;
      
      console.log('📧 Lien mailto généré:', mailtoLink);
      console.log('✅ Email préparé pour envoi');
      
      return {
        success: true,
        mailtoLink: mailtoLink,
        message: 'Email préparé - le navigateur ouvrira le client email'
      };

    } catch (error) {
      console.error('❌ Erreur service email simple:', error);
      return {
        success: false,
        error: error.message
      };
    }
  }

  // Méthode pour générer un email HTML simple
  generateSimpleEmail(userName, notification) {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #4a5568;">🔔 TASYIR - Notification</h2>
        <p>Bonjour <strong>${userName}</strong>,</p>
        <div style="background: #f7fafc; padding: 20px; border-radius: 8px; margin: 20px 0;">
          <h3 style="color: #2d3748; margin-top: 0;">${notification.title}</h3>
          <p style="color: #4a5568;">${notification.message}</p>
          <p style="color: #718096; font-size: 14px;">📅 ${new Date().toLocaleDateString('fr-FR')}</p>
        </div>
        <p>Connectez-vous à votre tableau de bord pour plus de détails.</p>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;">
        <p style="color: #718096; font-size: 12px;">Cet email a été envoyé automatiquement par TASYIR.</p>
      </div>
    `;
  }
}

module.exports = new SimpleEmailService();
