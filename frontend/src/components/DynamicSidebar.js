import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n';

const DynamicSidebar = ({ 
  setShowSalaryModal, 
  setShowNotifications, 
  setShowChatbot,
  handleManageExpenses,
  handleLogout,
  notifications,
  getUserInfo,
  openProfile,
  unreadCount,
  generateProfessionalReport
}) => {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [userData, setUserData] = useState(null);

  // Charger les données utilisateur au montage et écouter les changements
  useEffect(() => {
    const loadUserData = () => {
      if (getUserInfo) {
        const user = getUserInfo();
        setUserData(user);
        console.log('🔄 DynamicSidebar - Données utilisateur chargées:', user);
      }
    };
    
    // Charger immédiatement
    loadUserData();
    
    // Écouter les changements de données utilisateur
    const handleUserDataChange = () => {
      loadUserData();
    };
    
    // Vérifier périodiquement les données utilisateur (pour la connexion)
    const interval = setInterval(() => {
      loadUserData();
    }, 1000); // Vérifier toutes les secondes
    
    window.addEventListener('userProfileUpdated', handleUserDataChange);
    window.addEventListener('storage', handleUserDataChange);
    window.addEventListener('userLoggedIn', handleUserDataChange);
    
    return () => {
      clearInterval(interval);
      window.removeEventListener('userProfileUpdated', handleUserDataChange);
      window.removeEventListener('storage', handleUserDataChange);
      window.removeEventListener('userLoggedIn', handleUserDataChange);
    };
  }, [getUserInfo]);

  // Charger les données utilisateur au montage du composant
  useEffect(() => {
    const loadUserDataOnMount = () => {
      try {
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          const prenom = user.prenom ? user.prenom.trim() : '';
          const nom = user.nom ? user.nom.trim() : '';
          const email = user.email ? user.email.trim() : '';
          const photo_profil = user.photo_profil || null;
          
          let name = '';
          if (prenom && nom) {
            name = `${prenom} ${nom}`;
          } else if (prenom) {
            name = prenom;
          } else if (nom) {
            name = nom;
          }
          
          const userData = { name, email, photo_profil };
          setUserData(userData);
          console.log('🔄 DynamicSidebar - Données utilisateur chargées au montage:', userData);
        }
      } catch (error) {
        console.error('❌ Erreur lors du chargement des données utilisateur au montage:', error);
      }
    };
    
    loadUserDataOnMount();
  }, []); // Se déclenche seulement au montage

  // Détecter si on est sur mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Gérer l'expansion sur mobile vs desktop
  const handleMouseEnter = () => {
    if (!isMobile) {
      setIsExpanded(true);
    }
  };

  const handleMouseLeave = () => {
    if (!isMobile) {
      setIsExpanded(false);
    }
  };



  // Fermer le menu mobile lors du clic sur un élément
  const handleMobileItemClick = (action) => {
    if (isMobile) {
      setIsExpanded(false);
      setIsMobileMenuOpen(false);
    }
    action();
  };

  // Définir menuItems à l'intérieur du composant pour accéder aux props
  const menuItems = [
    {
      id: 'add-expense',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
      ),
      label: t('dashboard.addExpense', 'Ajouter dépense'),
      color: 'from-slate-600 to-slate-700',
      hoverColor: 'from-slate-700 to-slate-800',
      action: () => navigate('/add-expense'),
      type: 'navigation'
    },
    {
      id: 'manage-expenses',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      ),
      label: t('dashboard.manageExpenses', 'Modifier dépenses'),
      color: 'from-gray-300 to-gray-400',
      hoverColor: 'from-gray-400 to-gray-500',
      action: handleManageExpenses,
      type: 'function'
    },
    {
      id: 'add-income',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      label: t('dashboard.addIncome', 'Ajouter revenus'),
      color: 'from-blue-500 to-blue-600',
      hoverColor: 'from-blue-600 to-blue-700',
      action: () => setShowSalaryModal(true),
      type: 'modal'
    },
    {
      id: 'goals',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
        </svg>
      ),
      label: t('dashboard.addGoal', 'Ajouter objectif'),
      color: 'from-red-500 to-red-600',
      hoverColor: 'from-red-600 to-red-700',
      action: () => navigate('/goals'),
      type: 'navigation'
    },
    {
      id: 'notifications',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" style={{transform: 'translateX(-3px)'}}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
      label: lang === 'ar' ? 'الإشعارات' : 'Notifications',
      color: 'from-blue-500 to-blue-600',
      hoverColor: 'from-blue-600 to-blue-700',
      action: () => setShowNotifications(true),
      type: 'modal',
      badge: unreadCount && unreadCount > 0 ? unreadCount : null
    },
    {
      id: 'chatbot',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
      label: t('chatbot.openChat', 'Ouvrir le chat'),
      color: 'from-orange-500 to-orange-600',
      hoverColor: 'from-orange-600 to-orange-700',
      action: () => setShowChatbot(true),
      type: 'modal'
    },
    {
      id: 'report',
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      label: t('dashboard.report', 'Rapport financier'),
      color: 'from-green-600 to-blue-700',
      hoverColor: 'from-green-700 to-blue-800',
      action: () => {
        // Appeler la fonction de génération de rapport
        if (generateProfessionalReport) {
          generateProfessionalReport();
        }
      },
      type: 'action'
    }
  ];

  // Si on est sur mobile, afficher une barre de navigation en bas améliorée
  if (isMobile) {
    return (
      <>
        {/* Barre de navigation mobile en bas - VERSION AMÉLIORÉE */}
        <div className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border-t border-gray-200/50 dark:border-gray-700/50 md:hidden shadow-lg">
          {/* Indicateur de page active */}
          <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-12 h-1 bg-gradient-to-r from-green-500 to-blue-500 rounded-full"></div>
          
          {/* Indicateur de notifications */}
          {unreadCount > 0 && (
            <div className="absolute top-1 right-4">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-lg"></div>
            </div>
          )}
          
          <div className="flex justify-around items-center py-3 px-2">
            {menuItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                onClick={() => handleMobileItemClick(item.action)}
                className={`flex flex-col items-center space-y-1 p-3 rounded-xl transition-all duration-200 min-w-[60px] ${
                  window.location.pathname === item.path 
                    ? 'bg-gradient-to-br from-green-100 to-blue-100 dark:from-green-900/30 dark:to-blue-900/30 scale-105' 
                    : 'hover:bg-gray-100/80 dark:hover:bg-gray-700/80 active:scale-95'
                }`}
              >
                <div className="relative">
                  <div className={`${window.location.pathname === item.path ? 'text-green-600 dark:text-green-400' : 'text-gray-600 dark:text-gray-300'}`}>
                    {item.icon}
                  </div>
                  {item.badge && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse shadow-lg">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-xs font-medium ${
                  window.location.pathname === item.path 
                    ? 'text-green-700 dark:text-green-300' 
                    : 'text-gray-600 dark:text-gray-300'
                }`}>
                  {item.label}
                </span>
              </button>
            ))}
            
            {/* Bouton pour plus d'options - Amélioré */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={`flex flex-col items-center space-y-1 p-3 rounded-xl transition-all duration-200 min-w-[60px] ${
                isMobileMenuOpen 
                  ? 'bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 scale-105' 
                  : 'hover:bg-gray-100/80 dark:hover:bg-gray-700/80 active:scale-95'
              }`}
            >
              <svg className={`w-6 h-6 transition-all duration-200 ${
                isMobileMenuOpen 
                  ? 'text-purple-600 dark:text-purple-400 rotate-180' 
                  : 'text-gray-600 dark:text-gray-300'
              }`} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
              <span className={`text-xs font-medium ${
                isMobileMenuOpen 
                  ? 'text-purple-700 dark:text-purple-300' 
                  : 'text-gray-600 dark:text-gray-300'
              }`}>
                Plus
              </span>
            </button>
          </div>

          {/* Menu mobile étendu - Amélioré */}
          {isMobileMenuOpen && (
            <div className="absolute bottom-full left-0 right-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur-md border-t border-gray-200/50 dark:border-gray-700/50 shadow-lg rounded-t-2xl overflow-hidden">
              {/* Header du menu étendu */}
              <div className="px-4 py-3 border-b border-gray-200/50 dark:border-gray-700/50">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-200">Plus d'options</h3>
                  <button
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
              
              {/* Liste des options */}
              <div className="px-2 py-3 space-y-1">
                {menuItems.slice(4).map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleMobileItemClick(item.action)}
                    className="w-full flex items-center space-x-3 p-3 rounded-xl hover:bg-gray-100/80 dark:hover:bg-gray-700/80 transition-all duration-200 active:scale-98"
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                      window.location.pathname === item.path 
                        ? 'bg-gradient-to-br from-green-500 to-blue-500 text-white' 
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300'
                    }`}>
                      {item.icon}
                    </div>
                    <span className={`font-medium ${
                      window.location.pathname === item.path 
                        ? 'text-green-700 dark:text-green-300' 
                        : 'text-gray-700 dark:text-gray-200'
                    }`}>
                      {item.label}
                    </span>
                    {item.badge && (
                      <span className="ml-auto bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              
              {/* Profil et déconnexion */}
              <div className="border-t border-gray-200 dark:border-gray-600 pt-3 space-y-2">
                <button 
                  className="w-full flex items-center space-x-3 p-3 rounded-xl hover:bg-gray-100/80 dark:hover:bg-gray-700/80 transition-all duration-200 active:scale-98" 
                  onClick={() => openProfile && openProfile()}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden bg-gradient-to-br from-gray-500 via-gray-600 to-gray-700 shadow-lg relative">
                    {userData?.photo_profil ? (
                      <img 
                        src={userData.photo_profil} 
                        alt="Photo de profil" 
                        className="w-full h-full object-cover rounded-full"
                        onError={(e) => {
                          e.target.style.display = 'none';
                          e.target.nextSibling.style.display = 'flex';
                        }}
                      />
                    ) : null}
                    <div className={`w-full h-full bg-gradient-to-br from-gray-500 via-gray-600 to-gray-700 rounded-full flex items-center justify-center ${userData?.photo_profil ? 'hidden' : 'flex'} relative`}>
                      {/* Effet de brillance */}
                      <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-full"></div>
                      {/* Icône personne améliorée */}
                      <svg className="w-4 h-4 text-white relative z-10" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                      </svg>
                    </div>
                  </div>
                  <span className="text-gray-700 dark:text-gray-200 font-medium text-sm truncate">
                    {userData?.name || getUserInfo()?.name || t('dashboard.utilisateurTasyir', 'Utilisateur TASYIR')}
                  </span>
                </button>
                
                <button
                  onClick={() => handleMobileItemClick(handleLogout)}
                  className="w-full flex items-center space-x-3 p-3 rounded-xl hover:bg-red-50/80 dark:hover:bg-red-900/20 transition-all duration-200 active:scale-98 text-red-600 dark:text-red-400"
                >
                  <div className="w-8 h-8 bg-gradient-to-r from-red-500 to-red-600 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                  </div>
                  <span className="font-medium">{t('dashboard.seDeconnecter', 'Se déconnecter')}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Overlay pour fermer le menu mobile */}
        {isMobileMenuOpen && (
          <div 
            className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </>
    );
  }

  // Version desktop avec hover
  return (
    <div 
      className={`fixed top-16 left-0 bottom-0 z-40 transition-all duration-300 ease-in-out dynamic-sidebar ${
        isExpanded ? 'w-64' : 'w-20'
      } bg-gradient-to-b from-gray-800 via-gray-700 to-gray-800 shadow-2xl border-r border-gray-600 overflow-y-auto overflow-x-hidden hidden md:block`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Structure flex pour éviter la coupure */}
      <div className="flex flex-col h-full">
        {/* Header de la sidebar */}
        <div className="flex items-center justify-center h-16 px-4 border-b border-gray-700 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gradient-to-r from-green-400 to-blue-400 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            {isExpanded && (
              <span className="text-white font-semibold text-lg">
                {t('dashboard.menuPrincipal', 'Menu Principal')}
              </span>
            )}
          </div>
        </div>

        {/* Menu items - zone scrollable */}
        <div className="flex-1 py-4 px-3 space-y-2 overflow-y-auto">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => handleMobileItemClick(item.action)}
            className={`group relative w-full flex items-center space-x-3 px-3 py-3 rounded-xl transition-all duration-300 ease-in-out hover:scale-105 ${
              isExpanded 
                ? 'bg-gradient-to-r hover:bg-gradient-to-r ' + item.color + ' ' + item.hoverColor
                : 'hover:bg-gray-700'
            } ${isExpanded ? 'justify-start' : 'justify-center'}`}
            title={!isExpanded ? item.label : ''}
          >
            {/* Badge pour les notifications */}
            {item.badge && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center animate-pulse">
                {item.badge}
              </span>
            )}
            
            {/* Icône */}
            <div className={`flex-shrink-0 transition-colors duration-300 ${
              isExpanded ? 'text-white' : 'text-gray-300 group-hover:text-white'
            } transform -translate-x-1.5`}>
              {item.icon}
            </div>
            
            {/* Label */}
            {isExpanded && (
              <span className="text-white font-medium text-sm transition-all duration-300 opacity-100">
                {item.label}
              </span>
            )}
          </button>
        ))}
        </div>

        {/* Section Compte - Fixée en bas */}
        <div className="border-t border-gray-600 pt-3 pb-4 flex-shrink-0">
        <div className="px-3 space-y-1.5">
          {/* Titre de la section */}
          {isExpanded && (
            <div className="px-3 py-1">
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {t('dashboard.compte', 'Compte')}
              </h3>
            </div>
          )}

          {/* Bouton Profil - Style compact */}
          <button
            onClick={() => openProfile && openProfile()}
            className={`group w-full flex items-center space-x-3 px-3 py-2 rounded-xl hover:bg-gray-700 transition-all duration-200 hover:scale-105 ${
              isExpanded ? 'justify-start' : 'justify-center'
            }`}
            title={!isExpanded ? (userData?.name || t('dashboard.utilisateurTasyir', 'Utilisateur TASYIR')) : ''}
          >
            <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden bg-gradient-to-br from-gray-500 via-gray-600 to-gray-700 shadow-lg relative group-hover:shadow-xl group-hover:from-gray-400 group-hover:via-gray-500 group-hover:to-gray-600 transition-all duration-300">
              {userData?.photo_profil ? (
                <img 
                  src={`http://localhost:5000${userData.photo_profil}`} 
                  alt="Photo de profil" 
                  className="w-full h-full object-cover rounded-full"
                  onError={(e) => {
                    console.error('Erreur chargement image profil:', e);
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'flex';
                  }}
                />
              ) : null}
              <div className={`w-full h-full bg-gradient-to-br from-gray-500 via-gray-600 to-gray-700 rounded-full flex items-center justify-center ${userData?.photo_profil ? 'hidden' : 'flex'} relative`}>
                {/* Effet de brillance */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent rounded-full"></div>
                {/* Icône personne améliorée */}
                <svg className="w-3.5 h-3.5 text-white relative z-10" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
              </div>
            </div>
            {isExpanded && (
              <span className="text-white font-medium text-sm truncate">
                {userData?.name || t('dashboard.utilisateurTasyir', 'Utilisateur TASYIR')}
              </span>
            )}
          </button>

          {/* Bouton Déconnexion - Style compact */}
          <button 
            onClick={() => handleMobileItemClick(handleLogout)}
            className={`group w-full flex items-center space-x-3 px-3 py-2 rounded-xl hover:bg-red-600 transition-all duration-200 hover:scale-105 ${
              isExpanded ? 'justify-start' : 'justify-center'
            }`}
            title={!isExpanded ? t('dashboard.seDeconnecter', 'Se déconnecter') : ''}
          >
            <div className="w-7 h-7 bg-gradient-to-r from-red-500 to-red-600 rounded-full flex items-center justify-center flex-shrink-0 group-hover:from-red-600 group-hover:to-red-700 transition-all duration-300">
              <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </div>
            {isExpanded && (
              <span className="text-gray-300 text-sm font-medium">
                {t('dashboard.seDeconnecter', 'Se déconnecter')}
              </span>
            )}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};

export default DynamicSidebar;
