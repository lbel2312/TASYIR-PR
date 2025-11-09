import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useI18n } from '../i18n';

const EditExpenses = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    rent: '',
    electricity: '',
    water: '',
    internet: '',
    food: '',
    transport: '',
    leisure: '',
    health: ''
  });
  const [customCategories, setCustomCategories] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [confirmDelete, setConfirmDelete] = useState({ open: false, category: null });
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);

  useEffect(() => {
    loadCurrentExpenses();
  }, []);

  // Auto-masquer les messages de succès et d'erreur
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage('');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (errorMessage) {
      const timer = setTimeout(() => {
        setErrorMessage('');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [errorMessage]);

  const loadCurrentExpenses = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Token manquant');
      
      // Récupérer les données du questionnaire et toutes les transactions
      const [overviewResponse, transactionsResponse] = await Promise.all([
        axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get('http://localhost:5000/api/transactions', {
        headers: { Authorization: `Bearer ${token}` }
        })
      ]);

      if (overviewResponse.data) {
        console.log('🔍 Données reçues dans EditExpenses:', overviewResponse.data);
        
        setFormData({
          rent: overviewResponse.data.loyer || '',
          electricity: overviewResponse.data.electricite || '',
          water: overviewResponse.data.eau || '',
          internet: overviewResponse.data.internet || '',
          food: overviewResponse.data.nourriture || '',
          transport: overviewResponse.data.transport || '',
          leisure: overviewResponse.data.loisirs || '',
          health: overviewResponse.data.sante || ''
        });

        console.log('🔍 FormData mis à jour:', {
          rent: overviewResponse.data.loyer || '',
          electricity: overviewResponse.data.electricite || '',
          water: overviewResponse.data.eau || '',
          internet: overviewResponse.data.internet || '',
          food: overviewResponse.data.nourriture || '',
          transport: overviewResponse.data.transport || '',
          leisure: overviewResponse.data.loisirs || '',
          health: overviewResponse.data.sante || ''
        });

        // Charger les catégories personnalisées du questionnaire
        let customCategoriesFromQuestionnaire = {};
        if (overviewResponse.data.categories_personnalisees) {
          console.log('🔍 Catégories personnalisées du questionnaire:', overviewResponse.data.categories_personnalisees);
          customCategoriesFromQuestionnaire = overviewResponse.data.categories_personnalisees;
        }

        // Récupérer les catégories personnalisées des transactions (ajoutées via "Suivi quotidien")
        const transactions = Array.isArray(transactionsResponse.data) 
          ? transactionsResponse.data 
          : (transactionsResponse.data?.transactions || []);
        
        // Liste des catégories prédéfinies à exclure
        const predefinedCategories = ['loyer', 'logement', 'electricite', 'électricité', 'electricité', 'eau', 'internet', 'nourriture', 'transport', 'loisirs', 'sante', 'santé', 'autre', 'autres'];
        const normalize = (s) => String(s || '').toLowerCase().trim();
        
        // Agrégation des dépenses par catégorie depuis les transactions
        const categoriesFromTransactions = {};
        transactions.forEach(tx => {
          const type = String(tx.type || tx.transaction_type || '').toLowerCase();
          // Ne prendre que les dépenses
          if (type !== 'expense' && type !== 'depense' && type !== 'dépense') return;
          
          const category = String(tx.category || tx.categorie || '').trim();
          const normalizedCategory = normalize(category);
          
          // Exclure les catégories prédéfinies et vides
          if (!category || predefinedCategories.includes(normalizedCategory)) return;
          
          const amount = Number(tx.amount || tx.montant || 0);
          if (amount <= 0) return;
          
          // Utiliser le nom original de la catégorie (pas normalisé) comme clé pour l'affichage
          if (!categoriesFromTransactions[category]) {
            categoriesFromTransactions[category] = 0;
          }
          categoriesFromTransactions[category] += amount;
        });

        console.log('🔍 Catégories trouvées dans les transactions:', categoriesFromTransactions);

        // Fusionner les catégories du questionnaire avec celles des transactions
        // Priorité: si une catégorie existe dans le questionnaire, utiliser sa valeur
        // Sinon, utiliser le total des dépenses des transactions
        const mergedCategories = { ...customCategoriesFromQuestionnaire };
        
        Object.entries(categoriesFromTransactions).forEach(([categoryName, totalAmount]) => {
          // Si la catégorie n'existe pas dans le questionnaire, l'ajouter avec le total des transactions
          if (!mergedCategories[categoryName]) {
            mergedCategories[categoryName] = totalAmount;
          }
          // Si elle existe mais vaut 0 dans le questionnaire, utiliser le total des transactions
          else if (Number(mergedCategories[categoryName]) === 0) {
            mergedCategories[categoryName] = totalAmount;
          }
          // Sinon, garder la valeur du questionnaire (l'utilisateur peut la modifier)
        });

        console.log('🔍 Catégories fusionnées (questionnaire + transactions):', mergedCategories);
        setCustomCategories(mergedCategories);
      } else {
        console.log('⚠️ Aucune donnée reçue dans EditExpenses');
      }
    } catch (error) {
      console.error('Erreur lors du chargement des dépenses:', error);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const handleCustomCategoryChange = (categoryName, value) => {
    setCustomCategories(prev => ({
      ...prev,
      [categoryName]: value
    }));
  };

  const handleDeleteCustomCategory = (categoryName) => {
    setConfirmDelete({ open: true, category: categoryName });
  };

  const confirmDeleteCategory = () => {
    const categoryName = confirmDelete.category;
    setCustomCategories(prev => {
      const newCategories = { ...prev };
      delete newCategories[categoryName];
      return newCategories;
    });
    setConfirmDelete({ open: false, category: null });
  };

  const cancelDeleteCategory = () => {
    setConfirmDelete({ open: false, category: null });
  };

  const handleDeleteAllCustomCategories = () => {
    setConfirmDeleteAll(true);
  };

  const handleDeleteSpecificCategories = () => {
    const categoriesToDelete = Object.keys(customCategories);
    if (categoriesToDelete.length === 0) {
      setErrorMessage('Aucune catégorie personnalisée à supprimer');
      return;
    }

    const categoryList = categoriesToDelete.join(', ');
    if (window.confirm(`Voulez-vous supprimer ces catégories : ${categoryList} ?`)) {
      setCustomCategories({});
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Token manquant');
      
      // Préparer les données avec les catégories personnalisées
      const requestData = {
        loyer: Number(formData.rent) || 0,
        electricite: Number(formData.electricity) || 0,
        eau: Number(formData.water) || 0,
        internet: Number(formData.internet) || 0,
        nourriture: Number(formData.food) || 0,
        transport: Number(formData.transport) || 0,
        loisirs: Number(formData.leisure) || 0,
        sante: Number(formData.health) || 0
      };

      // Ajouter seulement les catégories personnalisées avec des valeurs > 0
      Object.entries(customCategories).forEach(([categoryName, value]) => {
        const numValue = Number(value);
        if (numValue > 0) {
          requestData[categoryName] = numValue;
        }
        // Les catégories avec des valeurs <= 0 ne sont pas ajoutées, donc elles seront supprimées
      });


      const response = await axios.put('http://localhost:5000/api/questionnaire-overview/update-expenses', requestData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setSuccessMessage(t('editExpenses.success', 'Dépenses mises à jour avec succès !'));
      
      // Marquer que les données ont été modifiées pour forcer le rechargement du dashboard
      sessionStorage.setItem('expensesUpdated', 'true');
      sessionStorage.setItem('lastExpenseUpdate', new Date().toISOString());
      
      console.log('✅ Dépenses mises à jour, marquage pour rechargement du dashboard');
      
      // Rediriger après un court délai pour laisser le temps de voir le message
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (error) {
      const backendMsg = error?.response?.data?.message || error?.response?.data?.error || error.message;
      console.error('Erreur lors de la mise à jour:', error?.response?.data || error.message);
      setErrorMessage(t('editExpenses.error', 'Erreur lors de la mise à jour des dépenses\n{message}').replace('{message}', backendMsg || ''));
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoadingData) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 text-green-500 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-gray-600 dark:text-gray-300 dark:text-gray-300">{t('editExpenses.loading', 'Chargement de vos dépenses...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 dark:from-gray-900 dark:to-gray-800">
      {/* Navigation */}
      <nav className="nav-modern">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex items-center space-x-3 group no-underline">
                <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent group-hover:from-green-700 group-hover:to-blue-700 transition-all duration-300">
                  TASYIR
                </span>
              </div>
            </div>
            <div className="flex items-center space-x-4 nav-actions">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center space-x-1 sm:space-x-2 text-gray-700 hover:text-purple-600 transition-colors duration-200"
              >
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span className="font-medium text-sm sm:text-base hidden sm:inline">{t('editExpenses.returnToDashboard', 'Retour au tableau de bord')}</span>
                <span className="font-medium text-sm sm:hidden">{t('goals.back', 'Retour')}</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-col items-center justify-center min-h-screen py-8 md:py-12 px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-r from-emerald-500 to-blue-600 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="block dark:hidden text-3xl sm:text-4xl font-bold text-teal-700 mb-2">
            {t('editExpenses.updateExpenses', 'Modifier vos dépenses')}
          </h1>
          <h1 className="hidden dark:block text-3xl sm:text-4xl font-bold text-white mb-2">
            {t('editExpenses.updateExpenses', 'Modifier vos dépenses')}
          </h1>
          <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">{t('editExpenses.updateDescription', 'Mettez à jour vos dépenses mensuelles selon vos changements')}</p>
        </div>

        {/* Formulaire */}
        <div className="w-full max-w-2xl">
          <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 border border-gray-100 dark:border-gray-700">
            <div className="space-y-8">
              {/* Dépenses fixes */}
              <div>
                <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">{t('editExpenses.fixedExpenses', 'Vos dépenses fixes mensuelles')}</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="group">
                    <label htmlFor="rent" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🏠</span>
                      {t('editExpenses.housing', 'Logement')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="rent"
                        name="rent"
                        value={formData.rent}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="electricity" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">⚡</span>
                      {t('editExpenses.electricity', 'Électricité')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="electricity"
                        name="electricity"
                        value={formData.electricity}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="water" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">💧</span>
                      {t('editExpenses.water', 'Eau')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="water"
                        name="water"
                        value={formData.water}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="internet" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🌐</span>
                      {t('editExpenses.internet', 'Internet')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="internet"
                        name="internet"
                        value={formData.internet}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="food" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🍽️</span>
                      {t('editExpenses.food', 'Nourriture')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="food"
                        name="food"
                        value={formData.food}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="transport" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🚗</span>
                      {t('editExpenses.transport', 'Transport')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="transport"
                        name="transport"
                        value={formData.transport}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="leisure" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🎮</span>
                      {t('editExpenses.leisure', 'Loisirs')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="leisure"
                        name="leisure"
                        value={formData.leisure}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>

                  <div className="group">
                    <label htmlFor="health" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                      <span className="text-lg mr-2">🏥</span>
                      {t('editExpenses.health', 'Santé')}
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        id="health"
                        name="health"
                        value={formData.health}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Catégories personnalisées */}
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">{t('editExpenses.customCategories', 'Vos catégories personnalisées')}</h2>
                  {Object.keys(customCategories).length > 0 && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleDeleteAllCustomCategories}
                        className="px-3 py-1 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors text-sm"
                        title={t('editExpenses.deleteAllCategoriesTitle', 'Supprimer toutes les catégories personnalisées')}
                      >
                        {t('editExpenses.deleteAllCategories', 'Supprimer toutes')}
                      </button>
                    </div>
                  )}
                </div>

                {/* Message si aucune catégorie personnalisée */}
                {Object.keys(customCategories).length === 0 ? (
                  <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                    <svg className="w-12 h-12 mx-auto mb-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <p className="text-gray-600 dark:text-gray-300">Aucune catégorie personnalisée</p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Les catégories que vous ajoutez depuis "Ajouter une dépense" apparaîtront ici</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {Object.entries(customCategories).map(([categoryName, value]) => (
                      <div key={categoryName} className="group border border-gray-200 dark:border-gray-600 rounded-lg p-4 hover:border-red-300 dark:hover:border-red-500 transition-colors">
                        <div className="flex justify-between items-center mb-2">
                          <label htmlFor={categoryName} className="block text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center">
                            <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm0-2a6 6 0 100-12 6 6 0 000 12z" clipRule="evenodd" />
                            </svg>
                            {categoryName}
                          </label>
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomCategory(categoryName)}
                            className="text-red-500 hover:text-red-600 focus:outline-none p-1"
                            title={`Supprimer la catégorie "${categoryName}"`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                        <div className="relative">
                          <input
                            type="number"
                            id={categoryName}
                            name={categoryName}
                            value={value}
                            onChange={(e) => handleCustomCategoryChange(categoryName, e.target.value)}
                            className="w-full px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            placeholder="0"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Boutons d'action */}
            <div className="flex flex-col sm:flex-row gap-4 mt-10">
              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="flex-1 px-4 py-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-all duration-200 font-semibold"
              >
                {t('editExpenses.cancel', 'Annuler')}
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="flex-1 px-4 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transform hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100 font-semibold shadow-lg hover:shadow-xl"
              >
                {isLoading ? (
                  <div className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    {t('editExpenses.updating', 'Mise à jour...')}
                  </div>
                ) : (
                  t('editExpenses.update', 'Mettre à jour')
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {confirmDelete.open && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="text-center mb-4">
              <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('editExpenses.deleteTitle', 'Supprimer la catégorie')}</h3>
              <p className="text-gray-600 dark:text-gray-300">
                {t('editExpenses.confirmDelete', 'Êtes-vous sûr de vouloir supprimer cette catégorie ?')} {confirmDelete.category ? `"${confirmDelete.category}"` : ''}
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={cancelDeleteCategory} className="flex-1 px-4 py-3 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                {t('common.cancel', 'Annuler')}
              </button>
              <button type="button" onClick={confirmDeleteCategory} className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                {t('common.delete', 'Supprimer')}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteAll && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-6">
            <div className="text-center mb-4">
              <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">{t('editExpenses.deleteAllTitle', 'Supprimer toutes les catégories')}</h3>
              <p className="text-gray-600 dark:text-gray-300">
                {t('editExpenses.deleteAllConfirm', 'Voulez-vous supprimer TOUTES les catégories personnalisées ? Cette action ne peut pas être annulée.')}
              </p>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setConfirmDeleteAll(false)} className="flex-1 px-4 py-3 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
                {t('common.cancel', 'Annuler')}
              </button>
              <button type="button" onClick={() => { setCustomCategories({}); setConfirmDeleteAll(false); }} className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                {t('common.delete', 'Supprimer')}
              </button>
            </div>
          </div>
        </div>
      )}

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
                <p className="text-sm font-medium text-gray-900 dark:text-white dark:text-white">
                  {successMessage}
                </p>
              </div>
              <div className="flex-shrink-0">
                <button
                  onClick={() => setSuccessMessage('')}
                  className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-300 transition-colors"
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

      {/* Popup d'erreur */}
      {errorMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-red-200 dark:border-red-700 p-4 max-w-sm">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white dark:text-white whitespace-pre-line">
                  {errorMessage}
                </p>
              </div>
              <div className="flex-shrink-0">
                <button
                  onClick={() => setErrorMessage('')}
                  className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-gray-300 transition-colors"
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

export default EditExpenses;
