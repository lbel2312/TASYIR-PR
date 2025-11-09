import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useI18n } from '../i18n';
import AddIncomeModal from './AddIncomeModal';
import FrenchDatePicker from './FrenchDatePicker';

const AddExpense = () => {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    category: 'autre',
    amount: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [isLoading, setIsLoading] = useState(false);
  const [currentExpenses, setCurrentExpenses] = useState({});
  const [customCategory, setCustomCategory] = useState('');
  const [showCustomCategory, setShowCustomCategory] = useState(true);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [pendingExpense, setPendingExpense] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    fetchCurrentExpenses();
    fetchCurrentBalance();
  }, []);

  // Auto-masquer le message de succès
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  const fetchCurrentExpenses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data) {
        const expenses = {
          loyer: response.data.loyer || 0,
          electricite: response.data.electricite || 0,
          eau: response.data.eau || 0,
          internet: response.data.internet || 0,
          nourriture: response.data.nourriture || 0,
          transport: response.data.transport || 0,
          loisirs: response.data.loisirs || 0,
          sante: response.data.sante || 0
        };

        // Ajouter les catégories personnalisées
        if (response.data.categories_personnalisees) {
          Object.entries(response.data.categories_personnalisees).forEach(([categoryName, value]) => {
            expenses[categoryName] = Number(value) || 0;
          });
        }

        setCurrentExpenses(expenses);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des dépenses:', error);
    }
  };

  const fetchCurrentBalance = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      // Charger overview + objectifs pour reproduire le calcul du Dashboard
      const [overviewRes, goalsRes] = await Promise.all([
        axios.get('http://localhost:5000/api/questionnaire-overview/overview', { headers }),
        axios.get('http://localhost:5000/api/goals', { headers })
      ]);

      const overview = overviewRes?.data || {};
      const goals = Array.isArray(goalsRes?.data) ? goalsRes.data : [];

      // Base balance = revenus ce mois - dépenses ce mois
      // On tente d'abord des champs explicites, sinon fallback vers anciens noms
      const totalIncome = Number(overview?.total_income ?? overview?.revenus_mensuels ?? 0);
      const extraIncome = Number(overview?.extra_income ?? overview?.revenu_supplementaire ?? 0);
      const totalExpenses = Number(overview?.total_expenses ?? overview?.total_depenses ?? 0);
      const baseBalance = (totalIncome + extraIncome) - totalExpenses;

      // Montant déjà épargné dans les objectifs actifs
      const activeGoals = goals.filter(g => (g?.status === 'active'));
      const totalCurrentAmountSaved = activeGoals.reduce((sum, g) => {
        const cur = Number(g.currentAmount ?? g.current_amount ?? g.progress ?? 0) || 0;
        return sum + cur;
      }, 0);

      // Solde réel après objectifs (même logique que Dashboard)
      const realBalanceAfterGoals = Math.max(0, baseBalance - totalCurrentAmountSaved);

      setCurrentBalance(realBalanceAfterGoals);

      console.log('💰 Solde réel APRÈS objectifs (AddExpense aligné Dashboard):', {
        totalIncome,
        extraIncome,
        totalExpenses,
        baseBalance,
        activeGoals: activeGoals.length,
        totalCurrentAmountSaved,
        realBalanceAfterGoals
      });
    } catch (error) {
      console.warn('⚠️ Échec du calcul aligné avec objectifs. Fallback overview seul.', error?.message);
      try {
        // Fallback: logique précédente (overview seulement)
        const token = localStorage.getItem('token');
        const overviewRes = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const overview = overviewRes.data || null;
        const monthlyIncome = Number(overview?.revenus_mensuels ?? overview?.total_income ?? 0) || 0;
        const supplementaryIncome = Number(overview?.revenu_supplementaire ?? overview?.extra_income ?? 0) || 0;
        const totalExpenses = Number(overview?.total_depenses ?? overview?.total_expenses ?? 0) || 0;
        const realBalance = (monthlyIncome + supplementaryIncome) - totalExpenses;
        setCurrentBalance(Math.max(0, realBalance));
      } catch (e) {
        console.error('Erreur lors du chargement du solde réel (fallback):', e);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Si "autre" est sélectionné, afficher le champ de saisie personnalisé
    if (name === 'category' && value === 'autre') {
      setShowCustomCategory(true);
      setCustomCategory('');
    } else if (name === 'category') {
      setShowCustomCategory(false);
      setCustomCategory('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation pour la catégorie personnalisée
    if (formData.category === 'autre' && !customCategory.trim()) {
      alert(t('addExpense.validation.customCategoryRequired', 'Veuillez entrer le nom de la catégorie personnalisée'));
      return;
    }
    
    if (!formData.category || !formData.amount || formData.amount <= 0) {
      alert(t('addExpense.validation.requiredFields', 'Veuillez remplir tous les champs obligatoires'));
      return;
    }

    const newAmount = Number(formData.amount);
    
    // Bloquer si le montant dépasse le solde réel: ouvrir le modal d'ajout de revenu
    if (newAmount > currentBalance) {
      const requiredAmount = newAmount;
      setPendingExpense({
        category: formData.category === 'autre' ? customCategory.trim().toLowerCase() : formData.category,
        amount: newAmount,
        date: formData.date
      });
      setShowIncomeModal(true);
      return;
    }

    // Solde suffisant, on ajoute directement la dépense
    await addExpense(
      newAmount,
      formData.category === 'autre' ? customCategory.trim().toLowerCase() : formData.category,
      formData.date
    );
  };

  const addExpense = async (amount, category, date) => {
    setIsLoading(true);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        alert(t('addExpense.error.noToken', 'Token d\'authentification manquant. Veuillez vous reconnecter.'));
        return;
      }
      
      // Utiliser la catégorie personnalisée si "autre" est sélectionné
      const finalCategory = category;
      
      // Mettre à jour la dépense existante ou créer une nouvelle
      const updatedExpenses = {
        ...currentExpenses,
        [finalCategory]: (currentExpenses[finalCategory] || 0) + amount
      };

      console.log('🔍 Debug catégorie:', {
        category: category,
        finalCategory: finalCategory,
        isAutre: category === 'autre'
      });

      console.log('📤 Données envoyées au backend:', {
        loyer: updatedExpenses.loyer || 0,
        electricite: updatedExpenses.electricite || 0,
        eau: updatedExpenses.eau || 0,
        internet: updatedExpenses.internet || 0,
        nourriture: updatedExpenses.nourriture || 0,
        transport: updatedExpenses.transport || 0,
        loisirs: updatedExpenses.loisirs || 0,
        sante: updatedExpenses.sante || 0
      });

      // Préparer les données à envoyer
      const requestData = {
        loyer: updatedExpenses.loyer || 0,
        electricite: updatedExpenses.electricite || 0,
        eau: updatedExpenses.eau || 0,
        internet: updatedExpenses.internet || 0,
        nourriture: updatedExpenses.nourriture || 0,
        transport: updatedExpenses.transport || 0,
        loisirs: updatedExpenses.loisirs || 0,
        sante: updatedExpenses.sante || 0
      };

      // Inclure TOUTES les catégories personnalisées existantes pour éviter l'écrasement côté backend
      const standardKeys = ['loyer','electricite','eau','internet','nourriture','transport','loisirs','sante'];
      Object.entries(updatedExpenses).forEach(([key, value]) => {
        if (!standardKeys.includes(key)) {
          requestData[key] = Number(value) || 0;
        }
      });

      // Journaliser les catégories envoyées
      const customSent = Object.keys(requestData).filter(k => !standardKeys.includes(k));
      if (customSent.length > 0) {
        console.log('🔍 Catégories personnalisées envoyées:', customSent);
      }

      console.log('📤 Données finales envoyées:', requestData);

      // 1. Mettre à jour les dépenses du questionnaire
      const questionnaireResponse = await axios.put('http://localhost:5000/api/questionnaire/update-expenses', requestData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('✅ Dépenses du questionnaire mises à jour:', questionnaireResponse.data);

      // 2. Créer une transaction individuelle pour cette dépense
      const transactionData = {
        description: `${t('addExpense.transactionDescription', 'Dépense')} - ${getCategoryName(finalCategory)}`,
        amount: amount,
        type: 'expense',
        category: finalCategory,
        date: date
      };

      console.log('📤 Création de transaction:', transactionData);

      const transactionResponse = await axios.post('http://localhost:5000/api/transactions', transactionData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('✅ Transaction créée:', transactionResponse.data);
      console.log('🔄 Redirection vers dashboard avec refresh...');
      setSuccessMessage(t('addExpense.success.added', 'Dépense ajoutée avec succès !'));
      
      // Rediriger vers le dashboard après un court délai pour laisser le temps de voir le popup
      setTimeout(() => {
        navigate('/dashboard?refresh=true');
      }, 1500);
    } catch (error) {
      console.error('❌ Erreur lors de l\'ajout de la dépense:', error);
      
      if (error.response) {
        // Erreur de réponse du serveur
        const errorMessage = error.response.data?.error || error.response.data?.message || 'Erreur serveur';
        alert(t('addExpense.error.server', 'Erreur serveur: {message}').replace('{message}', errorMessage));
      } else if (error.request) {
        // Erreur de connexion
        alert(t('addExpense.error.connection', 'Erreur de connexion au serveur. Vérifiez que le serveur backend est démarré.'));
      } else {
        // Autre erreur
        alert(t('addExpense.error.general', 'Erreur lors de l\'ajout de la dépense: {message}').replace('{message}', error.message));
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleIncomeAdded = async (incomeAmount) => {
    // Rafraîchir le solde après l'ajout du revenu
    await fetchCurrentBalance();
    
    // Si il y a une dépense en attente, la traiter maintenant
    if (pendingExpense) {
      await addExpense(pendingExpense.amount, pendingExpense.category, pendingExpense.date);
      setPendingExpense(null);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD'
    }).format(amount);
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
      autre: '📝'
    };
    return icons[category] || '💰';
  };

  const getCategoryName = (category) => {
    const names = {
      loyer: t('addExpense.rent', 'Loyer'),
      electricite: t('addExpense.electricity', 'Électricité'),
      eau: t('addExpense.water', 'Eau'),
      internet: t('addExpense.internet', 'Internet'),
      nourriture: t('addExpense.food', 'Nourriture'),
      transport: t('addExpense.transport', 'Transport'),
      loisirs: t('addExpense.entertainment', 'Loisirs'),
      sante: t('addExpense.health', 'Santé'),
      autre: t('addExpense.other', 'Autre')
    };
    // Si l'utilisateur a choisi "autre" et a saisi un nom personnalisé, afficher ce nom
    if (category === 'autre' && customCategory && customCategory.trim()) {
      return customCategory.trim();
    }
    return names[category] || category;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Navigation */}
      <nav className="nav-modern">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Link to="/" className="flex items-center space-x-3 group no-underline">
                <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent group-hover:from-green-700 group-hover:to-blue-700 transition-all duration-300">
                  TASYIR
                </span>
              </Link>
            </div>
            <div className="flex items-center space-x-4 nav-actions">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center space-x-1 sm:space-x-2 text-gray-700 hover:text-purple-600 transition-colors duration-200"
              >
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span className="font-medium text-sm sm:text-base hidden sm:inline">{t('addExpense.returnToDashboard', 'Retour au tableau de bord')}</span>
                <span className="font-medium text-sm sm:hidden">{t('goals.back', 'Retour')}</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-col items-center justify-center min-h-screen py-8 md:py-12 px-4 ios-safe-area">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-emerald-500 to-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h1 className="block dark:hidden text-3xl sm:text-4xl font-bold text-teal-700 mb-4">
            {t('addExpense.addNewExpense', 'Ajouter une nouvelle dépense')}
          </h1>
          <h1 className="hidden dark:block text-3xl sm:text-4xl font-bold text-white mb-4">
            {t('addExpense.addNewExpense', 'Ajouter une nouvelle dépense')}
          </h1>
          <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">{t('addExpense.completeMonthlyExpenses', 'Complétez vos dépenses mensuelles')}</p>
        </div>

        {/* Affichage du solde actuel */}
        <div className="w-full max-w-2xl px-4 md:px-0 mb-6">
          <div className="p-4 bg-blue-50 dark:bg-gray-800 rounded-xl border border-blue-200 dark:border-gray-600">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-emerald-500 to-blue-600 rounded-lg flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-blue-900 dark:text-blue-100">{t('addExpense.currentBalance', 'Solde actuel')}</p>
                  <p className="text-lg font-bold text-blue-900 dark:text-blue-100">{formatCurrency(currentBalance)}</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs text-blue-600 dark:text-blue-400">{t('addExpense.realBalance', 'Solde réel disponible')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Formulaire */}
        <div className="w-full max-w-2xl px-4 md:px-0">
          <form onSubmit={handleSubmit} className="form-modern">
            {/* Catégorie (sélecteur masqué - on force 'autre') */}
            <div className="mb-6 hidden">
              <label htmlFor="category" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
                {t('addExpense.expenseCategory', 'Catégorie de dépense')}
              </label>
              <select
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="form-select-modern"
                required
              >
                <option value="">{t('addExpense.selectCategory', 'Sélectionnez une catégorie')}</option>
                <option value="loyer">{t('addExpense.rent', '🏠 Loyer')}</option>
                <option value="electricite">{t('addExpense.electricity', '⚡ Électricité')}</option>
                <option value="eau">{t('addExpense.water', '💧 Eau')}</option>
                <option value="internet">{t('addExpense.internet', '🌐 Internet')}</option>
                <option value="nourriture">{t('addExpense.food', '🍽️ Nourriture')}</option>
                <option value="transport">{t('addExpense.transport', '🚗 Transport')}</option>
                <option value="loisirs">{t('addExpense.entertainment', '🎮 Loisirs')}</option>
                <option value="sante">{t('addExpense.health', '🏥 Santé')}</option>
                <option value="autre">{t('addExpense.other', 'Autre')}</option>
              </select>
            </div>

            {/* Saisie de la catégorie (toujours affichée) */}
            {showCustomCategory && (
              <div className="mb-6">
                <label htmlFor="customCategory" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
                  {t('addExpense.expenseCategory', 'Catégorie de dépense')}
                </label>
                <input
                  type="text"
                  id="customCategory"
                  name="customCategory"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="form-input-modern"
                  placeholder={t('addExpense.enterCustomCategoryName', 'Ex: Loyer, Électricité, Courses...')}
                />
              </div>
            )}

            {/* Montant */}
            <div className="mb-6">
              <label htmlFor="amount" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
                {t('addExpense.amountToAdd', 'Montant à ajouter')}
              </label>
              <div className="relative">
                <input
                  type="number"
                  id="amount"
                  name="amount"
                  value={formData.amount}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Supprimer automatiquement le signe moins et les lettres si présents
                    const cleanValue = value.replace(/[^0-9.]/g, '');
                    setFormData({ ...formData, amount: cleanValue });
                  }}
                  className="w-full px-4 pr-24 py-4 text-lg border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm"
                  placeholder="0"
                  min="0"
                  step="0.01"
                  required
                />
                <div className="absolute inset-y-0 right-0 pr-12 flex items-center pointer-events-none">
                  <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
                </div>
              </div>
            </div>

            {/* Date de la dépense */}
            <div className="mb-6">
              <label htmlFor="date" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
                {t('addExpense.expenseDate', 'Date de la dépense')}
              </label>
              <FrenchDatePicker
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                max={new Date().toISOString().split('T')[0]}
                required
                placeholder={t('addExpense.expenseDatePlaceholder', 'Sélectionner une date')}
              />
              <p className="mt-1 text-xs text-gray-500">{t('addExpense.expenseDateHint', 'Vous pouvez sélectionner une date antérieure.')}</p>
            </div>

            {/* Aperçu des dépenses actuelles */}
            {(formData.category || customCategory) && (
              <div className="mb-8 p-6 bg-blue-50 dark:bg-gray-800 rounded-xl border border-blue-200 dark:border-gray-600">
                <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-4">{t('addExpense.currentExpensesPreview', 'Aperçu de la mise à jour')}</h3>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">{getCategoryIcon(formData.category)}</span>
                    <div>
                      <p className="font-medium text-blue-900 dark:text-blue-100">{getCategoryName(formData.category === 'autre' ? (customCategory || 'autre') : formData.category)}</p>
                      <p className="text-sm text-blue-600 dark:text-blue-400">
                        {t('addExpense.currentAmount', 'Actuel')}: {formatCurrency(currentExpenses[(formData.category === 'autre' ? (customCategory || '').trim().toLowerCase() : formData.category)] || 0)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-blue-600 dark:text-blue-400">+ {formatCurrency(formData.amount || 0)}</p>
                    <p className="font-semibold text-blue-900 dark:text-blue-100">
                      {t('addExpense.newTotal', 'Nouveau total')}: {formatCurrency(((currentExpenses[(formData.category === 'autre' ? (customCategory || '').trim().toLowerCase() : formData.category)] || 0) + (Number(formData.amount) || 0)))}
                    </p>
                  </div>
                </div>
                
                {/* Validation du solde */}
                {formData.amount && (
                  <div className="mt-4 p-3 rounded-lg border">
                    {Number(formData.amount) <= currentBalance ? (
                      <div className="flex items-center space-x-2 text-green-700 bg-green-50 border-green-200">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-sm font-medium">
                          {t('addExpense.balanceSufficient', 'Solde suffisant pour cette dépense')}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2 text-red-700 bg-red-50 border-red-200">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <span className="text-sm font-medium">
                          {t('addExpense.balanceInsufficient', 'Solde insuffisant. Vous devrez ajouter un revenu.')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Boutons d'action */}
            <div className="flex flex-col sm:flex-row gap-4">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex-1 btn-secondary-modern"
              >
                {t('addExpense.cancel', 'Annuler')}
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-xl hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {t('addExpense.addingExpense', 'Ajout en cours...')}
                  </div>
                ) : (
                  t('addExpense.addExpense', 'Ajouter la dépense')
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Modal d'ajout de revenus */}
      <AddIncomeModal
        isOpen={showIncomeModal}
        onClose={() => setShowIncomeModal(false)}
        onIncomeAdded={handleIncomeAdded}
        currentBalance={currentBalance}
        requiredAmount={pendingExpense ? pendingExpense.amount : 0}
      />

      {/* Popup de succès */}
      {successMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-green-200 dark:border-green-700 p-4 max-w-sm">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {successMessage}
                </p>
              </div>
              <div className="flex-shrink-0">
                <button
                  onClick={() => setSuccessMessage('')}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddExpense;