import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import LanguageSwitcher from './LanguageSwitcher';
import DarkModeToggle from './DarkModeToggle';

const Home = () => {
  const { t, lang } = useI18n();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Header fixe - Responsive */}
      <div className="fixed top-0 left-0 right-0 z-40 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 nav-header">
            {/* Logo */}
            <div className="flex items-center logo-container">
              <Link to="/" className="flex items-center space-x-2 sm:space-x-3 group no-underline">
                <div className="w-8 h-8 sm:w-10 sm:h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                  <svg className="w-5 h-5 sm:w-6 sm:h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent group-hover:from-green-700 group-hover:to-blue-700 transition-all duration-300">
                  {t('common.appName', 'TASYIR')}
                </span>
              </Link>
            </div>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex items-center space-x-4 nav-actions">
              <Link
                to="/login"
                className="px-4 py-2 text-gray-700 dark:text-gray-200 hover:text-purple-600 dark:hover:text-purple-400 transition-colors duration-200 font-medium"
              >
                {t('home.signIn', 'Se connecter')}
              </Link>
              <Link
                to="/register"
                className="px-6 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium shadow-lg hover:shadow-xl"
              >
                {t('common.register', "S'inscrire")}
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors duration-200"
              aria-label="Menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>

          {/* Mobile Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden py-4 space-y-3 border-t border-gray-200 dark:border-gray-700">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-4 py-2 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors duration-200 font-medium"
              >
                {t('home.signIn', 'Se connecter')}
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium shadow-lg text-center"
              >
                {t('common.register', "S'inscrire")}
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 bg-gradient-to-r from-green-500 to-blue-500 dark:from-green-600 dark:to-blue-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="text-center">
            <h1 className="text-5xl md:text-6xl font-bold text-white mb-6">
              {t('common.appName', 'TASYIR')}
            </h1>
            <p className="text-xl text-white/90 mb-8 max-w-3xl mx-auto">
              {t('home.subtitle', 'Gérez vos finances en toute simplicité')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/register"
                className="px-6 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium shadow-lg hover:shadow-xl text-lg"
              >
                {t('common.register', "S'inscrire")}
              </Link>
              <Link
                to="/login"
                className="px-4 py-2 text-gray-700 dark:text-gray-200 hover:text-purple-600 dark:hover:text-purple-400 transition-colors duration-200 font-medium text-lg"
              >
                {t('home.signIn', 'Se connecter')}
              </Link>
            </div>
          </div>
        </div>

        {/* Background decoration */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10">
          <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-purple-400 to-pink-400 rounded-full opacity-20 blur-3xl animate-float"></div>
          <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-pink-400 to-blue-400 rounded-full opacity-20 blur-3xl animate-float" style={{animationDelay: '1s'}}></div>
          <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-gradient-to-br from-blue-400 to-purple-400 rounded-full opacity-10 blur-3xl animate-float" style={{animationDelay: '2s'}}></div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white dark:bg-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 dark:text-white mb-4">{t('home.whyTitle', 'Pourquoi choisir {appName} ?').replace('{appName}', t('common.appName', 'TASYIR'))}</h2>
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">{t('home.whySubtitle', 'Découvrez les fonctionnalités qui font de {appName} la solution financière la plus avancée du Maroc').replace('{appName}', t('common.appName', 'TASYIR'))}</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature 1 */}
            <div className="group card-gradient p-8 hover-lift dark:bg-gray-700 dark:border-gray-600">
              <div className="flex items-center justify-center w-16 h-16 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('home.feature1.title', 'Suivi intelligent des dépenses')}</h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{t('home.feature1.desc', 'Catégorisez automatiquement vos dépenses et obtenez des insights détaillés sur vos habitudes de consommation avec notre IA avancée.')}</p>
            </div>

            {/* Feature 2 */}
            <div className="group card-gradient p-8 hover-lift dark:bg-gray-700 dark:border-gray-600">
              <div className="flex items-center justify-center w-16 h-16 bg-gradient-to-r from-amber-500 to-orange-500 rounded-2xl mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('home.feature2.title', "Objectifs d'épargne personnalisés")}</h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{t('home.feature2.desc', 'Fixez des objectifs financiers réalistes et suivez votre progression en temps réel avec des recommandations personnalisées.')}</p>
            </div>

            {/* Feature 3 */}
            <div className="group card-gradient p-8 hover-lift dark:bg-gray-700 dark:border-gray-600">
              <div className="flex items-center justify-center w-16 h-16 bg-gradient-to-r from-purple-500 to-pink-500 rounded-2xl mb-6 group-hover:scale-110 transition-transform duration-300">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">{t('home.feature3.title', 'Notifications intelligentes')}</h3>
              <p className="text-gray-600 dark:text-gray-300 leading-relaxed">{t('home.feature3.desc', 'Recevez des alertes personnalisées et des conseils en temps réel pour optimiser votre budget et éviter les dépenses excessives.')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-gradient-to-r from-green-500 to-blue-500 dark:from-green-600 dark:to-blue-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-4xl font-bold text-white mb-6">{t('home.ctaTitle', 'Prêt à transformer vos finances ?')}</h2>
                      <p className="text-xl text-white/90 mb-8 max-w-2xl mx-auto">{t('home.ctaSubtitle', 'Rejoignez des milliers d\'utilisateurs qui ont déjà transformé leurs finances avec {appName}').replace('{appName}', t('common.appName', 'TASYIR'))}</p>
          <Link
            to="/register"
            className="inline-block px-6 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium shadow-lg hover:shadow-xl text-lg"
          >
            {t('home.ctaStartNow', 'Commencer maintenant')}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center mb-6" style={{ gap: '12px' }}>
              <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <span className="text-2xl font-bold">{t('common.appName', 'TASYIR')}</span>
            </div>
            <p className="text-gray-400 mb-4">{t('home.footerDesc', 'La solution financière intelligente du Maroc')}</p>
          </div>
        </div>
      </footer>

      {/* Widget flottant - Paramètres (Langue & Thème) */}
      <div className="fixed bottom-6 right-6 z-50 settings-widget" dir="ltr">
        <div className="backdrop-blur-lg bg-white/90 dark:bg-gray-800/90 rounded-lg shadow-lg p-2 border border-gray-200/50 dark:border-gray-700/50 transition-all duration-300 hover:shadow-xl hover:scale-105">
          <div className="flex flex-row items-center" style={{ gap: '0px' }}>
            {/* Dark Mode Toggle */}
            <div className="transform transition-transform duration-200 hover:scale-110" style={{ marginRight: '8px', marginLeft: '0px' }}>
              <DarkModeToggle />
            </div>
            
            {/* Séparateur */}
            <div className="w-px h-4 bg-gradient-to-b from-transparent via-gray-300 dark:via-gray-600 to-transparent" style={{ margin: '0 8px', marginLeft: '0px', marginRight: '0px' }}></div>
            
            {/* Language Switcher */}
            <div className="transform transition-transform duration-200 hover:scale-110" style={{ marginLeft: '8px', marginRight: '0px' }}>
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;