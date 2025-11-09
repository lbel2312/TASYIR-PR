// Utilitaires pour forcer la localisation française des calendriers
export const forceFrenchCalendar = () => {
  // Appliquer à tous les calendriers existants
  const dateInputs = document.querySelectorAll('input[type="date"]');
  dateInputs.forEach(input => {
    // Attributs pour forcer le français
    input.setAttribute('lang', 'fr');
    input.setAttribute('data-date-format', 'dd/mm/yyyy');
    input.setAttribute('data-locale', 'fr-FR');
    
    // Forcer la localisation via JavaScript
    if (input._valueSetter) {
      input._valueSetter = input.value;
    }
  });

  // Observer pour les nouveaux calendriers ajoutés dynamiquement
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 1) { // Element node
          const dateInputs = node.querySelectorAll ? node.querySelectorAll('input[type="date"]') : [];
          dateInputs.forEach(input => {
            input.setAttribute('lang', 'fr');
            input.setAttribute('data-date-format', 'dd/mm/yyyy');
            input.setAttribute('data-locale', 'fr-FR');
          });
        }
      });
    });
  });

  // Observer le document entier
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  return observer;
};

// Fonction pour appliquer la localisation française au chargement
export const initFrenchCalendar = () => {
  // Appliquer immédiatement
  forceFrenchCalendar();
  
  // Réappliquer après le chargement complet
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', forceFrenchCalendar);
  } else {
    forceFrenchCalendar();
  }
  
  // Réappliquer après chaque navigation (pour les SPA)
  window.addEventListener('popstate', forceFrenchCalendar);
};

// Fonction pour forcer la localisation du navigateur
export const setBrowserLocale = () => {
  // Essayer de forcer la localisation du navigateur
  if (navigator.language !== 'fr-FR' && navigator.language !== 'fr') {
    // Créer un élément temporaire pour tester la localisation
    const testInput = document.createElement('input');
    testInput.type = 'date';
    testInput.style.position = 'absolute';
    testInput.style.left = '-9999px';
    testInput.setAttribute('lang', 'fr');
    testInput.setAttribute('data-date-format', 'dd/mm/yyyy');
    
    document.body.appendChild(testInput);
    
    // Forcer le focus pour déclencher la localisation
    testInput.focus();
    testInput.blur();
    
    // Nettoyer
    setTimeout(() => {
      document.body.removeChild(testInput);
    }, 100);
  }
};

// CSS dynamique pour masquer les éléments anglais
export const addFrenchCalendarStyles = () => {
  const style = document.createElement('style');
  style.textContent = `
    /* Masquer les boutons natifs en anglais */
    input[type="date"]::-webkit-calendar-picker-indicator {
      filter: invert(0);
      cursor: pointer;
    }
    
    /* Forcer la localisation française */
    input[type="date"][lang="fr"] {
      locale: "fr-FR";
      direction: ltr;
      text-align: left;
    }
    
    /* Styles pour les calendriers français */
    input[type="date"][lang="fr"]::-webkit-datetime-edit {
      color: inherit;
    }
    
    input[type="date"][lang="fr"]::-webkit-datetime-edit-fields-wrapper {
      color: inherit;
    }
    
    input[type="date"][lang="fr"]::-webkit-datetime-edit-text {
      color: inherit;
    }
    
    input[type="date"][lang="fr"]::-webkit-datetime-edit-month-field {
      color: inherit;
    }
    
    input[type="date"][lang="fr"]::-webkit-datetime-edit-day-field {
      color: inherit;
    }
    
    input[type="date"][lang="fr"]::-webkit-datetime-edit-year-field {
      color: inherit;
    }
  `;
  
  document.head.appendChild(style);
};

// Initialisation complète
export const initCompleteFrenchCalendar = () => {
  addFrenchCalendarStyles();
  setBrowserLocale();
  initFrenchCalendar();
};

export default {
  forceFrenchCalendar,
  initFrenchCalendar,
  setBrowserLocale,
  addFrenchCalendarStyles,
  initCompleteFrenchCalendar
};
