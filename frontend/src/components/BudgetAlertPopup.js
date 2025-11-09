import React from 'react';
import { useI18n } from '../i18n';

const BudgetAlertPopup = ({ isOpen, onClose, budgetData }) => {
  const { t, lang } = useI18n();

  if (!isOpen || !budgetData) return null;

  const { categoryName, budgetAmount, spentAmount, newExpenseAmount, remainingAfter } = budgetData;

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
      autres: '🧩'
    };
    return icons[category] || '💰';
  };

  return (
    <div className="popup-container fixed inset-0 z-[10000] bg-black/50 flex items-center justify-center p-4">
      <div className="popup-content bg-white rounded-2xl shadow-2xl w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-semibold text-gray-900">
                {lang === 'ar' ? 'تنبيه الميزانية' : 'Alerte Budget'}
              </h3>
              <p className="text-xs text-gray-600">
                {lang === 'ar' ? 'تجاوز الميزانية المحددة' : 'Dépassement de budget'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-4">
          {/* Icon et message principal */}
          <div className="text-center mb-4">
            <div className="w-16 h-16 bg-gradient-to-br from-orange-100 to-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <svg className="w-8 h-8 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <h4 className="text-lg font-semibold text-gray-900 mb-2">
              {lang === 'ar' ? '⚠️ تجاوز الميزانية!' : '⚠️ Budget dépassé!'}
            </h4>
            <p className="text-sm text-gray-600 leading-relaxed">
              {lang === 'ar' 
                ? `ستتجاوز ميزانية ${categoryName} بعد هذه المصروف.`
                : `Vous allez dépasser le budget ${categoryName} après cette dépense.`
              }
            </p>
          </div>

          {/* Détails du budget */}
          <div className="bg-gradient-to-r from-orange-50 to-red-50 rounded-lg border border-orange-200 p-4 mb-4">
            <h5 className="font-medium text-orange-900 mb-3 text-sm flex items-center">
              <span className="mr-2">{getCategoryIcon(budgetData.category)}</span>
              {lang === 'ar' ? 'تفاصيل الميزانية' : 'Détails du budget'}
            </h5>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-orange-700">{lang === 'ar' ? 'الميزانية المحددة:' : 'Budget défini:'}</span>
                <span className="text-orange-900 font-medium">{formatCurrency(budgetAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-orange-700">{lang === 'ar' ? 'تم صرفه:' : 'Déjà dépensé:'}</span>
                <span className="text-orange-900 font-medium">{formatCurrency(spentAmount)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-orange-700">{lang === 'ar' ? 'المصروف الجديد:' : 'Nouvelle dépense:'}</span>
                <span className="text-orange-900 font-medium">+ {formatCurrency(newExpenseAmount)}</span>
              </div>
              <hr className="border-orange-200" />
              <div className="flex items-center justify-between text-sm">
                <span className="text-orange-700 font-medium">{lang === 'ar' ? 'المتبقي بعد المصروف:' : 'Reste après dépense:'}</span>
                <span className="text-red-600 font-bold text-lg">{formatCurrency(remainingAfter)}</span>
              </div>
            </div>
          </div>

          {/* Message de conseil */}
          <div className="bg-blue-50 rounded-lg border border-blue-200 p-3 mb-4">
            <div className="flex items-start space-x-2">
              <div className="flex-shrink-0">
                <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div>
                <h6 className="text-sm font-medium text-blue-900 mb-1">
                  {lang === 'ar' ? '💡 نصيحة' : '💡 Conseil'}
                </h6>
                <p className="text-xs text-blue-800 leading-relaxed">
                  {lang === 'ar' 
                    ? 'راجع ميزانيتك أو فكر في تقليل هذا المصروف لتجنب الديون.'
                    : 'Réévaluez votre budget ou envisagez de réduire cette dépense pour éviter les dettes.'
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Boutons d'action */}
          <div className="flex space-x-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors font-medium text-sm"
            >
              {lang === 'ar' ? 'فهمت' : 'J\'ai compris'}
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors font-medium text-sm"
            >
              {lang === 'ar' ? 'إغلاق' : 'Fermer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BudgetAlertPopup;
