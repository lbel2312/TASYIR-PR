import React from 'react';
import { useI18n } from '../i18n';

const LanguageSwitcher = ({ className = '' }) => {
  const { lang, setLang, t } = useI18n();
  
  return (
    <div className={`flex items-center language-switcher ${className}`} dir="ltr" style={{ gap: '8px' }}>
      {/* Bouton FR */}
      <button
        type="button"
        onClick={() => setLang('fr')}
        className={`w-8 h-8 rounded-full border-2 transition-all duration-200 flex items-center justify-center text-sm font-medium ${
          lang === 'fr' 
            ? 'bg-gradient-to-r from-green-500 to-blue-500 text-white border-transparent shadow-lg hover:from-green-600 hover:to-blue-600 hover:shadow-xl' 
            : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-900 dark:hover:text-white'
        }`}
        aria-label="Français"
      >
        FR
      </button>
      
      {/* Bouton AR */}
      <button
        type="button"
        onClick={() => setLang('ar')}
        className={`w-8 h-8 rounded-full border-2 transition-all duration-200 flex items-center justify-center text-sm font-medium ${
          lang === 'ar' 
            ? 'bg-gradient-to-r from-green-500 to-blue-500 text-white border-transparent shadow-lg hover:from-green-600 hover:to-blue-600 hover:shadow-xl' 
            : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 hover:border-gray-400 dark:hover:border-gray-500 hover:text-gray-900 dark:hover:text-white'
        }`}
        aria-label="العربية"
      >
        AR
      </button>
    </div>
  );
};

export default LanguageSwitcher;


