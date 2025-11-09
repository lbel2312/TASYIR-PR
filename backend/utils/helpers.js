// Utilitaires pour le formatage et la traduction
const { 
  translateCategory: translateCat,
  isSalaryCategory: isSalaryCat,
  isIncomeCategory,
  isExpenseCategory,
  getCategoryIcon
} = require('../config/categories');
const { translate: translateKey } = require('../config/translations');

/**
 * Traduit une clé dans la langue spécifiée
 * @param {string} lang - Code de langue ('fr' ou 'ar')
 * @param {string} key - Clé de traduction
 * @param {string} fallback - Valeur par défaut si la traduction n'existe pas
 * @returns {string} Texte traduit
 */
const translate = (lang, key, fallback) => {
  return translateKey(key, lang, fallback);
};

// Alias pour la rétrocompatibilité
const translateCategory = translateCat;

/**
 * Formate un montant en MAD
 * @param {number|string} amount - Montant à formater
 * @param {string} lang - Code de langue pour le formatage
 * @returns {string} Montant formaté
 */
const formatCurrency = (amount, lang = 'fr') => {
  const numAmount = Number(amount) || 0;
  return new Intl.NumberFormat(lang === 'ar' ? 'ar-MA' : 'fr-MA', {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(numAmount);
};

// Alias pour la rétrocompatibilité
const isSalaryCategory = isSalaryCat;

/**
 * Nettoie une chaîne de caractères
 * @param {string} str - Chaîne à nettoyer
 * @returns {string} Chaîne nettoyée
 */
const cleanString = (str) => {
  if (!str) return '';
  return String(str)
    .trim()
    .replace(/[\u0300-\u036f]/g, '') // Supprime les accents
    .replace(/[^\w\s-]/g, '') // Garde uniquement les caractères alphanumériques, espaces et tirets
    .replace(/\s+/g, ' '); // Remplace les espaces multiples par un seul
};

module.exports = {
  translate,
  translateCategory,
  formatCurrency,
  isSalaryCategory,
  isIncomeCategory,
  isExpenseCategory,
  getCategoryIcon,
  cleanString
};
