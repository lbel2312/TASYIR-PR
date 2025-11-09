import React from 'react';
import { useI18n } from '../i18n';

const WelcomePopup = ({ isOpen, onClose, userName }) => {
  const { t, lang } = useI18n();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
        {/* Header avec gradient */}
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 p-6 text-white text-center">
          <div className="w-16 h-16 bg-white bg-opacity-20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold mb-2">
            {lang === 'ar' ? 'مرحباً بك في تاسير' : 'Bienvenue sur TASYIR'}
          </h2>
          <p className="text-purple-100">
            {lang === 'ar' ? 'حلول مالية ذكية للمغرب' : 'Solutions financières intelligentes pour le Maroc'}
          </p>
        </div>

        {/* Contenu */}
        <div className="p-6">
          <div className="text-center mb-6">
            <p className="text-gray-700 mb-4">
              {lang === 'ar' 
                ? `مرحباً ${userName || 'عزيزي المستخدم'} ! 🎉`
                : `Bonjour ${userName || 'cher utilisateur'} ! 🎉`
              }
            </p>
            <p className="text-gray-600 text-sm leading-relaxed">
              {lang === 'ar' 
                ? 'نحن متحمسون لمساعدتك في تحقيق أهدافك المالية. دعنا نبدأ رحلتك نحو الحرية المالية مع تاسير!'
                : 'Nous sommes ravis de vous aider à atteindre vos objectifs financiers. Commençons votre voyage vers la liberté financière avec TASYIR !'
              }
            </p>
          </div>

          {/* Fonctionnalités clés */}
          <div className="space-y-3 mb-6">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">
                {lang === 'ar' ? 'إدارة ذكية للميزانية' : 'Gestion intelligente du budget'}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">
                {lang === 'ar' ? 'نصائح ذكية من الذكاء الاصطناعي' : 'Conseils intelligents par IA'}
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <span className="text-sm text-gray-700">
                {lang === 'ar' ? 'تحليلات مفصلة وتقارير' : 'Analyses détaillées et rapports'}
              </span>
            </div>
          </div>

          {/* Bouton */}
          <button
            onClick={onClose}
            className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold py-3 px-6 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all duration-200 transform hover:scale-105 shadow-lg"
          >
            {lang === 'ar' ? 'ابدأ الآن' : 'Commencer maintenant'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WelcomePopup;
