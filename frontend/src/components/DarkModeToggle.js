import React from 'react';
import { useI18n } from '../i18n';
import { useDarkMode } from '../contexts/DarkModeContext';

const DarkModeToggle = () => {
  const { t } = useI18n();
  const { isDark, toggleDarkMode } = useDarkMode();

  return (
    <button
      onClick={toggleDarkMode}
      className="dark-mode-toggle w-8 h-8 rounded-full bg-gray-100/80 hover:bg-gray-200/80 transition-all duration-200 border border-gray-300/50 dark:bg-gray-700/80 dark:hover:bg-gray-600/80 dark:border-gray-600/50 flex items-center justify-center"
      style={{ direction: 'ltr' }}
      aria-label={isDark ? t('common.lightMode', 'Mode clair') : t('common.darkMode', 'Mode sombre')}
    >
      {isDark ? (
        // Icône soleil pour le mode clair
        <svg className="w-5 h-5 text-gray-700 dark:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ display: 'block', margin: '0 auto' }}>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        // Icône lune pour le mode sombre
        <svg className="w-5 h-5 text-gray-700 dark:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ display: 'block', margin: '0 auto' }}>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
    </button>
  );
};

export default DarkModeToggle;
