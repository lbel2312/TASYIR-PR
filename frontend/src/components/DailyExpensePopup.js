import React, { useState, useEffect } from 'react';
import FrenchDatePicker from './FrenchDatePicker';
import BudgetAlertPopup from './BudgetAlertPopup';
import axios from 'axios';
import { useI18n } from '../i18n';

const DailyExpensePopup = ({ isOpen, onClose, onExpenseAdded }) => {
  const { t, lang } = useI18n();
  const [step, setStep] = useState('question'); // 'question', 'expense', 'result'
  const [hasExpense, setHasExpense] = useState(null);
  const [expenseData, setExpenseData] = useState({
    category: '',
    amount: '',
    description: ''
  });
  const [currentBudgets, setCurrentBudgets] = useState({}); // conserve: dépenses réelles cumulées (compat)
  const [budgetsByCategory, setBudgetsByCategory] = useState({}); // budgets du questionnaire
  const [expensesByCategory, setExpensesByCategory] = useState({}); // dépenses réelles par catégorie
  const [customCategories, setCustomCategories] = useState([]);
  const [customCategoryName, setCustomCategoryName] = useState('');
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().split('T')[0]); // YYYY-MM-DD
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [showBudgetAlert, setShowBudgetAlert] = useState(false);
  const [budgetAlertData, setBudgetAlertData] = useState(null);
  const [lastSaveMessage, setLastSaveMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      loadCurrentBudgets();
    }
  }, [isOpen]);

  // Effet pour détecter le budget négatif et préparer les données de l'alerte
  useEffect(() => {
    if (expenseData.category && expenseData.amount) {
      const previewCategory = expenseData.category === 'autres' ? (customCategoryName || 'autres') : expenseData.category;
      const catBudget = Number(budgetsByCategory[previewCategory] || 0);
      const catSpent = Number(expensesByCategory[previewCategory] || 0);
      const amt = Number(parseFloat(String(expenseData.amount).replace(/[^\d.-]/g, '').replace(',', '.')) || 0);
      const remainingAfter = catBudget - (catSpent + amt);
      
      // Préparer les données de l'alerte si le reste devient négatif
      if (remainingAfter < 0 && catBudget > 0) {
        setBudgetAlertData({
          category: previewCategory,
          categoryName: getCategoryName(previewCategory),
          budgetAmount: catBudget,
          spentAmount: catSpent,
          newExpenseAmount: amt,
          remainingAfter: remainingAfter
        });
      } else {
        setBudgetAlertData(null);
      }
    }
  }, [expenseData.category, expenseData.amount, customCategoryName, budgetsByCategory, expensesByCategory]);

  const loadCurrentBudgets = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Récupérer les budgets initiaux du questionnaire pour les catégories fixes
      const questionnaireResponse = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      // Tenter d'abord l'endpoint agrégé par catégorie (plus fiable et performant)
      let byCategory = [];
      try {
        const byCategoryRes = await axios.get('http://localhost:5000/api/transactions/by-category', {
          headers: { Authorization: `Bearer ${token}` }
        });
        byCategory = Array.isArray(byCategoryRes.data) ? byCategoryRes.data : (byCategoryRes.data?.data || []);
      } catch {}
      // Récupérer les transactions complètes comme fallback et pour recalcul local
      let transactionsFlat = [];
      try {
        const transactionsResponse = await axios.get('http://localhost:5000/api/transactions', {
          headers: { Authorization: `Bearer ${token}` }
        });
        transactionsFlat = Array.isArray(transactionsResponse.data)
          ? transactionsResponse.data
          : (transactionsResponse.data?.transactions || []);
      } catch {}
      
      // Initialiser les budgets avec les valeurs du questionnaire
      const baseBudgets = {
        loyer: questionnaireResponse.data.loyer || 0,
        electricite: questionnaireResponse.data.electricite || 0,
        eau: questionnaireResponse.data.eau || 0,
        internet: questionnaireResponse.data.internet || 0,
        nourriture: questionnaireResponse.data.nourriture || 0,
        transport: questionnaireResponse.data.transport || 0,
        loisirs: questionnaireResponse.data.loisirs || 0,
        sante: questionnaireResponse.data.sante || 0
      };
      
      // Ajouter les catégories personnalisées du questionnaire
      let customCategoriesFromQuestionnaire = {};
      try {
        const raw = questionnaireResponse.data.categories_personnalisees;
        if (raw) {
          customCategoriesFromQuestionnaire = typeof raw === 'string' ? JSON.parse(raw) : raw;
        }
      } catch {}
      
      // Calculer les montants réels des dépenses par catégorie depuis les données disponibles
      const currentExpenses = {};
      // Recalcul local prioritaire: additionner les transactions unitaires (même logique que Dashboard)
      const clientAgg = new Map();
      if (Array.isArray(transactionsFlat) && transactionsFlat.length > 0) {
        transactionsFlat.forEach(tx => {
          const type = String(tx.type || tx.transaction_type || '').toLowerCase();
          const isExpense = type === 'expense' || type === 'depense' || type === 'dépense';
          if (!isExpense) return;
          const cat = String(tx.category || tx.categorie || tx.category_name || 'autres').trim().toLowerCase();
          const amt = Number(tx.amount || tx.montant || 0);
          if (amt <= 0) return;
          const prev = clientAgg.get(cat) || 0;
          clientAgg.set(cat, prev + amt);
        });
      }
      // Agrégat serveur en secours
      const serverAgg = new Map();
      if (Array.isArray(byCategory) && byCategory.length > 0) {
        byCategory.forEach(row => {
          const cat = String(row.category || row.categorie || row.name || '').trim().toLowerCase();
          const total = Number(row.total_expenses ?? row.total ?? row.montant ?? row.sum ?? 0) || 0;
          if (cat && total > 0) serverAgg.set(cat, (serverAgg.get(cat) || 0) + total);
        });
      }
      // Choisir la meilleure source (priorité agrégat serveur pour période active)
      const sourceAgg = serverAgg.size > 0 ? serverAgg : clientAgg;
      sourceAgg.forEach((v, k) => { currentExpenses[k] = v; });
      
      // Conserver séparément budgets (questionnaire) et dépenses réelles
      const budgets = { ...baseBudgets, ...customCategoriesFromQuestionnaire };
      const spent = { ...currentExpenses };

      console.log('🔍 Budgets chargés (séparés):', {
        budgetsQuestionnaire: budgets,
        depensesReelles: spent
      });

      // Compat: currentBudgets garde les dépenses cumulées (comme avant)
      setCurrentBudgets(spent);
      setBudgetsByCategory(budgets);
      setExpensesByCategory(spent);
      
      // Collecter toutes les catégories personnalisées (du questionnaire + des transactions)
      const allCustomCategories = new Set([
        ...Object.keys(customCategoriesFromQuestionnaire),
        ...Object.keys(currentExpenses).filter(cat => !baseBudgets.hasOwnProperty(cat))
      ]);
      setCustomCategories(Array.from(allCustomCategories));
      
    } catch (error) {
      console.error('Erreur lors du chargement des budgets:', error);
    }
  };

  const handleNoExpense = () => {
    setHasExpense(false);
    setStep('result');
    setResult({
      type: 'success',
      message: lang === 'ar' 
        ? 'ممتاز ! استمر على هذا النحو. شكراً لك على المتابعة اليومية !'
        : 'Parfait ! Continuez comme ça. Merci de votre suivi quotidien !'
    });
  };

  const handleYesExpense = () => {
    setHasExpense(true);
    setStep('expense');
  };

  const handleExpenseChange = (e) => {
    const { name, value } = e.target;
    if (name === 'amount') {
      // Autoriser seulement chiffres, virgule, point; normaliser en point
      const cleaned = String(value).replace(/[^\d.,-]/g, '').replace(',', '.');
      setExpenseData(prev => ({ ...prev, amount: cleaned }));
      return;
    }
    setExpenseData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmitExpense = async (e) => {
    e.preventDefault();
    
    const numericAmount = parseFloat(String(expenseData.amount).replace(/[^\d.-]/g, '').replace(',', '.')) || 0;
    // Déterminer la catégorie cible (incluant 'autres')
    const targetCategoryRaw = expenseData.category === 'autres' ? customCategoryName : expenseData.category;
    const targetCategory = String(targetCategoryRaw || '').trim();
    
    // Validation date: pas de date future
    const today = new Date();
    const chosen = dateValue ? new Date(dateValue) : today;
    if (chosen > new Date(today.toDateString())) {
      alert(lang === 'ar'
        ? 'لا يُسمح بالتاريخ في المستقبل'
        : 'La date future n\'est pas autorisée');
      return;
    }
    
    if (!targetCategory || !numericAmount || numericAmount <= 0) {
      alert(lang === 'ar' 
        ? 'يرجى ملء جميع الحقول المطلوبة'
        : 'Veuillez remplir tous les champs obligatoires'
      );
      return;
    }

    setIsLoading(true);

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Token non trouvé');
      }
      
      console.log('🔍 Ajout de dépense via API transactions:', {
        category: targetCategory,
        amount: numericAmount,
        description: expenseData.description || `Dépense ${getCategoryName(targetCategory)}`,
        date: dateValue
      });

      // Ajouter la transaction dans la base de données via l'API transactions
      const transactionPayload = {
        description: expenseData.description || `Dépense ${getCategoryName(targetCategory)}`,
        amount: numericAmount,
        type: 'expense',
        category: targetCategory,
        date: dateValue
      };

      await axios.post('http://localhost:5000/api/transactions', transactionPayload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('✅ Transaction ajoutée avec succès dans la base de données');
      try {
        sessionStorage.setItem('expensesUpdated', 'true');
        sessionStorage.setItem('lastExpenseUpdate', String(Date.now()));
      } catch {}

      // Calculer le résultat avec les montants actuels
      const currentAmount = currentBudgets[targetCategory] || 0; // Montant actuel dans cette catégorie
      const newTotal = currentAmount + numericAmount; // Nouveau total après ajout
      
      console.log('🔍 Calcul du résultat:', {
        category: targetCategory,
        currentAmount,
        newAmount: numericAmount,
        newTotal
      });

      // Calculer le résultat avec des messages plus précis
      let resultType = 'success';
      let message = '';

      if (lang === 'ar') {
        message = `تم تسجيل المصروف ! 🎉\n\nإجمالي ${getCategoryName(targetCategory)} الآن: ${formatCurrency(newTotal)}`;
        
        if (currentAmount > 0) {
          message += `\n\nتم إضافة ${formatCurrency(numericAmount)} إلى المبلغ السابق ${formatCurrency(currentAmount)}`;
        } else {
          message += `\n\nتم إنشاء فئة جديدة: ${getCategoryName(targetCategory)}`;
        }
      } else {
        message = `Dépense enregistrée ! 🎉\n\nTotal ${getCategoryName(targetCategory)} maintenant: ${formatCurrency(newTotal)}`;
        
        if (currentAmount > 0) {
          message += `\n\nAjout de ${formatCurrency(numericAmount)} au montant précédent ${formatCurrency(currentAmount)}`;
        } else {
          message += `\n\nNouvelle catégorie créée: ${getCategoryName(targetCategory)}`;
        }
      }

      setLastSaveMessage(
        lang === 'ar'
          ? 'تم تسجيل المصروف !'
          : 'Dépense enregistrée !'
      );
      setExpenseData({ category: '', amount: '', description: '' });
      
      // Notifier le parent que la dépense a été ajoutée
      if (onExpenseAdded) {
        onExpenseAdded();
      }

      // Recharger les données pour avoir les montants les plus récents
      await loadCurrentBudgets();
      
      // Si la catégorie est nouvelle et absente du questionnaire, l'ajouter automatiquement (budget 0)
      try {
        const baseKeys = new Set(['loyer','electricite','eau','internet','nourriture','transport','loisirs','sante']);
        const isCustom = !baseKeys.has(String(targetCategory).toLowerCase());
        if (isCustom) {
          const overviewRes = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
            headers: { Authorization: `Bearer ${token}` }
          });
          const ov = overviewRes.data || {};
          const existingCustom = ov.categories_personnalisees || {};
          const alreadyExists = Object.prototype.hasOwnProperty.call(existingCustom, targetCategory);
          if (!alreadyExists) {
            const payload = {
              loyer: Number(ov.loyer) || 0,
              electricite: Number(ov.electricite) || 0,
              eau: Number(ov.eau) || 0,
              internet: Number(ov.internet) || 0,
              nourriture: Number(ov.nourriture) || 0,
              transport: Number(ov.transport) || 0,
              loisirs: Number(ov.loisirs) || 0,
              sante: Number(ov.sante) || 0,
              ...existingCustom,
            };
            // Ajouter la nouvelle catégorie avec budget 0
            payload[targetCategory] = 0;
            await axios.put('http://localhost:5000/api/questionnaire-overview/update-expenses', payload, {
              headers: { Authorization: `Bearer ${token}` }
            });
            try {
              sessionStorage.setItem('expensesUpdated', 'true');
              sessionStorage.setItem('lastExpenseUpdate', String(Date.now()));
            } catch {}
          }
        }
      } catch (e) {
        console.warn('⚠️ Impossible d\'ajouter automatiquement la catégorie au questionnaire:', e?.message);
      }
      
      // Ajouter la catégorie personnalisée à la liste si c'est une nouvelle catégorie
      if (expenseData.category === 'autres' && customCategoryName && !customCategories.includes(customCategoryName)) {
        setCustomCategories(prev => [...prev, customCategoryName]);
      }

    } catch (error) {
      console.error('Erreur lors de l\'ajout de la dépense:', error);
      setResult({
        type: 'error',
        message: lang === 'ar' 
          ? 'خطأ في حفظ المصروف. يرجى المحاولة مرة أخرى.'
          : 'Erreur lors de l\'enregistrement de la dépense. Veuillez réessayer.'
      });
      setStep('result');
    } finally {
      setIsLoading(false);
    }
  };

  const finishSession = () => {
    setResult({
      type: 'success',
      message: lang === 'ar'
        ? 'ممتاز ! شكراً لمتابعتك اليومية !'
        : 'Parfait ! Merci de votre suivi quotidien !'
    });
    setStep('result');
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD'
    }).format(amount);
  };

  const getCategoryName = (category) => {
    if (lang === 'ar') {
      const namesAr = {
        loyer: 'الإيجار',
        electricite: 'الكهرباء',
        eau: 'الماء',
        internet: 'الإنترنت',
        nourriture: 'الطعام',
        transport: 'النقل',
        loisirs: 'الترفيه',
        sante: 'الصحة',
        autres: 'أخرى'
      };
      return namesAr[category] || category;
    } else {
      const names = {
        loyer: 'Loyer',
        electricite: 'Électricité',
        eau: 'Eau',
        internet: 'Internet',
        nourriture: 'Nourriture',
        transport: 'Transport',
        loisirs: 'Loisirs',
        sante: 'Santé',
        autres: 'Autres'
      };
      return names[category] || category;
    }
  };

  const getCategoryIcon = (category) => {
    const icons = {
      loyer: '🏠',
      electricite: '⚡',
      eau: '💧',
      internet: '🌐',
      nourriture: '🍽️',
      transport: '🚗',
      loisirs: '🎮',
      sante: '🏥',
      autres: '🧩'
    };
    return icons[category] || '💰';
  };

  const handleClose = () => {
    if (step === 'result') {
      setStep('question');
      setHasExpense(null);
      setExpenseData({ category: '', amount: '', description: '' });
      setResult(null);
      setShowBudgetAlert(false);
      setBudgetAlertData(null);
      onClose();
    }
  };

  const handleBudgetAlertClose = () => {
    setShowBudgetAlert(false);
    setBudgetAlertData(null);
  };

  // Valeurs dérivées pour l'aperçu
  const previewCategory = expenseData.category === 'autres' ? (customCategoryName || 'autres') : expenseData.category;
  const catName = getCategoryName(previewCategory);
  const catBudget = Number(budgetsByCategory[previewCategory] || 0); // Budget défini
  const catSpent = Number(expensesByCategory[previewCategory] || 0); // Dépenses réelles cumulées
  const catRemaining = catBudget - catSpent; // Reste avant
  const amt = Number(parseFloat(String(expenseData.amount).replace(/[^\d.-]/g, '').replace(',', '.')) || 0); // Nouveau montant à ajouter
  const remainingAfter = catBudget - (catSpent + amt);

  if (!isOpen) return null;

  return (
    <div className="popup-container fixed inset-0 z-[9999] bg-black/40 flex items-center justify-center p-4">
      <div className="popup-content bg-white rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900">{t('dailyPopup.title', 'Suivi quotidien')}</h3>
              <p className="text-xs text-gray-600">{t('dailyPopup.subtitle', 'TASYIR - Gestion des dépenses')}</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {step === 'question' && (
            <div className="text-center">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-3">
                {t('dailyPopup.question', 'Avez-vous dépensé quelque chose aujourd\'hui ?')}
              </h4>
              <div className="flex space-x-3">
                <button
                  onClick={handleYesExpense}
                  className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors font-medium text-sm"
                >
                  {t('dailyPopup.yesButton', 'Oui, j\'ai dépensé')}
                </button>
                <button
                  onClick={handleNoExpense}
                  className="flex-1 px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors font-medium text-sm"
                >
                  {t('dailyPopup.noButton', 'Non, rien dépensé')}
                </button>
              </div>
            </div>
          )}

          {step === 'expense' && (
            <form onSubmit={handleSubmitExpense} className="space-y-3">
              <h4 className="text-base font-semibold text-gray-900 mb-3">
                {t('dailyPopup.expenseTitle', 'Enregistrer votre dépense')}
              </h4>
              {lastSaveMessage && (
                <div className="p-2 rounded-md bg-green-50 border border-green-200 text-green-700 text-xs">
                  {lastSaveMessage}
                </div>
              )}
              
              {/* Catégorie */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('dailyPopup.categoryLabel', 'Catégorie de dépense')}
                </label>
                <select
                  name="category"
                  value={expenseData.category}
                  onChange={handleExpenseChange}
                  className="form-select-modern text-sm"
                  required
                >
                  <option value="">{t('dailyPopup.selectCategory', 'Sélectionnez une catégorie')}</option>
                  <option value="loyer">{t('dailyPopup.categoryLoyer', '🏠 Loyer')}</option>
                  <option value="electricite">{t('dailyPopup.categoryElectricite', '⚡ Électricité')}</option>
                  <option value="eau">{t('dailyPopup.categoryEau', '💧 Eau')}</option>
                  <option value="internet">{t('dailyPopup.categoryInternet', '🌐 Internet')}</option>
                  <option value="nourriture">{t('dailyPopup.categoryNourriture', '🍽️ Nourriture')}</option>
                  <option value="transport">{t('dailyPopup.categoryTransport', '🚗 Transport')}</option>
                  <option value="loisirs">{t('dailyPopup.categoryLoisirs', '🎮 Loisirs')}</option>
                  <option value="sante">{t('dailyPopup.categorySante', '🏥 Santé')}</option>
                  {/* Catégories personnalisées dynamiques */}
                  {customCategories.map((cat) => {
                    const label = `${getCategoryIcon(cat)} ${cat.charAt(0).toUpperCase()}${cat.slice(1)}`;
                    return (
                      <option key={cat} value={cat}>{label}</option>
                    );
                  })}
                  <option value="autres">{`🧩 ${t('dailyPopup.categoryAutres', 'Autres')}`}</option>
                </select>
                {expenseData.category === 'autres' && (
                  <div className="mt-2">
                    <input
                      type="text"
                      value={customCategoryName}
                      onChange={(e) => setCustomCategoryName(e.target.value)}
                      className="form-input-modern text-sm"
                      placeholder={t('dailyPopup.customCategoryPlaceholder', 'Nom de la catégorie')}
                      required
                    />
                  </div>
                )}
              </div>

              {/* Montant */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('dailyPopup.amountLabel', 'Montant dépensé')}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <span className="text-gray-400 text-sm">{t('dailyPopup.currency', 'MAD')}</span>
                  </div>
                  <input
                    type="number"
                    name="amount"
                    value={expenseData.amount}
                    onChange={handleExpenseChange}
                    className="w-full pl-4 pr-12 py-2 border-2 border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent text-sm"
                    placeholder="0"
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
              </div>

              {/* Date de dépense */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('dailyPopup.dateLabel', 'Date de la dépense')}
                </label>
                <FrenchDatePicker
                  name="expenseDate"
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  max={new Date().toISOString().split('T')[0]}
                  className="text-sm"
                  required
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {t('dailyPopup.descriptionLabel', 'Description (optionnelle)')}
                </label>
                <textarea
                  name="description"
                  value={expenseData.description}
                  onChange={handleExpenseChange}
                  rows={2}
                  className="form-input-modern text-sm"
                  placeholder={t('dailyPopup.descriptionPlaceholder', 'Décrivez cette dépense...')}
                />
              </div>

              {/* Aperçu du budget avec logique RESTE mensuel */}
              {expenseData.category && expenseData.amount && (
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <h5 className="font-medium text-blue-900 mb-2 text-sm">{t('dailyPopup.budgetPreviewTitle', '📊 Aperçu du budget')}</h5>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-700">{getCategoryIcon(previewCategory)} {catName}</span>
                      <span className="text-blue-900 font-medium">
                        {t('dailyPopup.definedBudget', 'Budget défini')}: {formatCurrency(catBudget)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-700">{t('dailyPopup.alreadySpent', 'Déjà dépensé')}:</span>
                      <span className="text-blue-900 font-medium">{formatCurrency(catSpent)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-700">{t('dailyPopup.remainingBefore', 'Reste avant')}:</span>
                      <span className={`${catRemaining < 0 ? 'text-red-600 font-semibold' : 'text-green-700 font-medium'}`}>{formatCurrency(catRemaining)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-700">{t('dailyPopup.newExpense', 'Nouvelle dépense')}:</span>
                      <span className="text-blue-900 font-medium">+ {formatCurrency(amt || 0)}</span>
                    </div>
                    <hr className="border-blue-200" />
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-blue-700 font-medium">{t('dailyPopup.remainingAfter', 'Reste après dépense')}:</span>
                      <span className={`${remainingAfter < 0 ? 'text-red-600 font-bold' : 'text-green-700 font-bold'}`}>{formatCurrency(remainingAfter)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Bouton d'alerte budget si dépassement */}
              {budgetAlertData && (
                <div className="p-3 bg-gradient-to-r from-orange-50 to-red-50 rounded-lg border border-orange-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="w-6 h-6 bg-orange-100 rounded-full flex items-center justify-center">
                        <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                      </div>
                      <span className="text-sm font-medium text-orange-900">
                        {lang === 'ar' ? '⚠️ تجاوز الميزانية!' : '⚠️ Budget dépassé!'}
                      </span>
                    </div>
                    <button
                      onClick={() => setShowBudgetAlert(true)}
                      className="px-3 py-1 bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors text-xs font-medium"
                    >
                      {lang === 'ar' ? 'عرض التفاصيل' : 'Voir détails'}
                    </button>
                  </div>
                </div>
              )}

              {/* Boutons */}
              <div className="flex space-x-2 pt-3">
                <button
                  type="button"
                  onClick={() => setStep('question')}
                  className="flex-1 px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors text-sm"
                >
                  {t('dailyPopup.backButton', 'Retour')}
                </button>
                <button
                  type="button"
                  onClick={finishSession}
                  className="flex-1 px-3 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors text-sm"
                >
                  {t('common.close', 'Fermer')}
                </button>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="flex-1 px-3 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50 text-sm"
                >
                  {isLoading ? t('dailyPopup.saving', 'Enregistrement...') : t('dailyPopup.save', 'Enregistrer')}
                </button>
              </div>
            </form>
          )}

          {step === 'result' && (
            <div className="text-center">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3 ${
                result.type === 'success' ? 'bg-green-100' : 
                result.type === 'warning' ? 'bg-yellow-100' : 'bg-red-100'
              }`}>
                <svg className={`w-6 h-6 ${
                  result.type === 'success' ? 'text-green-600' : 
                  result.type === 'warning' ? 'text-yellow-600' : 'text-red-600'
                }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h4 className="text-base font-semibold text-gray-900 mb-3">
                {result.type === 'success' ? t('dailyPopup.perfect', 'Parfait !') : 
                 result.type === 'warning' ? t('dailyPopup.attention', 'Attention !') : t('dailyPopup.error', 'Erreur')}
              </h4>
              <p className="text-gray-600 mb-4 whitespace-pre-line text-sm">
                {result.message}
              </p>
              <button
                onClick={handleClose}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors text-sm"
              >
                {t('dailyPopup.continue', 'Continuer')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Popup d'alerte budget séparé */}
      <BudgetAlertPopup
        isOpen={showBudgetAlert}
        onClose={handleBudgetAlertClose}
        budgetData={budgetAlertData}
      />
    </div>
  );
};

export default DailyExpensePopup;
