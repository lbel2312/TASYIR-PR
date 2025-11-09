/**
 * Fichier de configuration pour les traductions de l'application
 * Centralise toutes les chaînes de caractères pour une meilleure maintenabilité
 */

const TRANSLATIONS = {
  // Général
  appName: {
    fr: 'Taysir',
    ar: 'تيسير'
  },
  loading: {
    fr: 'Chargement...',
    ar: 'جاري التحميل...'
  },
  save: {
    fr: 'Enregistrer',
    ar: 'حفظ'
  },
  cancel: {
    fr: 'Annuler',
    ar: 'إلغاء'
  },
  
  // Menu principal
  dashboard: {
    fr: 'Tableau de bord',
    ar: 'لوحة التحكم'
  },
  transactions: {
    fr: 'Transactions',
    ar: 'المعاملات'
  },
  categories: {
    fr: 'Catégories',
    ar: 'الفئات'
  },
  reports: {
    fr: 'Rapports',
    ar: 'التقارير'
  },
  settings: {
    fr: 'Paramètres',
    ar: 'الإعدادات'
  },
  
  // Transactions
  addTransaction: {
    fr: 'Ajouter une transaction',
    ar: 'إضافة معاملة'
  },
  editTransaction: {
    fr: 'Modifier la transaction',
    ar: 'تعديل المعاملة'
  },
  deleteTransaction: {
    fr: 'Supprimer la transaction',
    ar: 'حذف المعاملة'
  },
  transactionDate: {
    fr: 'Date',
    ar: 'التاريخ'
  },
  amount: {
    fr: 'Montant',
    ar: 'المبلغ'
  },
  description: {
    fr: 'Description',
    ar: 'الوصف'
  },
  category: {
    fr: 'Catégorie',
    ar: 'الفئة'
  },
  type: {
    fr: 'Type',
    ar: 'النوع'
  },
  income: {
    fr: 'Revenu',
    ar: 'دخل'
  },
  expense: {
    fr: 'Dépense',
    ar: 'مصروف'
  },
  
  // Tableau de bord
  monthlySummary: {
    fr: 'Résumé mensuel',
    ar: 'ملخص شهري'
  },
  incomeVsExpenses: {
    fr: 'Revenus vs Dépenses',
    ar: 'الدخل مقابل المصروفات'
  },
  recentTransactions: {
    fr: 'Dernières transactions',
    ar: 'آخر المعاملات'
  },
  
  // Messages
  confirmDelete: {
    fr: 'Êtes-vous sûr de vouloir supprimer cet élément ?',
    ar: 'هل أنت متأكد من رغبتك في حذف هذا العنصر؟'
  },
  savedSuccessfully: {
    fr: 'Enregistré avec succès',
    ar: 'تم الحفظ بنجاح'
  },
  errorOccurred: {
    fr: 'Une erreur est survenue',
    ar: 'حدث خطأ ما'
  },
  noDataAvailable: {
    fr: 'Aucune donnée disponible',
    ar: 'لا توجد بيانات متاحة'
  },
  
  // Périodes
  thisMonth: {
    fr: 'Ce mois-ci',
    ar: 'هذا الشهر'
  },
  lastMonth: {
    fr: 'Le mois dernier',
    ar: 'الشهر الماضي'
  },
  thisYear: {
    fr: 'Cette année',
    ar: 'هذه السنة'
  },
  custom: {
    fr: 'Personnalisé',
    ar: 'مخصص'
  }
};

/**
 * Traduit une clé dans la langue spécifiée
 * @param {string} key - Clé de traduction
 * @param {string} lang - Code de langue ('fr' ou 'ar')
 * @param {string} fallback - Valeur par défaut si la traduction n'existe pas
 * @returns {string} Texte traduit
 */
const translate = (key, lang = 'fr', fallback = '') => {
  const translation = TRANSLATIONS[key];
  if (!translation) return fallback || key;
  return translation[lang === 'ar' ? 'ar' : 'fr'] || fallback || key;
};

module.exports = {
  TRANSLATIONS,
  translate
};
