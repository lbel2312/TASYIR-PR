import React, { useState } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n';
import ErrorModal from './ErrorModal';
import SuccessModal from './SuccessModal';
import Toast from './Toast';
import FrenchDatePicker from './FrenchDatePicker';

const AddIncomeModal = ({ isOpen, onClose, onIncomeAdded, currentBalance, requiredAmount }) => {
  const { t } = useI18n();
  const [formData, setFormData] = useState({
    amount: '',
    description: '',
    date: new Date().toISOString().split('T')[0]
  });
  const [isLoading, setIsLoading] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSuccessModal, setShowSuccessModal] = useState(false); // conservé si besoin
  const [successMsg, setSuccessMsg] = useState('');
  const [showToast, setShowToast] = useState(false);

  // Convertit une saisie utilisateur variée en nombre JS fiable
  const parseAmount = (raw) => {
    if (raw === null || raw === undefined) return NaN;
    let s = String(raw).trim();
    if (!s) return NaN;
    // enlever devise, lettres, espaces
    s = s.replace(/[^0-9.,]/g, '').replace(/[\s\u00A0\u202F]/g, '');
    // Cas 1: format européen "20.000,50" => supprimer mille, virgule -> point
    if (/(\d)\.(?=\d{3}(\D|$))/.test(s) && s.includes(',')) {
      s = s.replace(/\.(?=\d{3}(\D|$))/g, '');
      s = s.replace(/,/g, '.');
    } else if (/(\d),(?=\d{3}(\D|$))/.test(s) && s.includes('.')) {
      // Cas 2: format US avec mix "20,000.50" => supprimer mille
      s = s.replace(/,(?=\d{3}(\D|$))/g, '');
    } else if (/^(\d{1,3}(?:[.,]\d{3})+)([.,]\d+)?$/.test(s)) {
      // Cas 3: blocs de milliers
      s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
      s = s.replace(/,/g, '.');
    } else {
      // Remplacer la virgule décimale simple par un point
      if (s.indexOf(',') >= 0 && s.indexOf('.') === -1) {
        s = s.replace(/,/g, '.');
      } else {
        s = s.replace(/,/g, '');
      }
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : NaN;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Saisie stricte du montant: uniquement nombres positifs (avec décimales)
  const handleAmountChange = (e) => {
    let v = e.target.value || '';
    // supprimer tout sauf chiffres, point, virgule
    v = v.replace(/[^0-9.,]/g, '');
    // un seul séparateur décimal autorisé
    const parts = v.split(/[.,]/);
    if (parts.length > 2) {
      v = parts[0] + '.' + parts.slice(1).join('').replace(/[.,]/g, '');
    } else {
      // normaliser la virgule en point
      v = v.replace(/,/g, '.');
    }
    // pas de signe négatif
    v = v.replace(/-/g, '');
    // éviter de commencer par un point
    if (v.startsWith('.')) v = '0' + v;
    setFormData(prev => ({ ...prev, amount: v }));
  };

  const handleAmountKeyDown = (e) => {
    // Bloquer e/E/+/− et doubles points
    const blocked = ['e', 'E', '+', '-'];
    if (blocked.includes(e.key)) {
      e.preventDefault();
      return;
    }
    if (e.key === '.' || e.key === ',') {
      if (String(formData.amount).includes('.') || String(formData.amount).includes(',')) {
        e.preventDefault();
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation améliorée du montant
    const amountValue = formData.amount;
    console.log('🔍 Validation initiale:', { amountValue, type: typeof amountValue, isEmpty: !amountValue, isZero: amountValue === 0 });
    
    if (!amountValue || amountValue === '') {
      setErrorMessage(t('addIncome.validation.amountRequired', 'Veuillez entrer un montant valide'));
      setShowErrorModal(true);
      return;
    }

    // Nettoyer le montant (espaces, virgules, lettres)
    const newAmount = parseAmount(amountValue);
    
    console.log('🔍 Parsing du montant:', {
      original: amountValue,
      parsedNumber: newAmount,
      isNaN: isNaN(newAmount),
      isPositive: newAmount > 0
    });
    
    if (isNaN(newAmount)) {
      setErrorMessage(t('addIncome.validation.invalidAmount', 'Le montant doit être un nombre valide'));
      setShowErrorModal(true);
      return;
    }
    
    if (newAmount <= 0) {
      setErrorMessage(t('addIncome.validation.invalidAmount', 'Le montant doit être un nombre positif'));
      setShowErrorModal(true);
      return;
    }

    // Vérifier que le montant est au moins égal au déficit
    const deficit = requiredAmount - currentBalance;
    if (newAmount < deficit) {
      setErrorMessage(t('addIncome.validation.insufficientAmount', 'Le montant doit être au moins égal au déficit de {deficit}').replace('{deficit}', formatCurrency(deficit)));
      setShowErrorModal(true);
      return;
    }

    // Validation supplémentaire pour s'assurer que le montant est valide
    if (newAmount > 10000000) {
      setErrorMessage(t('addIncome.validation.tooHigh', 'Le montant ne peut pas dépasser 10.000.000 MAD'));
      setShowErrorModal(true);
      return;
    }

    console.log('✅ Validation côté client réussie:', {
      amount: newAmount,
      deficit,
      currentBalance,
      requiredAmount
    });

    setIsLoading(true);
    
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setErrorMessage(t('addIncome.error.noToken', 'Token d\'authentification manquant. Veuillez vous reconnecter.'));
        setShowErrorModal(true);
        return;
      }

      // Utiliser le montant déjà validé et nettoyé
      console.log('📤 Tentative d\'ajout de revenu:', {
        amount: newAmount,
        description: formData.description,
        date: formData.date,
        originalAmount: formData.amount,
        isNumber: !isNaN(newAmount),
        isPositive: newAmount > 0
      });
      
      // Créer une transaction de revenu (montant normalisé en nombre)
      const normalizedAmount = Number.isFinite(newAmount) ? Number(newAmount) : 0;
      const transactionData = {
        description: formData.description || t('addIncome.defaultDescription', 'Revenu supplémentaire'),
        amount: normalizedAmount, // envoyer en nombre
        type: 'income',
        category: 'salary',
        date: formData.date
      };

      console.log('📤 Données de transaction envoyées:', transactionData);

      const transactionResponse = await axios.post('http://localhost:5000/api/transactions', transactionData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('✅ Revenu ajouté:', transactionResponse.data);

      // Mettre à jour le revenu supplémentaire via l'API backend attendue: { income }
      const updateIncomeResponse = await axios.put('http://localhost:5000/api/questionnaire/update-income', {
        income: normalizedAmount
      }, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      console.log('✅ Revenu supplémentaire mis à jour côté questionnaire:', updateIncomeResponse.data);

      // Afficher un toast success discret en haut à droite
      setSuccessMsg(t('addIncome.success.added', 'Revenu ajouté avec succès !'));
      setShowToast(true);
      
    } catch (error) {
      console.error('❌ Erreur lors de l\'ajout du revenu:', error);
      
      let errorMsg = '';
      if (error.response) {
        const errorData = error.response.data;
        errorMsg = errorData?.error || errorData?.message || 'Erreur serveur';
        console.log('🔍 Détails de l\'erreur serveur:', errorData);
      } else if (error.request) {
        errorMsg = t('addIncome.error.connection', 'Erreur de connexion au serveur. Vérifiez que le serveur backend est démarré.');
      } else {
        errorMsg = t('addIncome.error.general', 'Erreur lors de l\'ajout du revenu: {message}').replace('{message}', error.message);
      }
      
      setErrorMessage(errorMsg);
      setShowErrorModal(true);
    } finally {
      setIsLoading(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD'
    }).format(amount);
  };

  const deficit = requiredAmount - currentBalance;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 bg-red-100 rounded-lg flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900 mb-2">
            {t('addIncome.modal.title', 'Solde insuffisant')}
          </h2>
          <p className="text-gray-600">
            {t('addIncome.modal.description', 'Vous devez ajouter un revenu supplémentaire pour effectuer cette dépense.')}
          </p>
        </div>

        {/* Informations sur le solde */}
        <div className="mb-6 p-4 bg-red-50 rounded-lg border border-red-200">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-red-800">
              {t('addIncome.modal.currentBalance', 'Solde actuel')}:
            </span>
            <span className="text-sm font-bold text-red-800">
              {formatCurrency(currentBalance)}
            </span>
          </div>
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium text-red-800">
              {t('addIncome.modal.requiredAmount', 'Montant requis')}:
            </span>
            <span className="text-sm font-bold text-red-800">
              {formatCurrency(requiredAmount)}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-red-800">
              {t('addIncome.modal.deficit', 'Déficit')}:
            </span>
            <span className="text-sm font-bold text-red-800">
              {formatCurrency(deficit)}
            </span>
          </div>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="space-y-4">
                     {/* Montant */}
           <div>
             <label htmlFor="amount" className="block text-sm font-medium text-gray-700 mb-2">
               {t('addIncome.modal.amount', 'Ajouter un revenu')}
             </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <span className="text-gray-400">{t('addIncome.modal.currencySymbol', 'MAD')}</span>
              </div>
              <input
                type="text"
                id="amount"
                name="amount"
                value={formData.amount}
                onChange={handleAmountChange}
                onKeyDown={handleAmountKeyDown}
                inputMode="decimal"
                pattern="^[0-9]*[.,]?[0-9]{0,2}$"
                className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                placeholder="0"
                required
              />
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {t('addIncome.modal.minimumAmount', 'Montant minimum recommandé')}: {formatCurrency(deficit)}
            </p>
          </div>

          {/* Description */}
          <div>
            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
              {t('addIncome.modal.description', 'Description (optionnel)')}
            </label>
            <input
              type="text"
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              placeholder={t('addIncome.modal.descriptionPlaceholder', 'Ex: Budget supplémentaire, Freelance...')}
            />
          </div>

          {/* Date */}
          <div>
            <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-2">
              {t('addIncome.modal.date', 'Date du revenu')}
            </label>
            <FrenchDatePicker
              id="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              required
              placeholder={t('addIncome.modal.datePlaceholder', 'Sélectionner une date')}
            />
          </div>

          {/* Boutons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-3 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
            >
              {t('addIncome.modal.cancel', 'Annuler')}
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? (
                <div className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {t('addIncome.modal.adding', 'Ajout...')}
                </div>
              ) : (
                t('addIncome.modal.addIncome', 'Ajouter le revenu')
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Popup d'erreur */}
      <ErrorModal
        isOpen={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title={t('addIncome.errorTitle', 'Erreur lors de l\'ajout du revenu')}
        message={errorMessage}
        buttonText={t('addIncome.tryAgain', 'Réessayer')}
      />

      {/* Toast de succès (style discret en haut à droite) */}
      <Toast
        isOpen={showToast}
        type="success"
        message={successMsg || t('addIncome.success.added', 'Revenu ajouté avec succès !')}
        duration={3000}
        onClose={() => {
          setShowToast(false);
          // Après la disparition du toast, on finalise le flux
          const parsed = parseAmount(formData.amount);
          if (!isNaN(parsed) && parsed > 0) {
            onIncomeAdded(parsed);
          } else {
            onIncomeAdded(0);
          }
          onClose();
        }}
      />
    </div>
  );
};

export default AddIncomeModal;
