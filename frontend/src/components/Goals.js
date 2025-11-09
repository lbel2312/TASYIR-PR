import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { useI18n } from '../i18n';
// Removed LanguageSwitcher and DarkModeToggle on Goals page
import FrenchDatePicker from './FrenchDatePicker';

const Goals = () => {
  console.log('🚀🚀🚀 GOALS COMPONENT LOADED - VERSION AVEC CHAMP AJOUT 🚀🚀🚀');
  
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [goals, setGoals] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [editingGoal, setEditingGoal] = useState(null);
  const [progressAmount, setProgressAmount] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [errorModal, setErrorModal] = useState({ open: false, title: '', message: '' });
  const [isLoading, setIsLoading] = useState(true);
  const [availableBudget, setAvailableBudget] = useState(0);
  const [reserveAmount, setReserveAmount] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [realBalance, setRealBalance] = useState(0);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    targetAmount: '',
    currentAmount: '',
    dueDate: '',
    addAmount: ''
  });
  const [useReserve, setUseReserve] = useState(false);
  const [reserveAmountToUse, setReserveAmountToUse] = useState('');
  const [additionalBudget, setAdditionalBudget] = useState('');
  const [showExtraBudgetModal, setShowExtraBudgetModal] = useState(false);
  const [tempExtraBudget, setTempExtraBudget] = useState('');
  const [extraBudgetError, setExtraBudgetError] = useState('');
  const [lastGoalPayload, setLastGoalPayload] = useState(null);
  const [errorDetails, setErrorDetails] = useState(null);
  const [userIncome, setUserIncome] = useState(0);
  const [smartAdvice, setSmartAdvice] = useState({
    monthlySavings: 0,
    weeklySavings: 0,
    incomePercentage: 0,
    message: '',
    type: 'info' // 'success', 'warning', 'info'
  });

  // Réinitialiser complètement le formulaire de création d'objectif
  const resetCreationForm = () => {
    setFormData({ title: '', description: '', targetAmount: '', currentAmount: '', dueDate: '', addAmount: '' });
    setUseReserve(false);
    setReserveAmountToUse('');
    setAdditionalBudget('');
    setTempExtraBudget('');
    setExtraBudgetError('');
    setSmartAdvice({ monthlySavings: 0, weeklySavings: 0, incomePercentage: 0, message: '', type: 'info' });
    setErrorMessage('');
    setErrorModal({ open: false, title: '', message: '' });
    setErrorDetails(null);
    setLastGoalPayload(null);
  };

  useEffect(() => {
    fetchGoals();
    fetchAvailableBudget();
    
    // Fonction pour déclencher le débit mensuel automatique
    const processMonthlyDeductions = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;

        const response = await axios.post('http://localhost:5000/api/goals/process-monthly-deductions', {}, {
          headers: { Authorization: `Bearer ${token}` }
        });

        console.log('💰 Débit mensuel automatique:', response.data);
        
        // Si des objectifs ont été mis à jour, recharger la liste
        if (response.data.processed > 0) {
          fetchGoals();
          // Afficher un message de succès discret
          const formatCurrency = (amount) => {
            return new Intl.NumberFormat('fr-FR', {
              style: 'currency',
              currency: 'MAD',
              minimumFractionDigits: 2,
              maximumFractionDigits: 2
            }).format(amount);
          };
          const updatedGoalsList = response.data.updated.map(g => `${g.title}: +${formatCurrency(g.amountAdded)}`).join(', ');
          setSuccessMessage(`💾 Épargne mensuelle appliquée à ${response.data.processed} objectif(s): ${updatedGoalsList}`);
          setTimeout(() => setSuccessMessage(''), 5000);
        }
      } catch (error) {
        console.error('❌ Erreur lors du débit mensuel automatique:', error);
        // Ne pas afficher d'erreur à l'utilisateur car ce n'est pas critique
      }
    };
    
    // Appeler le débit mensuel automatique après un court délai pour éviter les conflits
    const timer = setTimeout(() => {
      processMonthlyDeductions();
    }, 500);
    
    return () => clearTimeout(timer);
  }, []);

  // Recalculer le solde quand les objectifs changent
  useEffect(() => {
    if (goals.length > 0) {
      // Forcer le recalcul immédiat
      const recalculateBalance = () => {
        const activeGoals = goals.filter(g => g.status === 'active');
        const totalCurrentAmountSaved = activeGoals.reduce((sum, goal) => {
          return sum + Number(goal.current_amount || 0);
        }, 0);
        
        const newRealBalance = Math.max(0, (Number(totalIncome || 0) - Number(totalExpenses || 0)) - Number(totalCurrentAmountSaved || 0));
        
        console.log('🔄 Recalcul forcé du solde:', {
          totalIncome,
          totalExpenses,
          totalCurrentAmountSaved,
          newRealBalance,
          goals: activeGoals.map(g => ({
            id: g.id,
            title: g.title,
            current_amount: g.current_amount
          }))
        });
      };
      
      recalculateBalance();
      fetchAvailableBudget();
    }
  }, [goals, totalIncome, totalExpenses]);

  const fetchGoals = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/goals', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const goalsData = response.data || [];
      console.log('🎯 Objectifs récupérés de l\'API:', goalsData);
      console.log('🎯 Nombre d\'objectifs actifs:', goalsData.filter(g => g.status === 'active').length);
      setGoals(goalsData);
    } catch (error) {
      console.error('Erreur lors du chargement des objectifs:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Réserve disponible = réserve totale du questionnaire - réserves déjà affectées aux objectifs actifs
  // Réserve déjà engagée dans les objectifs actifs (préférer la valeur API si disponible)
  const reservedUsedInActiveGoals = goals.reduce((sum, g) => {
    return sum + (g.status === 'active' ? Number(g.reserved_amount_used || 0) : 0);
  }, 0);

  // Helper pour envoyer avec budget supplémentaire
  const submitWithAdditionalBudget = async (value, basePayload) => {
    try {
      const token = localStorage.getItem('token');
      const payload = { ...basePayload, additional_budget: Number(value) };
      const retryResp = await axios.post('http://localhost:5000/api/goals', payload, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      setShowExtraBudgetModal(false);
      setShowModal(false);
      setTempExtraBudget('');
      const monthlyRetry = retryResp?.data?.validation?.montantMensuel;
      const baseMsg2 = t('goals.success.created', 'Objectif créé avec succès !');
      const withMonthly2 = monthlyRetry ? `${baseMsg2} ${t('goals.success.monthly', 'Épargne mensuelle estimée')}: ${formatCurrency(monthlyRetry)}` : baseMsg2;
      setSuccessMessage(withMonthly2);
      setTimeout(() => setSuccessMessage(''), 3000);
      setFormData({ title: '', description: '', targetAmount: '', currentAmount: '', dueDate: '', addAmount: '' });
      setUseReserve(false);
      setReserveAmountToUse('');
      setAdditionalBudget('');
      fetchGoals();
    } catch (retryErr) {
      console.error('❌ Échec après budget supplémentaire (modal):', retryErr);
      const serverMsg = retryErr?.response?.data?.message || retryErr?.response?.data?.error || t('goals.error.creationFailed', 'Erreur lors de la création de l\'objectif');
      setErrorMessage(serverMsg);
      setTimeout(() => setErrorMessage(''), 4000);
    }
  };
  // Si l'API fournit reserve_after_goals, reserveAmount est déjà net. Dans ce cas, ne retranchez pas encore une fois.
  // Heuristique: si reserveAmount < somme brute estimée (reserve brute probable), on considère qu'il est déjà net.
  const availableReserveForNewGoal = Math.max(0, Number(reserveAmount || 0));

  // Calculs: épargne mensuelle nécessaire et total des objectifs restants (objectifs actifs)
  const activeGoals = goals.filter(g => g.status === 'active');
  
  // Utiliser la même logique que totalEngagements pour l'affichage
  const monthlySavingsNeeded = activeGoals.reduce((sum, goal) => {
    // Priorité 1: Utiliser l'épargne mensuelle définie par l'utilisateur si elle existe
    const userDefinedMonthlySavings = Number(goal.monthly_savings || 0);
    if (userDefinedMonthlySavings > 0) {
      console.log('💰 GOALS UI: Épargne mensuelle définie trouvée pour affichage:', userDefinedMonthlySavings);
      return sum + userDefinedMonthlySavings;
    }
    
    // Priorité 2: Calculer automatiquement si aucune épargne mensuelle définie
    const target = Number(goal.target_amount) || 0;
    const current = Number(goal.current_amount) || 0;
    const reserveUsed = Number(goal.reserved_amount_used) || 0;
    // Soustrayez la réserve utilisée du montant restant à épargner
    const remaining = Math.max(0, target - current - reserveUsed);
    if (!goal.due_date) return sum;
    const today = new Date();
    const due = new Date(goal.due_date);
    const months = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
    const calculatedMonthly = remaining / months;
    console.log('💰 GOALS UI: Calcul automatique pour affichage (après réserve):', {
      target, current, reserveUsed, remaining, months, calculatedMonthly
    });
    return sum + calculatedMonthly;
  }, 0);
  const totalGoalsRemaining = activeGoals.reduce((sum, g) => {
    const target = Number(g.target_amount) || 0;
    const current = Number(g.current_amount) || 0;
    return sum + Math.max(0, target - current);
  }, 0);
  
  // RÉDUCTION AUTOMATIQUE: Le montant mensuel affecté à l'objectif est automatiquement déduit du Solde réel
  // Calculer les engagements mensuels des objectifs actifs (utiliser monthly_savings si disponible)
  const activeGoalsBreakdown = activeGoals.map(goal => {
    // Priorité 1: Utiliser l'épargne mensuelle définie par l'utilisateur si elle existe
    const userDefinedMonthlySavings = Number(goal.monthly_savings || 0);
    if (userDefinedMonthlySavings > 0) {
      console.log('💰 GOALS: Épargne mensuelle définie trouvée:', userDefinedMonthlySavings);
      return { monthly: userDefinedMonthlySavings };
    }
    
    // Priorité 2: Calculer automatiquement si aucune épargne mensuelle définie
    const target = Number(goal.target_amount) || 0;
    const current = Number(goal.current_amount) || 0;
    const reserveUsed = Number(goal.reserved_amount_used) || 0;
    // Soustrayez la réserve utilisée du montant restant à épargner
    const remaining = Math.max(0, target - current - reserveUsed);
    if (!goal.due_date) return { monthly: 0 };
    const today = new Date();
    const due = new Date(goal.due_date);
    const months = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
    const calculatedMonthly = remaining / months;
    console.log('💰 GOALS: Calcul automatique de l\'épargne mensuelle (après réserve):', {
      target, current, reserveUsed, remaining, months, calculatedMonthly
    });
    return { monthly: calculatedMonthly };
  });
  
  const totalEngagements = activeGoalsBreakdown.reduce((sum, g) => sum + g.monthly, 0);
  
  console.log('💰 GOALS: totalEngagements calculé:', totalEngagements);
  console.log('💰 GOALS: activeGoalsBreakdown:', activeGoalsBreakdown);
  
  // Calculer le montant total déjà épargné dans les objectifs actifs
  const totalCurrentAmountSaved = activeGoals.reduce((sum, goal) => {
    // Inclure à la fois le montant actuel et la réserve utilisée
    return sum + Number(goal.current_amount || 0) + Number(goal.reserved_amount_used || 0);
  }, 0);
  
  // CORRECTION: Solde réel après objectifs = (Revenus - Dépenses) - (Montants déjà épargnés + Réserves utilisées)
  // Valeur initiale = Revenus - Dépenses (comme dans l'image : 7,800.00 MAD)
  const realBalanceAfterGoals = Math.max(0, (Number(totalIncome || 0) - Number(totalExpenses || 0)) - Number(totalCurrentAmountSaved || 0));
  const realBalanceAfterGoalsUI = realBalanceAfterGoals; // Utiliser la même formule cohérente
  
  console.log('🔍 Calcul solde réel après objectifs (CORRIGÉ):', {
    totalIncome: totalIncome,
    totalExpenses: totalExpenses,
    baseCalculation: totalIncome - totalExpenses,
    totalCurrentAmountSaved: totalCurrentAmountSaved,
    totalEngagements: totalEngagements,
    realBalanceAfterGoals: realBalanceAfterGoals,
    realBalanceAfterGoalsUI: realBalanceAfterGoalsUI,
    activeGoalsCount: activeGoals.length,
    formula: '(totalIncome - totalExpenses) - totalCurrentAmountSaved',
    goals: activeGoals.map(g => ({
      id: g.id,
      title: g.title,
      current_amount: g.current_amount,
      target_amount: g.target_amount
    })),
    timestamp: new Date().toISOString()
  });

  // --- Règles de désactivation du bouton "Créer" ---
  const selectedReserve = useReserve ? Math.min(availableReserveForNewGoal, Number(reserveAmountToUse || 0)) : 0;
  const effectiveAvailableForGoal = realBalanceAfterGoalsUI + selectedReserve; // base dispo pour cet objectif
  const formTarget = Number(formData.targetAmount || 0);
  const formCurrent = Number(formData.currentAmount || 0);
  const formRemaining = Math.max(0, formTarget - formCurrent);
  const remainingAfterReserve = Math.max(0, formRemaining - selectedReserve);
  let formMonthsRemaining = 0;
  if (formData.dueDate) {
    const todayTmp = new Date();
    const dueTmp = new Date(formData.dueDate);
    formMonthsRemaining = Math.max(1, (dueTmp.getFullYear() - todayTmp.getFullYear()) * 12 + (dueTmp.getMonth() - todayTmp.getMonth()));
  }
  const formMonthlyRequired = formMonthsRemaining > 0 ? remainingAfterReserve / formMonthsRemaining : 0;
  const monthlyCapacity = Math.max(0, (Number(totalIncome || 0) - Number(totalExpenses || 0)) - Number(totalEngagements || 0));
  // Fallback de capacité basé sur un pourcentage des revenus quand monthlyCapacity est trop faible ou nul
  const incomeFallbackCapacity = 0.3 * Number(totalIncome || 0); // 30% des revenus comme seuil par défaut
  const effectiveMonthlyCapacity = monthlyCapacity > 0 ? monthlyCapacity : incomeFallbackCapacity;
  // Assouplissement: si l'objectif est atteignable dans le temps (mensualité <= capacité effective), on ne bloque PAS sur le montant total
  const isMonthlyTooHigh = formMonthsRemaining > 0 && formMonthlyRequired > effectiveMonthlyCapacity;
  const isAmountExceeds = remainingAfterReserve > effectiveAvailableForGoal && !(formMonthsRemaining > 0 && !isMonthlyTooHigh);
  const disableCreate = remainingAfterReserve === 0 ? false : (isAmountExceeds || isMonthlyTooHigh);

  // --- Suggestions dynamiques (date/montant) ---
  const safeMonths = formMonthsRemaining > 0 ? formMonthsRemaining : 1;
  // Si monthlyCapacity est nul/faible, proposer une échéance basée sur un pourcentage des revenus (fallback)
  const capacityForSuggest = monthlyCapacity > 0 ? monthlyCapacity : Math.max(1, incomeFallbackCapacity);
  const suggestedNeededMonths = Math.ceil(remainingAfterReserve / Math.max(1, capacityForSuggest));
  const suggestedDeltaMonths = suggestedNeededMonths > safeMonths ? (suggestedNeededMonths - safeMonths) : 0;
  const baseDateForSuggest = formData.dueDate ? new Date(formData.dueDate) : new Date();
  const suggestedDue = new Date(baseDateForSuggest.getFullYear(), baseDateForSuggest.getMonth() + suggestedDeltaMonths, baseDateForSuggest.getDate());
  const suggestedDueIso = (() => {
    const y = suggestedDue.getFullYear();
    const m = String(suggestedDue.getMonth() + 1).padStart(2, '0');
    const d = String(suggestedDue.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  })();
  const maxAffordableWithCurrentDate = monthlyCapacity * safeMonths;
  const suggestedTargetAmount = Math.max(formCurrent, formCurrent + maxAffordableWithCurrentDate);
  const reductionAmount = Math.max(0, formTarget - suggestedTargetAmount);
  const reductionPercent = formTarget > 0 ? (reductionAmount / formTarget) * 100 : 0;

  const fetchAvailableBudget = async () => {
    try {
      const token = localStorage.getItem('token');
      
      // Récupérer les données du questionnaire
      const overviewResponse = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (overviewResponse.data) {
        console.log('📊 Données du questionnaire:', overviewResponse.data);
        
        // Même logique que le dashboard : totalIncome = baseIncome + supplementaryIncome
        const baseIncome = Number(overviewResponse.data.revenus_mensuels) || 0;
        const supplementaryIncome = Number(overviewResponse.data.revenu_supplementaire) || 0;
        const totalIncome = baseIncome + supplementaryIncome;
        const totalExpenses = Number(overviewResponse.data.total_depenses) || 0;
        const reserveRaw = Number(overviewResponse.data.reserve) || 0;
        const reserveUsedInGoals = Number(overviewResponse.data.reserve_used_in_goals || 0);
        const reserveAfterGoals = Number(overviewResponse.data.reserve_after_goals ?? Math.max(0, reserveRaw - reserveUsedInGoals));
        
        // SYNCHRONISATION: Utiliser le solde réel des transactions (comme la validation backend)
        const realBalanceFromTransactions = Number(overviewResponse.data.real_balance_from_transactions) || 0;
        const balance = realBalanceFromTransactions + reserveAfterGoals; // Budget disponible = Solde réel (transactions) + Réserve NETTE
        
        console.log('💰 Calcul synchronisé avec backend:', {
          baseIncome,
          supplementaryIncome,
          totalIncome,
          totalExpenses,
          reserveRaw,
          reserveAfterGoals,
          realBalanceFromTransactions,
          balance
        });
        
        console.log('🔍 Données complètes reçues de l\'API:', overviewResponse.data);
        
        setAvailableBudget(balance); // Budget disponible = Solde réel (transactions) + Réserve nette
        setUserIncome(totalIncome);
        setReserveAmount(reserveAfterGoals); // stocker la réserve NETTE
        setTotalIncome(totalIncome);
        setTotalExpenses(totalExpenses);
        setRealBalance(realBalanceFromTransactions); // Solde réel = transactions (synchronisé avec backend)
      }
    } catch (error) {
      console.error('Erreur lors du chargement du budget:', error);
    }
  };

  // Fonction pour calculer l'accompagnement intelligent
  const calculateSmartAdvice = (targetAmount, currentAmount, dueDate) => {
    // Afficher un message même si les valeurs ne sont pas complètes
    if (!targetAmount) {
      setSmartAdvice({
        monthlySavings: 0,
        weeklySavings: 0,
        incomePercentage: 0,
        message: '',
        type: 'info'
      });
      return;
    }

    const target = Number(targetAmount);
    const current = Number(currentAmount) || 0;
    
    // Calculer la réserve utilisée en fonction de l'option sélectionnée
    let reserveUsed = 0;
    if (useReserve) {
      if (reserveAmountToUse && Number(reserveAmountToUse) > 0) {
        // Utiliser le montant spécifié par l'utilisateur, mais pas plus que le montant restant à épargner
        reserveUsed = Math.min(Number(reserveAmountToUse), target - current);
      } else {
        // Si aucun montant spécifique n'est défini, utiliser le montant disponible dans la réserve
        reserveUsed = Math.min(availableReserveForNewGoal, target - current);
      }
      // S'assurer que la réserve utilisée n'est pas négative
      reserveUsed = Math.max(0, reserveUsed);
    }
    
    // Calculer le montant restant à épargner après déduction de la réserve utilisée
    const remaining = Math.max(0, target - current - reserveUsed);
    
    console.log('🔍 Calcul de l\'épargne mensuelle:', {
      target,
      current,
      reserveUsed,
      remaining,
      useReserve,
      reserveAmountToUse,
      availableReserveForNewGoal
    });

    if (remaining <= 0) {
      setSmartAdvice({
        monthlySavings: 0,
        weeklySavings: 0,
        incomePercentage: 0,
        message: t('goals.smartAdvice.completed', '🎉 Félicitations ! Votre objectif est déjà atteint !'),
        type: 'success'
      });
      return;
    }

    // Si pas de Date cible, utiliser une estimation par défaut (12 mois)
    const today = new Date();
    let due = new Date();
    if (dueDate) {
      due = new Date(dueDate);
    } else {
      due.setFullYear(due.getFullYear() + 1); // 12 mois par défaut
    }
    
    const monthsRemaining = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
    const weeksRemaining = Math.max(1, Math.ceil((due - today) / (1000 * 60 * 60 * 24 * 7)));

    const monthlySavings = remaining / monthsRemaining;
    const weeklySavings = remaining / weeksRemaining;

    // Calculer la charge totale d'épargne de tous les objectifs existants
    let totalMonthlySavingsFromOtherGoals = 0;
    let totalWeeklySavingsFromOtherGoals = 0;
    let otherGoalsCount = 0;

    goals.forEach(goal => {
      if (goal.id) { // Exclure l'objectif en cours de création
        const goalTarget = Number(goal.target_amount);
        const goalCurrent = Number(goal.current_amount) || 0;
        const goalRemaining = goalTarget - goalCurrent;
        
        if (goalRemaining > 0 && goal.due_date) {
          const goalDue = new Date(goal.due_date);
          const goalMonthsRemaining = Math.max(1, (goalDue.getFullYear() - today.getFullYear()) * 12 + (goalDue.getMonth() - today.getMonth()));
          const goalWeeksRemaining = Math.max(1, Math.ceil((goalDue - today) / (1000 * 60 * 60 * 24 * 7)));
          
          totalMonthlySavingsFromOtherGoals += goalRemaining / goalMonthsRemaining;
          totalWeeklySavingsFromOtherGoals += goalRemaining / goalWeeksRemaining;
          otherGoalsCount++;
        }
      }
    });

    // Calculer la charge totale (nouvel objectif + objectifs existants)
    const totalMonthlySavings = monthlySavings + totalMonthlySavingsFromOtherGoals;
    const totalWeeklySavings = weeklySavings + totalWeeklySavingsFromOtherGoals;
    const incomePercentage = userIncome > 0 ? (totalMonthlySavings / userIncome) * 100 : 0;

    let message = '';
    let type = 'info';

    // Adapter les messages selon le nombre d'objectifs existants
    if (otherGoalsCount > 0) {
      if (incomePercentage <= 10) {
        message = t('goals.smartAdvice.success', '💪 Excellent ! Vous êtes sur la bonne voie. Épargnez {amount} par mois ({percentage}% de vos revenus).')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        message += `\n\n📊 ${t('goals.smartAdvice.totalSavings', 'Total avec vos {count} autres objectifs : {total} par mois ({totalPercentage}% de vos revenus).')}`
          .replace('{count}', otherGoalsCount)
          .replace('{total}', formatCurrency(totalMonthlySavings))
          .replace('{totalPercentage}', incomePercentage.toFixed(1));
        type = 'success';
      } else if (incomePercentage <= 20) {
        message = t('goals.smartAdvice.info', '📈 Objectif ambitieux mais réalisable ! Épargnez {amount} par mois ({percentage}% de vos revenus).')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        message += `\n\n📊 ${t('goals.smartAdvice.totalSavings', 'Total avec vos {count} autres objectifs : {total} par mois ({totalPercentage}% de vos revenus).')}`
          .replace('{count}', otherGoalsCount)
          .replace('{total}', formatCurrency(totalMonthlySavings))
          .replace('{totalPercentage}', incomePercentage.toFixed(1));
        type = 'info';
      } else if (incomePercentage <= 30) {
        message = t('goals.smartAdvice.warning', '⚠️ Objectif très ambitieux ! Il faudra épargner {amount} par mois ({percentage}% de vos revenus). Considérez ajuster la date ou le montant.')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        message += `\n\n📊 ${t('goals.smartAdvice.totalSavings', 'Total avec vos {count} autres objectifs : {total} par mois ({totalPercentage}% de vos revenus).')}`
          .replace('{count}', otherGoalsCount)
          .replace('{total}', formatCurrency(totalMonthlySavings))
          .replace('{totalPercentage}', incomePercentage.toFixed(1));
        type = 'warning';
      } else {
        message = t('goals.smartAdvice.danger', '🚨 Objectif extrêmement ambitieux ! Épargner {amount} par mois ({percentage}% de vos revenus) sera très difficile. Nous vous conseillons de revoir votre objectif.')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        message += `\n\n📊 ${t('goals.smartAdvice.totalSavings', 'Total avec vos {count} autres objectifs : {total} par mois ({totalPercentage}% de vos revenus).')}`
          .replace('{count}', otherGoalsCount)
          .replace('{total}', formatCurrency(totalMonthlySavings))
          .replace('{totalPercentage}', incomePercentage.toFixed(1));
        type = 'warning';
      }
    } else {
      // Pas d'autres objectifs, utiliser les messages originaux
      if (incomePercentage <= 10) {
        message = t('goals.smartAdvice.success', '💪 Excellent ! Vous êtes sur la bonne voie. Épargnez {amount} par mois ({percentage}% de vos revenus).')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        type = 'success';
      } else if (incomePercentage <= 20) {
        message = t('goals.smartAdvice.info', '📈 Objectif ambitieux mais réalisable ! Épargnez {amount} par mois ({percentage}% de vos revenus).')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        type = 'info';
      } else if (incomePercentage <= 30) {
        message = t('goals.smartAdvice.warning', '⚠️ Objectif très ambitieux ! Il faudra épargner {amount} par mois ({percentage}% de vos revenus). Considérez ajuster la date ou le montant.')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        type = 'warning';
      } else {
        message = t('goals.smartAdvice.danger', '🚨 Objectif extrêmement ambitieux ! Épargner {amount} par mois ({percentage}% de vos revenus) sera très difficile. Nous vous conseillons de revoir votre objectif.')
          .replace('{amount}', formatCurrency(monthlySavings))
          .replace('{percentage}', incomePercentage.toFixed(1));
        type = 'warning';
      }
    }

    setSmartAdvice({
      monthlySavings,
      weeklySavings,
      incomePercentage,
      message,
      type,
      totalMonthlySavings,
      totalWeeklySavings,
      otherGoalsCount
    });
  };

    const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation des données
    if (!formData.title.trim()) {
      setErrorMessage(t('goals.validation.titleRequired', 'Le titre est requis'));
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    
    if (!formData.targetAmount || Number(formData.targetAmount) <= 0) {
      setErrorMessage(t('goals.validation.targetAmountRequired', 'Le montant cible doit être supérieur à 0'));
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }

    if (!formData.dueDate) {
      setErrorMessage(t('goals.validation.dueDateRequired', 'La date cible est requise'));
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }

    // Validation que la Date cible est aujourd'hui ou dans le futur
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Réinitialiser l'heure à minuit pour comparer seulement les dates
    const dueDate = new Date(formData.dueDate);
    dueDate.setHours(0, 0, 0, 0);
    
    if (dueDate < today) {
      setErrorMessage(t('goals.validation.dueDateFuture', 'La date cible doit être aujourd\'hui ou dans le futur'));
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }

    // Validation côté client pour l'utilisation de la réserve
    if (useReserve) {
      const requested = Number(reserveAmountToUse || 0);
      if (!requested || requested <= 0) {
        setErrorMessage(t('goals.validation.reserveRequired', 'Veuillez saisir un montant de réserve à utiliser (> 0)'));
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }
      if (requested > availableReserveForNewGoal) {
        setErrorMessage(
          t('goals.validation.reserveTooHigh', 'Le montant de réserve demandé dépasse la réserve disponible ({available} DH).')
            .replace('{available}', availableReserveForNewGoal.toFixed(2))
        );
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }
    }

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setErrorMessage(t('goals.validation.tokenMissing', 'Token d\'authentification manquant'));
        setTimeout(() => setErrorMessage(''), 4000);
        return;
      }

      // Calculer l'épargne mensuelle proposée par l'IA en tenant compte de la réserve utilisée
      const target = Number(formData.targetAmount);
      const current = Number(formData.currentAmount) || 0;
      
      // Calculer la réserve utilisée
      let reserveUsed = 0;
      if (useReserve) {
        if (reserveAmountToUse && Number(reserveAmountToUse) > 0) {
          // Utiliser le montant spécifié par l'utilisateur, mais pas plus que le montant restant à épargner
          reserveUsed = Math.min(Number(reserveAmountToUse), target - current);
        } else {
          // Si aucun montant spécifique n'est défini, utiliser le montant disponible dans la réserve
          reserveUsed = Math.min(availableReserveForNewGoal, target - current);
        }
        // S'assurer que la réserve utilisée n'est pas négative
        reserveUsed = Math.max(0, reserveUsed);
      }
      
      // Calculer le montant restant à épargner après déduction de la réserve utilisée
      const remaining = Math.max(0, target - current - reserveUsed);
      
      let aiSuggestedMonthlySavings = 0;
      if (remaining > 0 && formData.dueDate) {
        const today = new Date();
        const due = new Date(formData.dueDate);
        const monthsRemaining = Math.max(1, (due.getFullYear() - today.getFullYear()) * 12 + (due.getMonth() - today.getMonth()));
        aiSuggestedMonthlySavings = remaining / monthsRemaining;
      }
      
      console.log('🔍 Calcul de l\'épargne mensuelle (soumission):', {
        target,
        current,
        reserveUsed,
        remaining,
        aiSuggestedMonthlySavings,
        useReserve,
        reserveAmountToUse,
        availableReserveForNewGoal
      });

      // Si l'IA propose une épargne mensuelle, l'ajouter automatiquement au montant actuel SEULEMENT pour les nouveaux objectifs
      const adjustedCurrentAmount = editingGoal ? current : current + (aiSuggestedMonthlySavings > 0 ? aiSuggestedMonthlySavings : 0);
      
      console.log('🤖 Épargne mensuelle proposée par l\'IA:', aiSuggestedMonthlySavings);
      console.log('💰 Montant actuel ajusté:', adjustedCurrentAmount);
      console.log('📊 Différence à soustraire du solde:', adjustedCurrentAmount - current);

      // Gérer l'ajout de montant pour la modification
      let finalCurrentAmount = adjustedCurrentAmount;
      if (editingGoal && formData.addAmount && Number(formData.addAmount) > 0) {
        const addAmount = Number(formData.addAmount);
        finalCurrentAmount = Number(formData.currentAmount) + addAmount;
        console.log('💰 Ajout de montant lors de la modification:', {
          currentAmount: formData.currentAmount,
          addAmount: addAmount,
          finalCurrentAmount: finalCurrentAmount
        });
      }

      let goalData = {
        title: formData.title.trim(),
        description: formData.description.trim(),
        target_amount: Number(formData.targetAmount),
        current_amount: finalCurrentAmount, // Utiliser le montant final (ajusté + ajouté si applicable)
        due_date: formData.dueDate,
        use_reserve: !!useReserve,
        reserve_amount_to_use: useReserve ? Number(reserveAmountToUse || 0) : 0,
        monthly_savings: aiSuggestedMonthlySavings // Ajouter l'épargne mensuelle définie par l'utilisateur
      };
      if (additionalBudget && Number(additionalBudget) > 0) {
        goalData = { ...goalData, additional_budget: Number(additionalBudget) };
      }

      console.log('📝 Données envoyées au serveur:', goalData);

      let response;
      if (editingGoal) {
        // Mise à jour d'un objectif existant
        response = await axios.put(`http://localhost:5000/api/goals/${editingGoal.id}`, goalData, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        console.log('✅ Objectif mis à jour:', response.data);
        setShowEditModal(false);
        setEditingGoal(null);
        // Afficher une popup de succès stylée au lieu d'une alert
        setSuccessMessage(t('goals.success.updated', 'Objectif mis à jour avec succès !'));
        setTimeout(() => setSuccessMessage(''), 3000); // Masquer après 3 secondes
      } else {
        // Création d'un nouvel objectif
        setLastGoalPayload(goalData);
        response = await axios.post('http://localhost:5000/api/goals', goalData, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        console.log('✅ Réponse du serveur:', response.data);
        setShowModal(false);
        // Afficher une popup de succès stylée au lieu d'une alert
        const monthly = response?.data?.validation?.montantMensuel;
        const baseMsg = t('goals.success.created', 'Objectif créé avec succès !');
        const withMonthly = monthly ? `${baseMsg} ${t('goals.success.monthly', 'Épargne mensuelle estimée')}: ${formatCurrency(monthly)}` : baseMsg;
        setSuccessMessage(withMonthly);
        setTimeout(() => setSuccessMessage(''), 3000); // Masquer après 3 secondes
        
        // Message de félicitations pour le nouvel objectif
        const congratulationsMessage = t('goals.congratulations.newGoal', '🎯 Félicitations ! Vous avez créé votre objectif "{title}". C\'est le premier pas vers votre réussite !');
        setTimeout(() => {
          setSuccessMessage(congratulationsMessage.replace('{title}', formData.title));
          setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
        }, 3500); // Afficher après 3.5 secondes
      }

      setFormData({ title: '', description: '', targetAmount: '', currentAmount: '', dueDate: '', addAmount: '' });
      setUseReserve(false);
      setReserveAmountToUse('');
      setAdditionalBudget('');
      fetchGoals();
    } catch (error) {
      console.error('❌ Erreur lors de la création/mise à jour de l\'objectif:', error);

      if (error.response) {
        console.error('📊 Détails de l\'erreur:', error.response.data);
        const serverMsg = (error.response.data && (error.response.data.message || error.response.data.error)) || '';
        const reason = error.response.data?.reason;
        const showBudgetPopup = error.response.data?.showBudgetPopup;
        
        // VALIDATION DE FAISABILITÉ: Si le montant dépasse le Solde réel ou la mensualité est trop élevée
        if ((reason === 'insufficient_funds_immediate' || reason === 'monthly_payment_exceeds_capacity') && showBudgetPopup && !additionalBudget) {
          setErrorDetails(error.response.data?.details);
          setShowExtraBudgetModal(true);
          setTempExtraBudget('');
          // lastGoalPayload a été défini avant l'appel réseau
        }
        // Si l'objectif est non atteignable (mensualité trop élevée, etc.), ouvrir une popup dédiée
        else if (/non atteignable|mensualité|mensualite|trop élevée|too\s*high/i.test(serverMsg)) {
          setErrorModal({
            open: true,
            title: t('goals.notAttainable.title', 'Objectif non atteignable'),
            message: serverMsg || t('goals.notAttainable.message', 'L\'épargne mensuelle nécessaire dépasse vos revenus disponibles. Révisez la date cible ou le montant cible.'),
            alternatives: error.response.data?.alternatives
          });
        } 
        // Si la réserve demandée dépasse la réserve disponible
        else if (reason === 'reserve_exceeds_available') {
          setErrorMessage(`La réserve demandée dépasse la réserve disponible. Réserve disponible : ${formatCurrency(error.response.data?.details?.availableReserve || 0)}`);
          setTimeout(() => setErrorMessage(''), 5000);
        }
        // Autres erreurs
        else {
          setErrorMessage(`${t('goals.error.prefix', 'Erreur')}: ${serverMsg || t('goals.error.creationFailed', 'Erreur lors de la création de l\'objectif')}`);
          setTimeout(() => setErrorMessage(''), 4000);
        }
      } else if (error.request) {
        setErrorMessage(t('goals.error.serverConnection', 'Erreur de connexion au serveur. Vérifiez que le serveur est démarré.'));
        setTimeout(() => setErrorMessage(''), 4000);
      } else {
        setErrorMessage(t('goals.error.creationFailed', 'Erreur lors de la création de l\'objectif'));
        setTimeout(() => setErrorMessage(''), 4000);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));

    // Déclencher les calculs intelligents en temps réel
    if (name === 'targetAmount' || name === 'currentAmount' || name === 'dueDate') {
      const newData = { ...formData, [name]: value };
      calculateSmartAdvice(newData.targetAmount, newData.currentAmount, newData.dueDate);
    }
  };
  
  // Mettre à jour les calculs lorsque l'utilisation de la réserve change
  useEffect(() => {
    if (formData.targetAmount) {
      calculateSmartAdvice(formData.targetAmount, formData.currentAmount, formData.dueDate);
    }
  }, [useReserve, reserveAmountToUse]);

  const handleDeleteGoal = async (goalId) => {
    if (window.confirm(t('goals.confirmDelete', 'Êtes-vous sûr de vouloir supprimer cet objectif ?'))) {
      try {
        const token = localStorage.getItem('token');
        await axios.delete(`http://localhost:5000/api/goals/${goalId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        fetchGoals(); // Recharger la liste
        // Afficher une popup de succès stylée au lieu d'une alert
        setSuccessMessage(t('goals.success.deleted', 'Objectif supprimé avec succès'));
        setTimeout(() => setSuccessMessage(''), 3000); // Masquer après 3 secondes
      } catch (error) {
        console.error('Erreur lors de la suppression:', error);
        setErrorMessage(t('goals.error.deleteFailed', 'Erreur lors de la suppression de l\'objectif'));
        setTimeout(() => setErrorMessage(''), 4000);
      }
    }
  };

  const handleUpdateProgress = (goal) => {
    // Ouvrir directement le modal de modification d'objectif
    handleEditGoal(goal);
  };

  const handleEditGoal = (goal) => {
    setEditingGoal(goal);
    setFormData({
      title: goal.title,
      description: goal.description || '',
      targetAmount: goal.target_amount.toString(),
      currentAmount: goal.current_amount.toString(),
      dueDate: goal.due_date ? new Date(goal.due_date).toISOString().split('T')[0] : '',
      addAmount: '' // Réinitialiser le champ d'ajout
    });
    setShowEditModal(true);
  };

  // Fonction pour afficher des messages de félicitations ou d'encouragement
  const showProgressMessage = (goal, newAmount) => {
    const percentage = getProgressPercentage(newAmount, goal.target_amount);
    
    if (percentage >= 100) {
      // Objectif atteint - Félicitations !
      const message = t('goals.congratulations.completed', '🎉 Félicitations ! Vous avez atteint votre objectif "{title}" ! Vous êtes incroyable !');
      setTimeout(() => {
        setSuccessMessage(message.replace('{title}', goal.title));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      }, 3500); // Afficher après 3.5 secondes
    } else if (percentage >= 90) {
      // Presque fini - Encouragement final
      const message = t('goals.encouragement.almostDone', '💪 Vous y êtes presque ! Plus que {remaining}% pour atteindre votre objectif "{title}". Continuez comme ça !');
      const remaining = Math.round(100 - percentage);
      setTimeout(() => {
        setSuccessMessage(message.replace('{remaining}', remaining).replace('{title}', goal.title));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      }, 3500); // Afficher après 3.5 secondes
    } else if (percentage >= 75) {
      // Bien avancé - Encouragement
      const message = t('goals.encouragement.wellDone', '🌟 Excellent travail ! Vous avez déjà {percentage}% de votre objectif "{title}". Vous êtes sur la bonne voie !');
      setTimeout(() => {
        setSuccessMessage(message.replace('{percentage}', Math.round(percentage)).replace('{title}', goal.title));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      }, 3500); // Afficher après 3.5 secondes
    } else if (percentage >= 50) {
      // À mi-chemin - Encouragement
      const message = t('goals.encouragement.halfway', '🎯 Bravo ! Vous avez atteint la moitié de votre objectif "{title}" ({percentage}%). Gardez le rythme !');
      setTimeout(() => {
        setSuccessMessage(message.replace('{percentage}', Math.round(percentage)).replace('{title}', goal.title));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      }, 3500); // Afficher après 3.5 secondes
    } else if (percentage >= 25) {
      // Début prometteur - Encouragement
      const message = t('goals.encouragement.goodStart', '🚀 Bon début ! Vous avez déjà {percentage}% de votre objectif "{title}". Chaque pas compte !');
      setTimeout(() => {
        setSuccessMessage(message.replace('{percentage}', Math.round(percentage)).replace('{title}', goal.title));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      }, 3500); // Afficher après 3.5 secondes
    }
  };

  const handleProgressSubmit = async (e) => {
    e.preventDefault();
    
    if (!progressAmount || Number(progressAmount) < 0) {
      setErrorMessage(t('goals.validation.progressAmountRequired', 'Veuillez entrer un montant valide'));
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const oldCurrentAmount = Number(selectedGoal.current_amount);
      const newCurrentAmount = oldCurrentAmount + Number(progressAmount);
      const difference = newCurrentAmount - oldCurrentAmount;
      
      console.log('📊 Mise à jour de la progression:', {
        oldCurrentAmount,
        newCurrentAmount,
        difference,
        progressAmount: Number(progressAmount)
      });
      
      const response = await axios.patch(`http://localhost:5000/api/goals/${selectedGoal.id}/update-amount`, {
        current_amount: newCurrentAmount
      }, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('✅ Progression mise à jour:', response.data);
      
      setShowProgressModal(false);
      setSelectedGoal(null);
      setProgressAmount('');
      fetchGoals(); // Recharger la liste
      fetchAvailableBudget(); // Recharger le budget pour mettre à jour le solde
      // Forcer le recalcul immédiat
      setTimeout(() => {
        fetchAvailableBudget();
        // Recalculer immédiatement avec les nouvelles données
        const activeGoals = goals.filter(g => g.status === 'active');
        const totalCurrentAmountSaved = activeGoals.reduce((sum, goal) => {
          return sum + Number(goal.current_amount || 0);
        }, 0);
        const newRealBalance = Math.max(0, (Number(totalIncome || 0) - Number(totalExpenses || 0)) - Number(totalCurrentAmountSaved || 0));
        console.log('🔄 Recalcul après modification:', {
          oldCurrentAmount: oldCurrentAmount,
          newCurrentAmount: newCurrentAmount,
          difference: difference,
          totalCurrentAmountSaved: totalCurrentAmountSaved,
          newRealBalance: newRealBalance
        });
      }, 100);
      // Afficher une popup de succès stylée au lieu d'une alert
      setSuccessMessage(t('goals.success.progressUpdated', 'Progression mise à jour avec succès !'));
      setTimeout(() => setSuccessMessage(''), 3000); // Masquer après 3 secondes
      showProgressMessage(selectedGoal, newCurrentAmount); // Appeler la nouvelle fonction
    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour de la progression:', error);
      
      if (error.response) {
        console.error('📊 Détails de l\'erreur:', error.response.data);
        setErrorMessage(`${t('goals.error.prefix', 'Erreur')}: ${error.response.data.message || t('goals.error.progressUpdateFailed', 'Erreur lors de la mise à jour de la progression')}`);
        setTimeout(() => setErrorMessage(''), 4000);
      } else if (error.request) {
        setErrorMessage(t('goals.error.serverConnection', 'Erreur de connexion au serveur. Vérifiez que le serveur est démarré.'));
        setTimeout(() => setErrorMessage(''), 4000);
      } else {
        setErrorMessage(t('goals.error.progressUpdateFailed', 'Erreur lors de la mise à jour de la progression'));
        setTimeout(() => setErrorMessage(''), 4000);
      }
    }
  };

  const getProgressPercentage = (current, target) => {
    return Math.min((current / target) * 100, 100);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('fr-FR');
  };

  // Fonction pour calculer l'accompagnement intelligent pour la mise à jour
  const calculateProgressSmartAdvice = (goal, newAmount) => {
    if (!goal || !newAmount || Number(newAmount) <= 0) {
      return null;
    }

    const currentAmount = Number(goal.current_amount) || 0;
    const targetAmount = Number(goal.target_amount);
    const addedAmount = Number(newAmount);
    const newTotal = currentAmount + addedAmount;
    const remaining = targetAmount - newTotal;

    if (remaining <= 0) {
      return {
        message: t('goals.progressSmartAdvice.completed', '🎉 Félicitations ! Vous avez atteint votre objectif !'),
        type: 'success',
        remaining: 0
      };
    }

    // Calculer le temps restant
    const today = new Date();
    const dueDate = goal.due_date ? new Date(goal.due_date) : new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
    const monthsRemaining = Math.max(1, (dueDate.getFullYear() - today.getFullYear()) * 12 + (dueDate.getMonth() - today.getMonth()));

    const monthlySavingsNeeded = remaining / monthsRemaining;
    const incomePercentage = userIncome > 0 ? (monthlySavingsNeeded / userIncome) * 100 : 0;

    // Calculer la progression
    const progressPercentage = (newTotal / targetAmount) * 100;

    // Message principal basé sur la progression
    let message = '';
    if (progressPercentage >= 80) {
      message = t('goals.progressSmartAdvice.nearCompletion', '🚀 Excellent ! Vous êtes à {progress}% de votre objectif !')
        .replace('{progress}', progressPercentage.toFixed(0));
    } else if (progressPercentage >= 50) {
      message = t('goals.progressSmartAdvice.goodProgress', '📈 Bonne progression ! Vous avez atteint {progress}% de votre objectif.')
        .replace('{progress}', progressPercentage.toFixed(0));
    } else if (progressPercentage >= 25) {
      message = t('goals.progressSmartAdvice.steadyProgress', '💪 Progression régulière ! Vous avez atteint {progress}% de votre objectif.')
        .replace('{progress}', progressPercentage.toFixed(0));
    } else {
      message = t('goals.progressSmartAdvice.earlyStage', '🌟 Début prometteur ! Vous avez atteint {progress}% de votre objectif.')
        .replace('{progress}', progressPercentage.toFixed(0));
    }

    // Ajouter un conseil simple sur la faisabilité
    if (incomePercentage <= 15) {
      message += ` ${t('goals.progressSmartAdvice.easy', 'Votre objectif est très réalisable !')}`;
    } else if (incomePercentage <= 25) {
      message += ` ${t('goals.progressSmartAdvice.manageable', 'Votre objectif est ambitieux mais faisable.')}`;
    } else {
      message += ` ${t('goals.progressSmartAdvice.challenging', 'Votre objectif est très ambitieux. Considérez ajuster la Date cible.')}`;
    }

    return {
      message,
      type: 'info',
      remaining,
      progressPercentage,
      monthlySavingsNeeded,
      incomePercentage
    };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 text-green-500 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-gray-600 dark:text-gray-300">{t('goals.loading', 'Chargement des objectifs...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Header (aligné avec AddExpense) */}
      <div className="nav-modern">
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

            {/* Boutons d'action (droite) */}
            <div className="flex items-center space-x-4 nav-actions">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center space-x-1 sm:space-x-2 text-gray-700 hover:text-purple-600 transition-colors duration-200"
              >
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                <span className="font-medium text-sm sm:text-base hidden sm:inline">{t('goals.returnToDashboard', 'Retour au tableau de bord')}</span>
                <span className="font-medium text-sm sm:hidden">{t('goals.back', 'Retour')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Contenu principal */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* En-tête */}
        <div className="text-center mb-6 sm:mb-8">
          <h2 className="block dark:hidden text-3xl sm:text-4xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent mb-4">
            {t('goals.title', 'Objectifs Financiers')}
          </h2>
          <h2 className="hidden dark:block text-3xl sm:text-4xl font-bold text-white mb-4">
            {t('goals.title', 'Objectifs Financiers')}
          </h2>
          <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">{t('goals.subtitle', 'Atteignez vos rêves avec une planification intelligente')}</p>
        </div>
        {/* Cartes de statistiques - Version améliorée */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
          <div className="relative overflow-hidden rounded-xl sm:rounded-2xl border border-emerald-100 dark:border-emerald-900/30 bg-white dark:bg-gray-800 shadow-md">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-50 to-transparent dark:from-emerald-900/10 pointer-events-none" />
            <div className="p-3 sm:p-4 relative z-10">
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <div className="flex-1">
                  <p className="text-xs font-medium text-gray-600 dark:text-gray-300">{t('goals.availableBudget', 'Budget disponible')}</p>
                  <p className="mt-1 text-xl sm:text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums leading-tight">
                    {formatCurrency(realBalanceAfterGoalsUI + reserveAmount)}
                  </p>
                </div>
                <div className="h-6 w-6 sm:h-8 sm:w-8 rounded-lg sm:rounded-xl bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 dark:text-emerald-300 shadow-inner">
                  <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                  </svg>
                </div>
              </div>
              <div className="mt-2 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-600 dark:text-gray-300">{t('goals.reserve', 'Réserve')}</span>
                  <span className="text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                    {formatCurrency(reserveAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-600 dark:text-gray-300">{t('goals.realBalanceAfterGoals', 'Solde réel après objectifs')}</span>
                  <span className={`text-xs sm:text-sm font-semibold tabular-nums ${activeGoals.length === 0 ? 'text-emerald-600 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}>
                    {formatCurrency(realBalanceAfterGoalsUI)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl sm:rounded-xl p-3 sm:p-6 border border-transparent bg-gradient-to-br from-white to-purple-50 dark:from-gray-800 dark:to-gray-800/60 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <p className="text-xs sm:text-sm font-medium text-gray-600 dark:text-gray-300">{t('goals.activeGoals', 'Objectifs actifs')}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-purple-600 dark:text-purple-400">{goals.length}</p>
                {/* Détails déplacés ici: épargne mensuelle nécessaire + total objectifs restants */}
                <div className="mt-2 space-y-1">
                  <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
                    <span className="truncate">{t('dashboard.monthlySavingsNeeded', 'Épargne mensuelle nécessaire')}</span>
                    <span className="font-semibold text-gray-900 dark:text-white tabular-nums text-xs sm:text-sm">{formatCurrency(monthlySavingsNeeded)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-gray-600 dark:text-gray-300">
                    <span className="truncate">{t('dashboard.totalGoalsRemaining', 'Total objectifs restants')}</span>
                    <span className="font-semibold text-gray-900 dark:text-white tabular-nums text-xs sm:text-sm">{formatCurrency(totalGoalsRemaining)}</span>
                  </div>
                </div>
              </div>
              <div className="w-8 h-8 sm:w-12 sm:h-12 bg-purple-100/70 dark:bg-purple-900/40 rounded-lg sm:rounded-xl flex items-center justify-center shadow-inner ml-2">
                <svg className="w-4 h-4 sm:w-6 sm:h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Liste des objectifs */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-3 sm:p-6">
          {goals.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {goals.map((goal, index) => {
                const savedTotal = Number(goal.current_amount || 0) + Number(goal.reserved_amount_used || 0);
                const isCompleted = getProgressPercentage(savedTotal, goal.target_amount) >= 100;
                return (
                  <div key={goal.id || index} className={`relative overflow-hidden rounded-xl sm:rounded-2xl border shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all ${
                  isCompleted 
                    ? 'bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-700 ring-2 ring-green-100 dark:ring-green-800/50' 
                    : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'
                }`}>
                  <div className={`absolute inset-0 pointer-events-none ${
                    isCompleted 
                      ? 'bg-gradient-to-br from-green-100/30 to-emerald-100/30 dark:from-green-900/30 dark:to-emerald-900/30' 
                      : 'bg-gradient-to-br from-gray-50 to-transparent dark:from-gray-900/20'
                  }`} />
                  <div className="relative z-10 p-3 sm:p-5">
                    {/* En-tête */}
                    <div className="flex items-start justify-between mb-2 sm:mb-3">
                      <div className="flex items-center space-x-1 sm:space-x-2 flex-1 min-w-0">
                        {isCompleted && (
                          <div className="w-5 h-5 sm:w-6 sm:h-6 bg-green-500 rounded-full flex items-center justify-center flex-shrink-0">
                            <svg className="w-3 h-3 sm:w-4 sm:h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          </div>
                        )}
                        <h3 className={`text-sm sm:text-base md:text-lg font-semibold tracking-tight line-clamp-1 ${
                          isCompleted 
                            ? 'text-green-800 dark:text-green-200' 
                            : 'text-gray-900 dark:text-white'
                        }`}>{goal.title}</h3>
                      </div>
                      <span className={`px-2 sm:px-3 py-1 text-xs font-bold rounded-full ring-2 ring-inset flex items-center space-x-1 flex-shrink-0 ml-2 ${
                        isCompleted
                          ? 'bg-green-100 text-green-800 ring-green-300 dark:bg-green-900/40 dark:text-green-200 dark:ring-green-600'
                          : 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-900/30 dark:text-blue-200 dark:ring-blue-800'
                      }`}>
                        {isCompleted && (
                          <svg className="w-2.5 h-2.5 sm:w-3 sm:h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        )}
                        <span className="hidden sm:inline">{isCompleted ? t('goals.completed', 'Terminé') : t('goals.inProgress', 'En cours')}</span>
                        <span className="sm:hidden">{isCompleted ? '✓' : '⏳'}</span>
                      </span>
                    </div>

                    {/* Description */}
                    {goal.description && (
                      <p className="text-sm text-gray-600 dark:text-gray-300 mb-3 line-clamp-2">{goal.description}</p>
                    )}

                    {/* Lignes d'infos */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">{t('goals.goal', 'Objectif')}</span>
                        <span className="font-semibold text-gray-900 dark:text-white tabular-nums">{formatCurrency(goal.target_amount)}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">{t('goals.saved', 'Épargné')}</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">{formatCurrency(savedTotal)}</span>
                      </div>
                      {goal.due_date && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600 dark:text-gray-300">{t('goals.dueDateLabel', 'Échéance')}</span>
                          <span className="font-medium text-gray-900 dark:text-white">{formatDate(goal.due_date)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">{t('goals.monthlySavings', 'Épargne mensuelle')}</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {formatCurrency(goal.monthly_savings || 0)}
                        </span>
                      </div>
                    </div>

                    {/* Progression */}
                    <div className="mt-3">
                      <div className="flex justify-between text-xs mb-1">
                        <span className={isCompleted ? 'text-green-600 dark:text-green-400' : 'text-gray-500 dark:text-gray-400'}>
                          {t('goals.progress', 'Progression')}
                        </span>
                        <span className={`tabular-nums font-semibold ${
                          isCompleted ? 'text-green-700 dark:text-green-300' : 'text-gray-500 dark:text-gray-400'
                        }`}>
                          {getProgressPercentage(savedTotal, goal.target_amount).toFixed(1)}%
                        </span>
                      </div>
                      <div className={`w-full rounded-full h-2 overflow-hidden ${
                        isCompleted ? 'bg-green-200 dark:bg-green-800' : 'bg-gray-200/80 dark:bg-gray-700'
                      }`}>
                        <div
                          className={`h-2 rounded-full transition-all duration-500 ${
                            isCompleted 
                              ? 'bg-gradient-to-r from-green-500 to-emerald-500' 
                              : 'bg-gradient-to-r from-emerald-500 via-sky-500 to-indigo-500'
                          }`}
                          style={{ width: `${getProgressPercentage(savedTotal, goal.target_amount)}%` }}
                        ></div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className={`mt-3 sm:mt-4 flex items-center justify-between pt-2 sm:pt-3 ${
                      isCompleted 
                        ? 'border-t border-green-200 dark:border-green-700' 
                        : 'border-t border-gray-200 dark:border-gray-700'
                    }`}>
                      {isCompleted ? (
                        <div className="flex items-center space-x-1 sm:space-x-2 text-green-600 dark:text-green-400">
                          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                          <span className="text-xs sm:text-sm font-semibold">{t('goals.achieved', 'Objectif atteint !')}</span>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleUpdateProgress(goal)}
                          className="inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 transition-all duration-200 text-xs sm:text-sm font-medium shadow-lg hover:shadow-xl"
                          title={t('goals.updateProgress', 'Modifier cet objectif')}
                        >
                          <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                          </svg>
                          <span className="hidden sm:inline">{t('goals.update', 'Mettre à jour')}</span>
                          <span className="sm:hidden">+</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleDeleteGoal(goal.id)}
                        className={`inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg transition-all duration-200 text-xs sm:text-sm font-medium ${
                          isCompleted
                            ? 'text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20'
                            : 'text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20'
                        }`}
                        title={t('goals.deleteGoal', 'Supprimer cet objectif')}
                      >
                        <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span className="hidden sm:inline">{t('goals.deleteGoal', 'Supprimer')}</span>
                        <span className="sm:hidden">🗑</span>
                      </button>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12">
              <svg className="w-16 h-16 text-gray-400 dark:text-gray-500 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">{t('goals.noGoalsTitle', 'Aucun objectif défini')}</h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">{t('goals.noGoalsDesc', 'Commencez par créer votre premier objectif financier')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal pour créer un nouvel objectif */}
      {/* Error modal: objectif non atteignable */}
      {errorModal.open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/40">
          <div className="relative w-full max-w-md rounded-2xl border border-red-100 dark:border-red-900/40 bg-white dark:bg-gray-800 shadow-2xl overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-red-50 to-transparent dark:from-red-900/10 pointer-events-none" />
            <div className="relative p-5">
              <div className="flex items-start gap-3">
                <div className="shrink-0 h-10 w-10 rounded-xl bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300 flex items-center justify-center shadow-inner">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M4.93 4.93l14.14 14.14M12 2a10 10 0 100 20 10 10 0 000-20z" />
                  </svg>
                </div>
                <div className="flex-1">
                  <h4 className="text-base font-semibold text-red-700 dark:text-red-300 mb-1">{errorModal.title}</h4>
                  <p className="text-sm text-gray-700 dark:text-gray-200 whitespace-pre-line">{errorModal.message}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <button onClick={() => setErrorModal({ open: false, title: '', message: '' })} className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors text-sm font-medium">
                  {t('common.close', 'Fermer')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bouton principal centré en bas: Nouvel objectif */}
      <div className="fixed inset-x-0 bottom-2 z-40 flex justify-center pointer-events-none">
        <button
          onClick={() => { resetCreationForm(); setShowModal(true); }}
          className="pointer-events-auto inline-flex items-center gap-1 sm:gap-2 px-4 sm:px-5 py-2.5 sm:py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 transition-all duration-200 text-sm font-medium shadow-lg hover:shadow-xl"
        >
          <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          <span className="hidden sm:inline">{t('goals.newGoalCta', 'Nouvel objectif')}</span>
        </button>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-lg w-full mx-auto max-h-[90vh] overflow-y-auto">
          <div className="p-8">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{t('goals.newGoalTitle', 'Nouvel Objectif Financier')}</h3>
              <button
                onClick={() => { resetCreationForm(); setShowModal(false); }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors duration-200 p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full"
              >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label htmlFor="title" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                    {t('goals.goalTitle', 'Titre de l\'objectif')}
                  </label>
                  <input
                    type="text"
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                    placeholder={t('goals.goalTitlePlaceholder', 'Ex: Vacances en famille, Nouveau véhicule...')}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="targetAmount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                    {t('goals.targetAmount', 'Montant cible')}
                  </label>
                  <input
                    type="number"
                    id="targetAmount"
                    name="targetAmount"
                    value={formData.targetAmount}
                    onChange={handleChange}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                    placeholder="0"
                    required
                  />
                </div>

                {/* Afficher le champ "Montant actuel" uniquement en mode édition */}
                {editingGoal && (
                  <div>
                    <label htmlFor="currentAmount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                      {t('goals.currentAmount', 'Montant déjà économisé')}
                    </label>
                    <input
                      type="number"
                      id="currentAmount"
                      name="currentAmount"
                      value={formData.currentAmount}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                      placeholder="0"
                    />
                  </div>
                )}


                <div>
                  <label htmlFor="dueDate" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                    {t('goals.dueDate', 'Date cible')}
                  </label>
                  <FrenchDatePicker
                    id="dueDate"
                    name="dueDate"
                    value={formData.dueDate}
                    onChange={handleChange}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                    required
                    placeholder={t('goals.dueDatePlaceholder', 'Sélectionner une date')}
                  />
                </div>

                {/* Source de financement - Version améliorée */}
                <div className="mt-2 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20">
                  <div className="flex items-center space-x-2 mb-3">
                    <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                      </svg>
                    </div>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                      {t('goals.fundingSource', 'Base de calcul des objectifs')}
                    </p>
                  </div>
                  
                  {/* Bloc principe/solde réel supprimé sur demande */}

                  {/* (Résumé et mini-faisabilité retirés sur demande) */}

                  <div className="space-y-3">
                    <label className="flex items-start space-x-3 p-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                      <input
                        type="radio"
                        name="fundingSource"
                        checked={!useReserve}
                        onChange={() => setUseReserve(false)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-900 dark:text-white">{t('goals.source.balanceOnly', 'Solde réel uniquement')}</span>
                          <span className="px-2 py-1 text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded-full">Recommandé</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Utilise uniquement votre solde réel disponible
                        </p>
                      </div>
                    </label>
                    
                    <label className="flex items-start space-x-3 p-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors">
                      <input
                        type="radio"
                        name="fundingSource"
                        checked={useReserve}
                        onChange={() => setUseReserve(true)}
                        className="mt-1"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-900 dark:text-white">{t('goals.source.balancePlusReserve', 'Solde réel + Réserve')}</span>
                          <span className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 rounded-full">Optionnel</span>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                          Ajoute une partie de votre réserve au solde réel
                        </p>
                      </div>
                    </label>
                  </div>

                  {useReserve && (
                    <div className="mt-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-700">
                      <label htmlFor="reserveAmountToUse" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        {t('goals.reserveAmountToUse', 'Montant de réserve à utiliser')}
                      </label>
                      <input
                        type="number"
                        id="reserveAmountToUse"
                        name="reserveAmountToUse"
                        value={reserveAmountToUse}
                        onChange={(e) => setReserveAmountToUse(e.target.value)}
                        min="0"
                        max={availableReserveForNewGoal}
                        step="0.01"
                        className="w-full px-4 py-3 border border-blue-300 dark:border-blue-600 dark:bg-gray-700 dark:text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                        placeholder="0"
                      />
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-gray-500 dark:text-gray-400">
                          {t('goals.availableReserve', 'Réserve disponible')}:
                        </span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          {formatCurrency(availableReserveForNewGoal)}
                        </span>
                      </div>
                      {Number(reserveAmountToUse) > 0 && (
                        <div className="mt-2 p-2 bg-white dark:bg-gray-800 rounded border border-blue-200 dark:border-blue-700">
                          {(() => {
                            const selected = Math.min(availableReserveForNewGoal, Number(reserveAmountToUse || 0));
                            const totalDisponible = realBalanceAfterGoalsUI + selected;
                            const reserveRestante = Math.max(0, availableReserveForNewGoal - selected);
                            return (
                              <>
                                <div className="flex items-center justify-between text-sm">
                                  <span className="text-gray-600 dark:text-gray-300">Total disponible :</span>
                                  <span className="font-semibold text-green-600 dark:text-green-400">
                                    {formatCurrency(totalDisponible)}
                                  </span>
                                </div>
                                <div className="mt-1 flex items-center justify-between text-xs">
                                  <span className="text-gray-500 dark:text-gray-400">Réserve restante</span>
                                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                                    {formatCurrency(reserveRestante)}
                                  </span>
                                </div>
                              </>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Faisabilité - Récapitulatif en direct */}
                <div className="mt-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white/70 dark:bg-gray-800/60">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100">{t('goals.feasibility.title', 'Faisabilité')}</h4>
                    <span className={`text-xs px-2 py-1 rounded-full ${!disableCreate ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'}`}>
                      {!disableCreate ? t('goals.feasibility.ok', 'Atteignable') : t('goals.feasibility.notOk', 'À ajuster')}
                    </span>
                  </div>
                  {(isAmountExceeds || isMonthlyTooHigh) && (
                    <div className="mt-2 p-3 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-900/20 dark:text-amber-300 text-sm">
                      {isAmountExceeds && (
                        <p className="mb-1">{t('goals.hint.amountExceeds.visible', 'Le montant dépasse le solde réel après objectifs. Ajustez le montant, la date ou utilisez plus de réserve.')}</p>
                      )}
                      {isMonthlyTooHigh && (
                        <p>{t('goals.hint.monthlyTooHigh.visible', 'La mensualité nécessaire dépasse votre capacité estimée. Prolongez l\'échéance ou réduisez le montant.')}</p>
                      )}
                      {/* Conseils textuels (remplace les boutons d'action) */}
                      <div className="mt-3 space-y-2">
                        <p className="text-amber-800 dark:text-amber-300 text-sm leading-relaxed">
                          <span className="font-semibold">1️⃣</span> Prolongez l’échéance pour rendre l’objectif plus atteignable (ex : jusqu’au {suggestedDueIso}).
                        </p>
                        <p className="text-amber-800 dark:text-amber-300 text-sm leading-relaxed">
                          <span className="font-semibold">2️⃣</span> Ajoutez un revenu supplémentaire ou réduisez le montant de cet objectif.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Accompagnement intégré */}
                  {smartAdvice.message && (
                    <div className={`mt-3 p-4 rounded-xl border-l-4 shadow-sm ${
                      smartAdvice.type === 'success'
                        ? 'bg-green-50 border-green-400 dark:bg-green-900/20 dark:border-green-500'
                        : smartAdvice.type === 'warning'
                        ? 'bg-yellow-50 border-yellow-400 dark:bg-yellow-900/20 dark:border-yellow-500'
                        : 'bg-blue-50 border-blue-400 dark:bg-blue-900/20 dark:border-blue-500'
                    }`}>
                      <div className="flex items-start space-x-3">
                        <div className="flex-shrink-0">
                          {smartAdvice.type === 'success' && (
                            <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                              <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                          {smartAdvice.type === 'warning' && (
                            <div className="w-8 h-8 bg-yellow-100 rounded-full flex items-center justify-center">
                              <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
                            </div>
                          )}
                          {smartAdvice.type === 'info' && (
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                        </div>
                        <div className="flex-1">
                          <p className={`text-sm leading-relaxed ${
                            smartAdvice.type === 'success' ? 'text-green-800' : smartAdvice.type === 'warning' ? 'text-yellow-800' : 'text-blue-800'
                          }`}>{smartAdvice.message}</p>
                          {(smartAdvice.monthlySavings > 0) && (
                            <div className="mt-3 bg-white/70 dark:bg-gray-800/50 rounded-lg p-3 inline-block">
                              <p className="text-[11px] font-semibold text-gray-600 uppercase tracking-wide mb-1">{t('goals.monthlySavings', 'Épargne mensuelle')}</p>
                              <p className="text-lg font-extrabold text-green-600">{formatCurrency(smartAdvice.monthlySavings)}</p>
                            </div>
                          )}
                          {smartAdvice.incomePercentage > 0 && (
                            <p className="mt-2 text-xs text-gray-700 dark:text-gray-300">{t('goals.incomePercentage', 'Cela représente {percentage}% de vos revenus mensuels').replace('{percentage}', smartAdvice.incomePercentage.toFixed(1))}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Accompagnement intelligent fusionné ci-dessus (section supprimée) */}

                <div className="flex space-x-4 pt-6">
                  <button
                    type="button"
                    onClick={() => { resetCreationForm(); setShowModal(false); }}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-400 font-semibold transition-all duration-200"
                  >
                    {t('goals.cancel', 'Annuler')}
                  </button>
                  <button
                    type="submit"
                    disabled={disableCreate}
                    title={disableCreate ? (
                      isAmountExceeds
                        ? t('goals.hint.amountExceeds', 'Le montant dépasse le solde réel après objectifs (avec réserve sélectionnée).')
                        : t('goals.hint.monthlyTooHigh', 'La mensualité nécessaire dépasse votre capacité estimée.')
                    ) : ''}
                    className={`flex-1 px-6 py-3 rounded-xl font-semibold shadow-lg transition-all duration-200 transform ${disableCreate
                      ? 'bg-gray-300 dark:bg-gray-600 text-gray-600 dark:text-gray-300 cursor-not-allowed'
                      : 'bg-gradient-to-r from-green-600 to-green-700 text-white hover:from-green-700 hover:to-green-800 hover:shadow-xl hover:scale-105'}`}
                  >
                    {t('goals.createGoalButton', 'Créer l\'objectif')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour mettre à jour l'avancement */}
      {showProgressModal && selectedGoal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-auto max-h-[90vh] overflow-y-auto">
            <div className="p-8">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">{t('goals.updateProgressTitle', 'Mettre à jour l\'avancement')}</h3>
                <button
                  onClick={() => {
                    setShowProgressModal(false);
                    setSelectedGoal(null);
                    setProgressAmount('');
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors duration-200 p-2 hover:bg-gray-100 rounded-full"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="mb-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-2">{selectedGoal.title}</h4>
                <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('goals.targetAmount', 'Montant cible')}:</span>
                    <span className="font-medium">{formatCurrency(selectedGoal.target_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('goals.currentAmount', 'Montant actuel')}:</span>
                    <span className="font-medium text-green-600">{formatCurrency(selectedGoal.current_amount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">{t('goals.remaining', 'Reste à épargner')}:</span>
                    <span className="font-medium text-blue-600">{formatCurrency(selectedGoal.target_amount - selectedGoal.current_amount)}</span>
                  </div>
                </div>
              </div>

              <form onSubmit={handleProgressSubmit} className="space-y-6">
                <div>
                  <label htmlFor="progressAmount" className="block text-sm font-semibold text-gray-700 mb-3">
                    {t('goals.progressAmount', 'Montant à ajouter')}
                  </label>
                  <input
                    type="number"
                    id="progressAmount"
                    value={progressAmount}
                    onChange={(e) => setProgressAmount(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                    placeholder="0"
                    min="0"
                    step="0.01"
                    required
                  />
                  <p className="text-xs text-gray-500 mt-2">
                    {t('goals.progressAmountHelp', 'Entrez le montant que vous souhaitez ajouter à votre épargne')}
                  </p>
                </div>

                {progressAmount && Number(progressAmount) > 0 && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center space-x-2 mb-2">
                      <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-medium text-green-800">{t('goals.newTotal', 'Nouveau total après mise à jour')}</span>
                    </div>
                    <p className="text-lg font-bold text-green-600">
                      {formatCurrency(Number(selectedGoal.current_amount) + Number(progressAmount))}
                    </p>
                    <p className="text-xs text-green-600 mt-1">
                      {t('goals.newProgress', 'Progression : {percentage}%').replace('{percentage}', 
                        getProgressPercentage(Number(selectedGoal.current_amount) + Number(progressAmount), selectedGoal.target_amount).toFixed(1)
                      )}
                    </p>
                  </div>
                )}

                {/* Accompagnement intelligent pour la mise à jour - Version simplifiée */}
                {progressAmount && Number(progressAmount) > 0 && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-start space-x-3">
                      <div className="flex-shrink-0">
                        <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-blue-800 leading-relaxed">
                          {calculateProgressSmartAdvice(selectedGoal, progressAmount)?.message}
                        </p>
                        
                        {/* Informations clés en format compact */}
                        <div className="mt-3 flex flex-wrap gap-2">
                          {calculateProgressSmartAdvice(selectedGoal, progressAmount)?.monthlySavingsNeeded > 0 && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              💰 {t('goals.monthlySavings', 'Épargne mensuelle')}: {formatCurrency(calculateProgressSmartAdvice(selectedGoal, progressAmount)?.monthlySavingsNeeded)}
                            </span>
                          )}
                          {calculateProgressSmartAdvice(selectedGoal, progressAmount)?.incomePercentage > 0 && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              📊 {t('goals.incomePercentage', '{percentage}% des revenus').replace('{percentage}', calculateProgressSmartAdvice(selectedGoal, progressAmount)?.incomePercentage.toFixed(1))}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Boutons d'action - Toujours visibles en bas */}
                <div className="flex space-x-4 pt-6 border-t border-gray-200">
                  <button
                    type="button"
                    onClick={() => {
                      setShowProgressModal(false);
                      setSelectedGoal(null);
                      setProgressAmount('');
                    }}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-400 font-semibold transition-all duration-200"
                  >
                    {t('goals.cancel', 'Annuler')}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-xl hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                  >
                    {t('goals.updateProgressButton', 'Mettre à jour')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal pour modifier un objectif existant */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full mx-auto max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  {t('goals.editGoalTitle', 'Modifier l\'objectif')}
                </h2>
                <button
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingGoal(null);
                    setFormData({ title: '', description: '', targetAmount: '', currentAmount: '', dueDate: '', addAmount: '' });
                  }}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleSubmit}>
                <div className="space-y-6">
                  <div>
                    <label htmlFor="title" className="block text-sm font-semibold text-gray-700 mb-3">
                      {t('goals.title', 'Titre')}
                    </label>
                    <input
                      type="text"
                      id="title"
                      name="title"
                      value={formData.title}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                      placeholder={t('goals.titlePlaceholder', 'Ex: Acheter une voiture')}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="description" className="block text-sm font-semibold text-gray-700 mb-3">
                      {t('goals.description', 'Description')} ({t('goals.optional', 'optionnel')})
                    </label>
                    <textarea
                      id="description"
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      rows="3"
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 resize-none"
                      placeholder={t('goals.descriptionPlaceholder', 'Décrivez votre objectif...')}
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label htmlFor="targetAmount" className="block text-sm font-semibold text-gray-700 mb-3">
                        {t('goals.targetAmount', 'Montant cible')}
                      </label>
                      <input
                        type="number"
                        id="targetAmount"
                        name="targetAmount"
                        value={formData.targetAmount}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                        placeholder="0"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="currentAmount" className="block text-sm font-semibold text-gray-700 mb-3">
                        {t('goals.currentAmount', 'Montant actuel')}
                      </label>
                      <input
                        type="number"
                        id="currentAmount"
                        name="currentAmount"
                        value={formData.currentAmount}
                        onChange={handleChange}
                        className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                        placeholder="0"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>
                  </div>

                  {/* Champ "Montant à ajouter" - DANS LE MODAL DE MODIFICATION */}
                  <div>
                    <label htmlFor="addAmount" className="block text-sm font-semibold text-gray-700 mb-3">
                      Montant à ajouter (optionnel)
                    </label>
                    <input
                      type="number"
                      id="addAmount"
                      name="addAmount"
                      value={formData.addAmount || ''}
                      onChange={handleChange}
                      className="w-full px-4 py-3 border border-blue-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                      placeholder="0"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Entrez un montant à ajouter au montant actuel (ex: 1000 pour ajouter 1000 MAD)
                    </p>
                  </div>

                  <div>
                    <label htmlFor="dueDate" className="block text-sm font-semibold text-gray-700 mb-3">
                      {t('goals.dueDate', 'Date cible')}
                    </label>
                    <FrenchDatePicker
                      id="dueDate"
                      name="dueDate"
                      value={formData.dueDate}
                      onChange={handleChange}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200"
                      required
                      placeholder={t('goals.dueDatePlaceholder', 'Sélectionner une date')}
                    />
                  </div>

                  {/* Assistant supprimé pour la fenêtre de mise à jour */}

                  {/* Boutons d'action */}
                  <div className="flex space-x-4 pt-6 border-t border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEditModal(false);
                        setEditingGoal(null);
                        setFormData({ title: '', description: '', targetAmount: '', currentAmount: '', dueDate: '', addAmount: '' });
                      }}
                      className="flex-1 px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 hover:border-gray-400 font-semibold transition-all duration-200"
                    >
                      {t('goals.cancel', 'Annuler')}
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-xl hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                    >
                      {t('goals.saveChanges', 'Sauvegarder')}
                    </button>
                  </div>
                </div>
              </form>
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
    </div>
  );
};

export default Goals;
