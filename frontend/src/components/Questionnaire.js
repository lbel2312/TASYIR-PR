import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useI18n } from '../i18n';
import LanguageSwitcher from './LanguageSwitcher';
import DarkModeToggle from './DarkModeToggle';
import WelcomePopup from './WelcomePopup';

const Questionnaire = () => {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    monthlyIncome: '',
    extraIncome: '',
    reserve: '',
    monthlyExpense: '',
    financialGoal: 'Épargner',
    otherGoal: '',
    goalAmount: '',
    goalDate: '',
    rent: '',
    electricity: '',
    water: '',
    internet: '',
    food: '',
    transport: '',
    leisure: '',
    health: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const [otherGoalError, setOtherGoalError] = useState('');
  const [extraIncomeError, setExtraIncomeError] = useState('');
  const [reserveError, setReserveError] = useState('');
  const [monthlyIncomeError, setMonthlyIncomeError] = useState('');
  const [goalAmountError, setGoalAmountError] = useState('');
  const [goalDateError, setGoalDateError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Vérifier si l'utilisateur est connecté au chargement du composant
  React.useEffect(() => {
    try {
      const userStr = localStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;
      const token = localStorage.getItem('token');
      
      console.log('🔍 Vérification de connexion - Token:', !!token);
      console.log('🔍 Vérification de connexion - User:', user);
      
      if (!token || !user || (!user.prenom && !user.nom)) {
        console.log('⚠️ Utilisateur non connecté, redirection vers login');
        navigate('/login');
        return;
      }

      // Vérifier si c'est le premier accès (après inscription)
      const hasSeenWelcome = sessionStorage.getItem('welcomePopupShown');
      if (!hasSeenWelcome) {
        setShowWelcomePopup(true);
        sessionStorage.setItem('welcomePopupShown', 'true');
      }
    } catch (error) {
      console.error('❌ Erreur lors du parsing des données utilisateur:', error);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/login');
    }
  }, [navigate]);

  // Forcer l'affichage en français des calendriers
  useEffect(() => {
    const forceFrenchCalendar = () => {
      const dateInputs = document.querySelectorAll('input[type="date"]');
      dateInputs.forEach(input => {
        // Ajouter les attributs pour forcer le français
        input.setAttribute('lang', 'fr');
        input.setAttribute('data-date-format', 'dd/mm/yyyy');
        
        // Ajouter un placeholder en français
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        const placeholderDate = tomorrow.toISOString().split('T')[0];
        input.setAttribute('placeholder', `Ex: ${placeholderDate}`);
      });
    };

    // Appliquer immédiatement
    forceFrenchCalendar();
    
    // Appliquer aussi après un délai pour s'assurer que le DOM est chargé
    setTimeout(forceFrenchCalendar, 100);
  }, []);

  // Fonction pour récupérer le nom d'utilisateur
  const getUserName = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        console.log('⚠️ Aucune donnée utilisateur trouvée dans localStorage');
        return 'Utilisateur';
      }
      
      const user = JSON.parse(userStr);
      console.log('🔍 Données utilisateur récupérées:', user);
      
      // Vérifier si les données sont valides
      if (!user || typeof user !== 'object') {
        console.log('⚠️ Données utilisateur invalides');
        return 'Utilisateur';
      }
      
      // Nettoyer les valeurs (enlever les espaces)
      const prenom = user.prenom ? user.prenom.trim() : '';
      const nom = user.nom ? user.nom.trim() : '';
      
      console.log('🔍 Prénom nettoyé:', prenom);
      console.log('🔍 Nom nettoyé:', nom);
      
      if (prenom && nom) {
        const fullName = `${prenom} ${nom}`;
        console.log('✅ Nom complet affiché:', fullName);
        return fullName;
      } else if (prenom) {
        console.log('✅ Prénom affiché:', prenom);
        return prenom;
      } else if (nom) {
        console.log('✅ Nom affiché:', nom);
        return nom;
      } else {
        console.log('⚠️ Aucun nom trouvé, utilisation du fallback');
        return 'Utilisateur';
      }
    } catch (error) {
      console.error('❌ Erreur lors de la récupération du nom utilisateur:', error);
      return 'Utilisateur';
    }
  };

  // Fonction pour formater la date en jj/mm/aaaa
  const formatDateToDDMMYYYY = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Fonction pour valider le format de date
  const isValidDate = (dateString) => {
    if (!dateString) return false;
    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date) && date > new Date();
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    // Sanitation pour tous les champs numériques: empêcher caractères spéciaux et négatifs
    const numericFields = new Set(['monthlyIncome','extraIncome','rent','electricity','water','internet','food','transport','leisure','health','bills','personalShopping','goalAmount']);
    if (numericFields.has(name)) {
      const sanitized = String(value).replace(/[^0-9.,]/g, '').replace(',', '.');
      const numValue = sanitized === '' ? '' : Math.max(0, Number(sanitized));

      if (name === 'bills') {
        // Mappage: factures -> electricity; eau et internet mis à 0
        setFormData({
          ...formData,
          bills: numValue,
          electricity: numValue,
          water: 0,
          internet: 0,
        });
        return;
      }

      setFormData({
        ...formData,
        [name]: numValue,
      });
      return;
    }
    
    // Validation spéciale pour le champ otherGoal
    if (name === 'otherGoal') {
      // Vérifier si la valeur contient des chiffres ou des caractères spéciaux
      const hasNumbers = /\d/.test(value);
      const hasSpecialChars = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(value);
      
      if (hasNumbers || hasSpecialChars) {
        setOtherGoalError('Veuillez saisir uniquement des lettres et des espaces');
      } else {
        setOtherGoalError('');
      }
    }
    
    // Validation pour le champ extraIncome (revenus supplémentaires)
    if (name === 'extraIncome') {
      const numValue = Number(value);
      if (value && numValue < 0) {
        setExtraIncomeError('Les revenus supplémentaires ne peuvent pas être négatifs');
      } else {
        setExtraIncomeError('');
      }
    }
    
    // Validation pour le champ monthlyIncome (revenu mensuel)
    if (name === 'monthlyIncome') {
      const numValue = Number(value);
      if (value && numValue < 0) {
        setMonthlyIncomeError('Le revenu mensuel ne peut pas être négatif');
      } else {
        setMonthlyIncomeError('');
      }
    }
    
    // Validation pour le champ goalAmount (montant de l'objectif)
    if (name === 'goalAmount') {
      const numValue = Number(value);
      if (value && numValue < 0) {
        setGoalAmountError('Le montant de l\'objectif ne peut pas être négatif');
      } else if (value && numValue === 0) {
        setGoalAmountError('Le montant de l\'objectif doit être supérieur à 0');
      } else {
        setGoalAmountError('');
      }
    }
    
    // Validation pour le champ goalDate (date de l'objectif)
    if (name === 'goalDate') {
      if (!value) {
        setGoalDateError('La date de l\'objectif est obligatoire');
      } else if (!isValidDate(value)) {
        setGoalDateError('Veuillez saisir une date valide dans le futur');
      } else {
        setGoalDateError('');
      }
    }
    
    setFormData({
      ...formData,
      [name]: value,
    });
  };

  const nextStep = () => {
    // Validate step 1 before proceeding
    if (currentStep === 1) {
      if (!formData.monthlyIncome || formData.monthlyIncome <= 0) {
        setErrorMessage('Veuillez saisir un revenu mensuel valide');
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }
      if (extraIncomeError) {
        setErrorMessage('Veuillez corriger les erreurs dans le champ revenus supplémentaires');
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }
      if (monthlyIncomeError) {
        setErrorMessage('Veuillez corriger les erreurs dans le champ revenu mensuel');
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }
    }
    
    if (currentStep < 2) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    if (!formData.monthlyIncome || formData.monthlyIncome <= 0) {
      setErrorMessage('Veuillez saisir un revenu mensuel valide');
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    
    // Check if at least some expenses are filled
    const totalExpenses = Number(formData.rent) + Number(formData.electricity) + 
                         Number(formData.water) + Number(formData.internet) + 
                         Number(formData.food) + Number(formData.transport) + 
                         Number(formData.leisure) + Number(formData.health);
    
    if (totalExpenses === 0) {
      setErrorMessage('Veuillez saisir au moins une dépense');
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    
    setIsLoading(true);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) throw new Error('Token manquant');
      
      const requestData = {
        revenus_mensuels: Number(formData.monthlyIncome) || 0,
        revenu_supplementaire: Number(formData.extraIncome) || 0,
        reserve: Number(formData.reserve) || 0,
        depense_mensuelle: Number(formData.monthlyExpense) || 0,
        objectif: formData.financialGoal === 'Autre' && formData.otherGoal ? formData.otherGoal.trim() : formData.financialGoal,
        loyer: Number(formData.rent) || 0,
        electricite: Number(formData.electricity) || 0,
        eau: Number(formData.water) || 0,
        internet: Number(formData.internet) || 0,
        nourriture: Number(formData.food) || 0,
        transport: Number(formData.transport) || 0,
        loisirs: Number(formData.leisure) || 0,
        sante: Number(formData.health) || 0,
        categories: {
          loyer: Number(formData.rent) || 0,
          nourriture: Number(formData.food) || 0,
          transport: Number(formData.transport) || 0,
          loisirs: Number(formData.leisure) || 0,
          sante: Number(formData.health) || 0
        }
      };
      
      console.log('📤 Données envoyées au backend:', requestData);
      
      const response = await axios.post('http://localhost:5000/api/questionnaire/soumettre', requestData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Note: La création d'objectifs financiers se fait maintenant directement dans le composant Goals
      console.log('✅ Questionnaire soumis avec succès - Les objectifs peuvent être créés dans le tableau de bord');

      // Mettre à jour le flag local et rediriger
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      user.questionnaire_rempli = true;
      localStorage.setItem('user', JSON.stringify(user));
      if (response?.data?.message) {
        console.log(response.data.message);
      }
      setSuccessMessage('Questionnaire soumis avec succès ! Vous allez être redirigé vers votre tableau de bord.');
      
      // Marquer que l'utilisateur vient de terminer l'inscription
      sessionStorage.setItem('isFromRegistration', 'true');
      
      // Rediriger après un délai pour permettre à l'utilisateur de voir le message
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (error) {
      const backendMsg = error?.response?.data?.message || error?.response?.data?.error || error.message;
      console.error('Erreur lors de l\'envoi des données :', error?.response?.data || error.message);
      setErrorMessage(`Erreur lors de la soumission du questionnaire\n${backendMsg || ''}`);
      setTimeout(() => setErrorMessage(''), 4000);
    } finally {
      setIsLoading(false);
    }
  };

    const renderStep1 = () => (
    <div className="space-y-8">
      {/* Revenu mensuel */}
      <div className="group">
        <label htmlFor="monthlyIncome" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
          {t('questionnaire.monthlyIncome', 'Quel est votre revenu mensuel ?')}
          <span className="text-red-500 ml-1">*</span>
        </label>
        <div className="relative">
          <input
            type="number"
            id="monthlyIncome"
            name="monthlyIncome"
            value={formData.monthlyIncome}
            onChange={(e) => {
              const value = e.target.value;
              // Supprimer automatiquement le signe moins et les lettres si présents
              const cleanValue = value.replace(/[^0-9.]/g, '');
              setFormData({ ...formData, monthlyIncome: cleanValue });
            }}
            className={`w-full max-w-sm px-4 pr-28 py-3 text-base border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 hover:border-gray-400 dark:hover:border-gray-500 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-300 ${
              monthlyIncomeError 
                ? 'border-red-500 focus:ring-red-500 focus:border-red-500' 
                : 'border-gray-300 dark:border-gray-600'
            }`}
            placeholder=""
            required
            min="0"
          />
          <div className="absolute inset-y-0 right-0 pr-16 flex items-center pointer-events-none">
            <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
          </div>
        </div>
        {monthlyIncomeError && (
          <p className="mt-2 text-sm text-red-600 dark:text-red-400">
            {monthlyIncomeError}
          </p>
        )}
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('questionnaire.monthlyIncomeHint', 'Votre revenu net mensuel après impôts')}</p>
      </div>

       {/* Revenus supplémentaires */}
       <div className="group">
         <label htmlFor="extraIncome" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
           {t('questionnaire.extraIncomeLabel', 'Budget supplémentaires (optionnel)')}
         </label>
         <div className="relative">
           <input
             type="number"
             id="extraIncome"
             name="extraIncome"
             value={formData.extraIncome}
             onChange={(e) => {
               const value = e.target.value;
               // Supprimer automatiquement le signe moins et les lettres si présents
               const cleanValue = value.replace(/[^0-9.]/g, '');
               setFormData({ ...formData, extraIncome: cleanValue });
             }}
             className={`w-full max-w-sm px-4 pr-28 py-3 text-base border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 hover:border-gray-400 dark:hover:border-gray-500 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-300 ${
               extraIncomeError 
                 ? 'border-red-500 focus:ring-red-500 focus:border-red-500' 
                 : 'border-gray-300 dark:border-gray-600'
             }`}
             placeholder=""
             min="0"
           />
           <div className="absolute inset-y-0 right-0 pr-16 flex items-center pointer-events-none">
             <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
           </div>
         </div>
         {extraIncomeError && (
           <p className="mt-2 text-sm text-red-600 dark:text-red-400">
             {extraIncomeError}
           </p>
         )}
         <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('questionnaire.extraIncomeHint', 'Freelance, investissements, etc.')}</p>
       </div>

       {/* Réserves */}
       <div className="group">
         <label htmlFor="reserve" className="block text-lg font-semibold text-gray-900 dark:text-white mb-3">
           {t('questionnaire.reserveLabel', 'Est-ce que vous avez une réserve ?')}
         </label>
         <div className="relative">
           <input
             type="number"
             id="reserve"
             name="reserve"
             value={formData.reserve}
             onChange={(e) => {
               const value = e.target.value;
               // Supprimer automatiquement le signe moins et les lettres si présents
               const cleanValue = value.replace(/[^0-9.]/g, '');
               setFormData({ ...formData, reserve: cleanValue });
             }}
             className={`w-full max-w-sm px-4 pr-28 py-3 text-base border rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 hover:border-gray-400 dark:hover:border-gray-500 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-300 ${
               reserveError 
                 ? 'border-red-500 focus:ring-red-500 focus:border-red-500' 
                 : 'border-gray-300 dark:border-gray-600'
             }`}
             placeholder=""
             min="0"
           />
           <div className="absolute inset-y-0 right-0 pr-16 flex items-center pointer-events-none">
             <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
           </div>
         </div>
         {reserveError && (
           <p className="mt-2 text-sm text-red-600 dark:text-red-400">
             {reserveError}
           </p>
         )}
         <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">{t('questionnaire.reserveHint', 'Votre épargne de sécurité actuelle')}</p>
       </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-8">
      {/* Dépenses fixes */}
      <div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">{t('questionnaire.fixedExpenses', 'Vos dépenses fixes mensuelles')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="group">
            <label htmlFor="rent" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🏠</span>
              {t('questionnaire.rentLabel', 'Loyer / Crédit logement')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="rent"
                name="rent"
                value={formData.rent}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-300"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="electricity" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">⚡</span>
              {t('questionnaire.electricityLabel', 'Électricité')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="electricity"
                name="electricity"
                value={formData.electricity}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="water" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">💧</span>
              {t('questionnaire.waterLabel', 'Eau')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="water"
                name="water"
                value={formData.water}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="internet" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🌐</span>
              {t('questionnaire.internetLabel', 'Internet')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="internet"
                name="internet"
                value={formData.internet}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="food" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🍽</span>
              {t('questionnaire.foodLabel', 'Nourriture / Courses')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="food"
                name="food"
                value={formData.food}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="transport" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🚗</span>
              {t('questionnaire.transportLabel', 'Transport')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="transport"
                name="transport"
                value={formData.transport}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="leisure" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🎬</span>
              {t('questionnaire.leisureLabel', 'Loisirs')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="leisure"
                name="leisure"
                value={formData.leisure}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>

          <div className="group">
            <label htmlFor="health" className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-2 flex items-center">
              <span className="text-lg mr-2">🏥</span>
              {t('questionnaire.healthLabel', 'Santé')}
            </label>
            <div className="relative">
              <input
                type="number"
                id="health"
                name="health"
                value={formData.health}
                onChange={handleChange}
                className="w-full max-w-sm px-4 py-3 border-2 border-gray-200 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 shadow-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                placeholder="0"
                min="0"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 relative overflow-hidden">
      {/* Background animated elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-green-400 to-blue-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-blue-400 to-indigo-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-gradient-to-br from-emerald-400 to-green-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
      </div>

              {/* Navigation */}
        <nav className="relative z-10 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200/50 dark:border-gray-700/50 shadow-sm">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center h-16 nav-header">
              <div className="flex items-center logo-container">
                <Link to="/" className="flex items-center space-x-3 group no-underline">
                  <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  </div>
                  <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent group-hover:from-green-700 group-hover:to-blue-700 transition-all duration-300">
                    TASYIR
                  </span>
                </Link>
              </div>
              <div className="flex items-center space-x-4 nav-actions">
                <DarkModeToggle />
                <LanguageSwitcher />
                <span className="text-sm text-gray-600 dark:text-gray-300 font-medium">{t('questionnaire.nav', 'Questionnaire financier')}</span>
              </div>
            </div>
          </div>
        </nav>

        <div className="relative z-10 flex flex-col items-center justify-center min-h-screen py-8 md:py-12 px-4 ios-safe-area">
        {/* Header avec profil utilisateur */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-green-500 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {t('questionnaire.welcome', 'BIENVENUE')} {getUserName()} !
          </h1>
          <p className="text-gray-600 dark:text-gray-300">{t('questionnaire.setupProfile', 'Configurons votre profil financier pour commencer')}</p>
        </div>

        {/* Progress indicator - Centré */}
        <div className="w-full max-w-md mb-6 md:mb-8">
          <div className="flex items-center justify-center mb-4">
            <div className="flex items-center space-x-4">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
                currentStep >= 1 ? 'bg-green-500 text-white shadow-lg' : 'bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
              }`}>
                1
              </div>
              <div className="flex-1 h-1 bg-gray-200 dark:bg-gray-600 rounded w-16">
                <div className={`h-1 bg-green-500 rounded transition-all duration-500 ${
                  currentStep >= 2 ? 'w-full' : 'w-0'
                }`}></div>
              </div>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold transition-all duration-300 ${
                currentStep >= 2 ? 'bg-green-500 text-white shadow-lg' : 'bg-gray-200 dark:bg-gray-600 text-gray-500 dark:text-gray-400'
              }`}>
                2
              </div>
            </div>
          </div>
          <div className="text-center text-sm text-gray-600 dark:text-gray-300">
            {currentStep === 1 ? t('questionnaire.step1', 'Revenus') : t('questionnaire.step2', 'Dépenses détaillées')}
          </div>
        </div>

        {/* Formulaire */}
        <div className="w-full max-w-lg px-4 md:px-0">
          <div className="bg-white/90 dark:bg-gray-800/90 backdrop-blur-sm rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 p-8">
            {currentStep === 1 ? renderStep1() : renderStep2()}

            {/* Boutons d'action */}
            <div className="flex flex-col sm:flex-row gap-4 mt-10">
              {currentStep === 1 ? (
                <Link
                  to="/"
                  className="flex-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium py-3 px-6 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200 shadow-sm hover:shadow-md text-center"
                >
                  {t('common.back', 'Retour')}
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={prevStep}
                  className="flex-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-medium py-3 px-6 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  {t('common.back', 'Retour')}
                </button>
              )}
              
              {currentStep === 1 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  className="flex-1 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-6 rounded-lg hover:from-emerald-600 hover:to-emerald-700 transition-all duration-200 shadow-md hover:shadow-lg flex items-center justify-center"
                >
                  {t('common.continue', 'Continuer')}
                  <svg className="w-5 h-5 ml-2 arrow-right" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ) : (
                <form onSubmit={handleSubmit} className="flex-1">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-medium py-3 px-6 rounded-lg hover:from-emerald-600 hover:to-emerald-700 transition-all duration-200 shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? (
                      <div className="flex items-center justify-center">
                        <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        {t('questionnaire.processing', 'Traitement en cours...')}
                      </div>
                    ) : (
                      t('questionnaire.finish', 'Terminer')
                    )}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Informations supplémentaires */}
        <div className="mt-8 text-center">
          <p className="text-sm text-gray-500 dark:text-gray-400">{t('questionnaire.dataNotice', 'Vos données sont protégées et utilisées uniquement pour personnaliser votre expérience TASYIR.')}</p>
        </div>
      </div>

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

      {/* Popup d'erreur */}
      {errorMessage && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-red-200 dark:border-red-700 p-4 max-w-sm">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <div className="w-8 h-8 bg-red-100 dark:bg-red-900 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {errorMessage}
                </p>
              </div>
              <div className="flex-shrink-0">
                <button
                  onClick={() => setErrorMessage('')}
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

      <style jsx>{`
        @keyframes blob {
          0% {
            transform: translate(0px, 0px) scale(1);
          }
          33% {
            transform: translate(30px, -50px) scale(1.1);
          }
          66% {
            transform: translate(-20px, 20px) scale(0.9);
          }
          100% {
            transform: translate(0px, 0px) scale(1);
          }
        }
        .animate-blob {
          animation: blob 7s infinite;
        }
        .animation-delay-2000 {
          animation-delay: 2s;
        }
        .animation-delay-4000 {
          animation-delay: 4s;
        }
      `}</style>
    </div>
  );
};

export default Questionnaire;