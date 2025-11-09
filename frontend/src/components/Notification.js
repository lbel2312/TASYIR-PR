import React, { useState, useEffect } from 'react';
import { useI18n } from '../i18n';

const Notification = ({ isOpen, onClose, notifications = [], onNotificationRead }) => {
  const { t, lang } = useI18n();
  const [activeTab, setActiveTab] = useState('all');

  // Marquer automatiquement toutes les notifications comme lues quand la fenêtre s'ouvre
  useEffect(() => {
    if (isOpen && notifications.length > 0) {
      // Créer un ID unique basé sur le contenu des notifications pour éviter les doublons
      const notificationsHash = JSON.stringify(notifications.map(n => ({ title: n.title, message: n.message, timestamp: n.timestamp })));
      
      // Sauvegarder dans le localStorage avec un timestamp
      localStorage.setItem('lastNotificationsRead', JSON.stringify({
        hash: notificationsHash,
        timestamp: Date.now()
      }));
      
      // Notifier le parent que toutes les notifications ont été "vues"
      if (onNotificationRead) {
        onNotificationRead('all');
      }
    }
  }, [isOpen, notifications, onNotificationRead]);

  // Ouvrir automatiquement l'email pour les nouvelles notifications avec données d'email
  useEffect(() => {
    if (notifications.length > 0) {
      // Vérifier s'il y a des notifications avec des données d'email
      const notificationsWithEmail = notifications.filter(notif => notif.emailData && notif.emailData.mailtoLink);
      
      if (notificationsWithEmail.length > 0) {
        // Prendre la notification la plus récente avec des données d'email
        const latestNotification = notificationsWithEmail[notificationsWithEmail.length - 1];
        
        console.log('📧 Ouverture automatique de l\'email pour la notification:', latestNotification.title);
        
        // Ouvrir automatiquement le client email
        setTimeout(() => {
          window.open(latestNotification.emailData.mailtoLink, '_blank');
        }, 2000); // Délai de 2 secondes pour laisser le temps à l'interface de se charger
      }
    }
  }, [notifications]);

  if (!isOpen) return null;

  const filteredNotifications = activeTab === 'all' 
    ? notifications 
    : notifications.filter(notif => notif.type === activeTab);

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'warning':
        return (
          <svg className="w-5 h-5 text-yellow-600 dark:text-yellow-300" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        );
      case 'info':
        return (
          <svg className="w-5 h-5 text-blue-600 dark:text-blue-300" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        );
      case 'success':
        return (
          <svg className="w-5 h-5 text-green-600 dark:text-green-300" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
        );
      default:
        return (
          <svg className="w-5 h-5 text-gray-500 dark:text-gray-300" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
          </svg>
        );
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'warning':
        return 'bg-yellow-50 border-yellow-200 text-yellow-800 dark:bg-yellow-900/20 dark:border-yellow-700 dark:text-yellow-200';
      case 'info':
        return 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/20 dark:border-blue-700 dark:text-blue-200';
      case 'success':
        return 'bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-700 dark:text-green-200';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-200';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md mx-4 max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            {/* Icône identique à la barre du site */}
            <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                {lang === 'ar' ? 'الإشعارات' : 'Notifications'}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {lang === 'ar' ? 'نصائح وإرشادات مالية' : 'Conseils et recommandations financiers'}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => window.location.reload()}
              className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              title={lang === 'ar' ? 'تحديث' : 'Actualiser'}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setActiveTab('all')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'all'
                ? 'text-blue-600 border-b-2 border-blue-600 dark:text-blue-400 dark:border-blue-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            {lang === 'ar' ? 'الكل' : 'Toutes'}
          </button>
          <button
            onClick={() => setActiveTab('warning')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'warning'
                ? 'text-yellow-600 border-b-2 border-yellow-600 dark:text-yellow-400 dark:border-yellow-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            {lang === 'ar' ? 'تحذيرات' : 'Avertissements'}
          </button>
          <button
            onClick={() => setActiveTab('info')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'info'
                ? 'text-blue-600 border-b-2 border-blue-600 dark:text-blue-400 dark:border-blue-400'
                : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'
            }`}
          >
            {lang === 'ar' ? 'معلومات' : 'Informations'}
          </button>
        </div>

        {/* Notifications List */}
        <div className="overflow-y-auto max-h-96">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5v-5zM4 19h6v-2H4v2zM20 4v6h-2V4h2zM4 4v6h2V4H4z" />
              </svg>
              <p>{lang === 'ar' ? 'لا توجد إشعارات' : 'Aucune notification'}</p>
            </div>
          ) : (
            <div className="p-4 space-y-3">
              {filteredNotifications.map((notification, index) => (
                <div
                  key={index}
                  className={`p-4 rounded-lg border ${getNotificationColor(notification.type)} hover:shadow-md transition-all duration-200`}
                >
                  <div className="flex items-start space-x-3">
                    {getNotificationIcon(notification.type)}
                    <div className="flex-1">
                      <h3 className="font-medium text-sm mb-1">
                        {notification.title}
                      </h3>
                      <p className="text-sm opacity-90">
                        {notification.message}
                      </p>
                      {notification.timestamp && (
                        <p className="text-xs opacity-75 mt-2">
                          {new Date(notification.timestamp).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="w-full inline-flex justify-center items-center gap-1 sm:gap-2 px-4 py-2.5 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 transition-all duration-200 text-sm font-medium shadow-lg hover:shadow-xl"
          >
            {lang === 'ar' ? 'إغلاق' : 'Fermer'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Notification;
