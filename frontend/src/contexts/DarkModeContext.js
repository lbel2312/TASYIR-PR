import React, { createContext, useContext, useState, useEffect } from 'react';

const DarkModeContext = createContext();

export const useDarkMode = () => {
  const context = useContext(DarkModeContext);
  if (!context) {
    throw new Error('useDarkMode must be used within a DarkModeProvider');
  }
  return context;
};

export const DarkModeProvider = ({ children }) => {
  // Initialisation immédiate depuis localStorage
  const [isDark, setIsDark] = useState(() => {
    // Vérifier localStorage immédiatement
    const savedMode = localStorage.getItem('darkMode');
    if (savedMode !== null) {
      return savedMode === 'true';
    }
    // Fallback sur la préférence système
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Appliquer immédiatement le mode sombre au chargement
  useEffect(() => {
    // Appliquer le mode sombre immédiatement pour éviter le flash
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Sauvegarder dans localStorage et appliquer le mode sombre
  useEffect(() => {
    // Sauvegarder la préférence
    localStorage.setItem('darkMode', isDark.toString());
    
    // Appliquer le mode sombre au document
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Écouter les changements de préférence système
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = (e) => {
      // Seulement si l'utilisateur n'a pas de préférence sauvegardée
      const savedMode = localStorage.getItem('darkMode');
      if (savedMode === null) {
        setIsDark(e.matches);
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const toggleDarkMode = () => {
    setIsDark(!isDark);
  };

  const value = {
    isDark,
    toggleDarkMode,
  };

  return (
    <DarkModeContext.Provider value={value}>
      {children}
    </DarkModeContext.Provider>
  );
};
