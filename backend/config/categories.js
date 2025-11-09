/**
 * Fichier de configuration pour les catégories de transactions
 * Centralise la gestion des catégories et leurs traductions
 */

// Catégories de base avec leurs traductions
const CATEGORIES = {
  FOOD: {
    key: 'food',
    fr: 'Nourriture',
    ar: 'طعام',
    icon: '🍔',
    type: 'expense'
  },
  TRANSPORT: {
    key: 'transport',
    fr: 'Transport',
    ar: 'نقل',
    icon: '🚗',
    type: 'expense'
  },
  ENTERTAINMENT: {
    key: 'entertainment',
    fr: 'Loisirs',
    ar: 'ترفيه',
    icon: '🎭',
    type: 'expense'
  },
  HEALTH: {
    key: 'health',
    fr: 'Santé',
    ar: 'صحة',
    icon: '🏥',
    type: 'expense'
  },
  EDUCATION: {
    key: 'education',
    fr: 'Éducation',
    ar: 'تعليم',
    icon: '📚',
    type: 'expense'
  },
  SHOPPING: {
    key: 'shopping',
    fr: 'Shopping',
    ar: 'تسوق',
    icon: '🛍️',
    type: 'expense'
  },
  BILLS: {
    key: 'bills',
    fr: 'Factures',
    ar: 'فواتير',
    icon: '💸',
    type: 'expense'
  },
  RENT: {
    key: 'rent',
    fr: 'Loyer',
    ar: 'إيجار',
    icon: '🏠',
    type: 'expense'
  },
  UTILITIES: {
    key: 'utilities',
    fr: 'Services publics',
    ar: 'مرافق',
    icon: '💡',
    type: 'expense'
  },
  INSURANCE: {
    key: 'insurance',
    fr: 'Assurance',
    ar: 'تأمين',
    icon: '🛡️',
    type: 'expense'
  },
  SAVINGS: {
    key: 'savings',
    fr: 'Épargne',
    ar: 'ادخار',
    icon: '💰',
    type: 'saving'
  },
  INVESTMENT: {
    key: 'investment',
    fr: 'Investissement',
    ar: 'استثمار',
    icon: '📈',
    type: 'investment'
  },
  SALARY: {
    key: 'salary',
    fr: 'Salaire',
    ar: 'راتب',
    icon: '💼',
    type: 'income',
    isSalary: true
  },
  FREELANCE: {
    key: 'freelance',
    fr: 'Freelance',
    ar: 'عمل حر',
    icon: '👨‍💻',
    type: 'income'
  },
  BUSINESS: {
    key: 'business',
    fr: 'Business',
    ar: 'أعمال',
    icon: '🏢',
    type: 'income'
  },
  OTHER: {
    key: 'other',
    fr: 'Autres',
    ar: 'أخرى',
    icon: '📌',
    type: 'other'
  }
};

// Liste des catégories de dépenses
const EXPENSE_CATEGORIES = Object.values(CATEGORIES)
  .filter(cat => cat.type === 'expense')
  .map(cat => cat.key);

// Liste des catégories de revenus
const INCOME_CATEGORIES = Object.values(CATEGORIES)
  .filter(cat => cat.type === 'income')
  .map(cat => cat.key);

// Liste des catégories d'épargne et d'investissement
const SAVING_CATEGORIES = Object.values(CATEGORIES)
  .filter(cat => ['saving', 'investment'].includes(cat.type))
  .map(cat => cat.key);

// Catégories considérées comme des salaires
const SALARY_CATEGORIES = Object.values(CATEGORIES)
  .filter(cat => cat.isSalary)
  .map(cat => cat.key);

/**
 * Traduit une catégorie dans la langue spécifiée
 * @param {string} category - Clé de la catégorie
 * @param {string} lang - Langue ('fr' ou 'ar')
 * @returns {string} Catégorie traduite
 */
const translateCategory = (category, lang = 'fr') => {
  if (!category) return CATEGORIES.OTHER[lang === 'ar' ? 'ar' : 'fr'];
  
  const cat = Object.values(CATEGORIES).find(
    c => c.key === category.toLowerCase()
  );
  
  return cat ? cat[lang === 'ar' ? 'ar' : 'fr'] : category;
};

/**
 * Vérifie si une catégorie est un type de revenu
 * @param {string} category - Catégorie à vérifier
 * @returns {boolean}
 */
const isIncomeCategory = (category) => {
  return INCOME_CATEGORIES.includes(category?.toLowerCase());
};

/**
 * Vérifie si une catégorie est un type de dépense
 * @param {string} category - Catégorie à vérifier
 * @returns {boolean}
 */
const isExpenseCategory = (category) => {
  return EXPENSE_CATEGORIES.includes(category?.toLowerCase());
};

/**
 * Vérifie si une catégorie est un salaire
 * @param {string} category - Catégorie à vérifier
 * @returns {boolean}
 */
const isSalaryCategory = (category) => {
  return SALARY_CATEGORIES.includes(category?.toLowerCase());
};

/**
 * Récupère l'icône d'une catégorie
 * @param {string} category - Clé de la catégorie
 * @returns {string} Icône
 */
const getCategoryIcon = (category) => {
  if (!category) return CATEGORIES.OTHER.icon;
  
  const cat = Object.values(CATEGORIES).find(
    c => c.key === category.toLowerCase()
  );
  
  return cat ? cat.icon : CATEGORIES.OTHER.icon;
};

module.exports = {
  CATEGORIES,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SAVING_CATEGORIES,
  SALARY_CATEGORIES,
  translateCategory,
  isIncomeCategory,
  isExpenseCategory,
  isSalaryCategory,
  getCategoryIcon
};
