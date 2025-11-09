import React from 'react';
import { useI18n } from '../i18n';

const Modal = ({ isOpen, onClose, title, message, type = 'success', buttonText, onButtonClick }) => {
  const { t } = useI18n();

  if (!isOpen) return null;

  const getModalConfig = () => {
    switch (type) {
      case 'success':
        return {
          icon: (
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ),
          bgColor: 'from-green-500 to-emerald-500',
          buttonColor: 'from-green-500 to-emerald-500',
          buttonHoverColor: 'hover:from-green-600 hover:to-emerald-600',
          ringColor: 'focus:ring-green-500'
        };
      case 'error':
        return {
          icon: (
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
          ),
          bgColor: 'from-red-500 to-pink-500',
          buttonColor: 'from-red-500 to-pink-500',
          buttonHoverColor: 'hover:from-red-600 hover:to-pink-600',
          ringColor: 'focus:ring-red-500'
        };
      case 'info':
        return {
          icon: (
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
          bgColor: 'from-blue-500 to-cyan-500',
          buttonColor: 'from-blue-500 to-cyan-500',
          buttonHoverColor: 'hover:from-blue-600 hover:to-cyan-600',
          ringColor: 'focus:ring-blue-500'
        };
      default:
        return {
          icon: (
            <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ),
          bgColor: 'from-green-500 to-emerald-500',
          buttonColor: 'from-green-500 to-emerald-500',
          buttonHoverColor: 'hover:from-green-600 hover:to-emerald-600',
          ringColor: 'focus:ring-green-500'
        };
    }
  };

  const config = getModalConfig();

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full p-8 transform transition-all duration-300 scale-100">
        {/* Header avec animation */}
        <div className="text-center mb-6">
          <div className={`w-20 h-20 bg-gradient-to-r ${config.bgColor} rounded-full flex items-center justify-center mx-auto mb-6 ${type === 'success' ? 'animate-bounce' : type === 'error' ? 'animate-pulse' : 'animate-pulse'}`}>
            {config.icon}
          </div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            {title}
          </h2>
          <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
            {message}
          </p>
        </div>

        {/* Bouton d'action */}
        <div className="flex justify-center">
          <button
            onClick={onButtonClick || onClose}
            className={`px-8 py-4 bg-gradient-to-r ${config.buttonColor} ${config.buttonHoverColor} text-white font-semibold rounded-xl transform hover:scale-105 transition-all duration-200 shadow-lg hover:shadow-xl focus:outline-none focus:ring-2 ${config.ringColor} focus:ring-offset-2 dark:focus:ring-offset-gray-800`}
          >
            {buttonText || t('common.continue', 'Continuer')}
          </button>
        </div>

        {/* Bouton de fermeture optionnel */}
        {onClose && (
          <div className="mt-4 text-center">
            <button
              onClick={onClose}
              className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 text-sm font-medium transition-colors duration-200"
            >
              {t('common.close', 'Fermer')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default Modal;
