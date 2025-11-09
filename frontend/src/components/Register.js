import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import LanguageSwitcher from './LanguageSwitcher';
import SuccessModal from './SuccessModal';
import ErrorModal from './ErrorModal';
import DarkModeToggle from './DarkModeToggle';

const Register = () => {
    const { t, lang } = useI18n();
    const [formData, setFormData] = useState({ nom: '', prenom: '', email: '', mot_de_passe: '', confirmation_mot_de_passe: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [errors, setErrors] = useState({});
    const navigate = useNavigate();

    // Fonction de validation pour les noms (lettres, espaces, tirets et apostrophes uniquement)
    const validateName = (value) => {
        // Regex pour permettre uniquement les lettres, espaces, tirets et apostrophes
        const nameRegex = /^[a-zA-ZÀ-ÿ\s\-']+$/;
        return nameRegex.test(value);
    };

    // Fonction de validation pour l'email
    const validateEmail = (email) => {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    };

    // Fonction de validation pour le mot de passe
    const validatePassword = (password) => {
        const minLength = 12;
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumbers = /\d/.test(password);
        const hasSpecialChar = /[@#%&!]/.test(password);
        const hasMinLength = password.length >= minLength;

        return {
            isValid: hasUpperCase && hasLowerCase && hasNumbers && hasSpecialChar && hasMinLength,
            hasUpperCase,
            hasLowerCase,
            hasNumbers,
            hasSpecialChar,
            hasMinLength
        };
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        
        // Validation spéciale pour nom et prénom
        if (name === 'nom' || name === 'prenom') {
            // Si la valeur contient des caractères non autorisés, on ne met pas à jour
            if (value === '' || validateName(value)) {
                setFormData({ ...formData, [name]: value });
                // Effacer l'erreur si elle existe
                if (errors[name]) {
                    setErrors({ ...errors, [name]: '' });
                }
            } else {
                // Afficher un message d'erreur
                setErrors({ 
                    ...errors, 
                    [name]: 'Seules les lettres, espaces, tirets et apostrophes sont autorisés' 
                });
            }
        } else if (name === 'email') {
            // Validation de l'email en temps réel
            setFormData({ ...formData, [name]: value });
            if (value && !validateEmail(value)) {
                setErrors({ ...errors, [name]: 'Format d\'email invalide' });
            } else {
                setErrors({ ...errors, [name]: '' });
            }
        } else if (name === 'mot_de_passe') {
            // Validation du mot de passe en temps réel
            setFormData({ ...formData, [name]: value });
            const passwordValidation = validatePassword(value);
            if (value && !passwordValidation.isValid) {
                setErrors({ ...errors, [name]: passwordValidation });
            } else {
                setErrors({ ...errors, [name]: '' });
            }
            
            // Vérifier aussi la confirmation si elle existe
            if (formData.confirmation_mot_de_passe && formData.confirmation_mot_de_passe !== value) {
                setErrors({ ...errors, confirmation_mot_de_passe: 'Les mots de passe ne correspondent pas' });
            } else if (formData.confirmation_mot_de_passe && formData.confirmation_mot_de_passe === value) {
                setErrors({ ...errors, confirmation_mot_de_passe: '' });
            }
        } else if (name === 'confirmation_mot_de_passe') {
            // Validation de la confirmation de mot de passe
            setFormData({ ...formData, [name]: value });
            if (value && formData.mot_de_passe && value !== formData.mot_de_passe) {
                setErrors({ ...errors, [name]: 'Les mots de passe ne correspondent pas' });
            } else {
                setErrors({ ...errors, [name]: '' });
            }
        } else {
            // Pour les autres champs, pas de validation spéciale
            setFormData({ ...formData, [name]: value });
            if (errors[name]) {
                setErrors({ ...errors, [name]: '' });
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validation avant soumission
        const newErrors = {};
        if (!validateName(formData.nom)) {
            newErrors.nom = 'Le nom ne peut contenir que des lettres, espaces, tirets et apostrophes';
        }
        if (!validateName(formData.prenom)) {
            newErrors.prenom = 'Le prénom ne peut contenir que des lettres, espaces, tirets et apostrophes';
        }
        if (!validateEmail(formData.email)) {
            newErrors.email = 'Format d\'email invalide';
        }
        
        const passwordValidation = validatePassword(formData.mot_de_passe);
        if (!passwordValidation.isValid) {
            newErrors.mot_de_passe = passwordValidation;
        }
        
        // Validation de la confirmation de mot de passe
        if (formData.mot_de_passe !== formData.confirmation_mot_de_passe) {
            newErrors.confirmation_mot_de_passe = 'Les mots de passe ne correspondent pas';
        }
        
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }
        
        setIsLoading(true);
        try {
            const response = await axios.post('http://localhost:5000/api/auth/register', formData);
            const { token, utilisateur } = response.data;
            
            // Stocker le token et les données utilisateur
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(utilisateur));
            
            // Déclencher un événement pour notifier les autres composants
            window.dispatchEvent(new CustomEvent('userLoggedIn', {
                detail: { utilisateur }
            }));
            
            // Afficher la popup de succès au lieu de l'alerte
            setShowSuccessModal(true);
            
            // Nettoyer les flags de popup pour éviter les conflits
            sessionStorage.removeItem('isFromLogin');
            sessionStorage.removeItem('dailyPopupShown');
            sessionStorage.removeItem('lastDailyPopupDate');
            
            // Réinitialiser le flag du popup quotidien pour la nouvelle session
            sessionStorage.removeItem('dailyPopupShownThisSession');
            
            // Marquer que l'utilisateur vient de s'inscrire
            sessionStorage.setItem('isFromRegistration', 'true');

        } catch (error) {
            const msg = error.response?.data?.message || error.response?.data?.error || error.message || "Erreur lors de l'inscription";
            setErrorMessage(msg);
            setShowErrorModal(true);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSuccessModalClose = () => {
        setShowSuccessModal(false);
        // Rediriger vers le questionnaire après fermeture de la popup
        navigate('/questionnaire');
    };

    const handleErrorModalClose = () => {
        setShowErrorModal(false);
        setErrorMessage('');
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 relative overflow-hidden">
            {/* Background animated elements */}
            <div className="absolute inset-0 overflow-hidden">
                <div className="absolute -top-40 -right-40 w-80 h-80 bg-gradient-to-br from-green-400 to-blue-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob"></div>
                <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-gradient-to-br from-blue-400 to-indigo-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-2000"></div>
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-gradient-to-br from-emerald-400 to-green-400 rounded-full mix-blend-multiply filter blur-xl opacity-70 animate-blob animation-delay-4000"></div>
            </div>

            <div className="relative z-10 flex flex-col lg:flex-row min-h-screen">
                {/* Section gauche : Branding et informations */}
                <div className="lg:w-1/2 p-8 lg:p-12 flex flex-col justify-center items-center text-center" dir="ltr" style={{ margin: '0 auto' }}>
                    <div className="max-w-md">
                        {/* Titre */}
                        <div className="mb-8">
                            <h1 className="text-4xl lg:text-5xl font-bold text-green-600 dark:text-green-600 mb-4">
                                TASYIR
                            </h1>
                            <p className="text-xl text-gray-700 dark:text-gray-200 leading-relaxed">
                                {t('register.joinRevolution', 'Rejoignez la révolution financière marocaine')}
                            </p>
                        </div>

                        {/* Features */}
                        <div className="space-y-6">
                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-emerald-500 to-green-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('register.intelligentManagement', 'Gestion intelligente')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('register.aiIntegrated', 'IA intégrée pour optimiser vos finances')}
                                    </p>
                                </div>
                            </div>

                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('register.maximumSecurity', 'Sécurité maximale')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('register.dataProtection', 'Protection de vos données financières')}
                                    </p>
                                </div>
                            </div>

                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('register.advancedAnalytics', 'Analyses avancées')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('register.detailedReports', 'Rapports détaillés et insights personnalisés')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Section droite : Formulaire d'inscription */}
                <div className="lg:w-1/2 p-8 lg:p-12 flex flex-col justify-center items-center">
                    <div className="w-full max-w-md">
                        {/* Header avec Language Switcher et Dark Mode */}
                        <div className="flex items-center justify-between mb-8">
                            <div />
                            <div className="flex items-center space-x-3 nav-actions">
                                <DarkModeToggle />
                                <LanguageSwitcher />
                            </div>
                        </div>

                        {/* Formulaire */}
                        <div className="bg-white/80 dark:bg-gray-800/90 backdrop-blur-sm rounded-3xl p-8 shadow-2xl border border-white/20 dark:border-gray-700/50">
                            <div className="text-center mb-8">
                                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                                    {t('register.createAccount', 'Créer un compte')}
                                </h2>
                                <p className="text-gray-600 dark:text-gray-300">
                                    {t('register.startJourney', 'Commencez votre voyage vers la liberté financière')}
                                </p>
                            </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="nom" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                            {t('register.nom', 'Nom')}
                                        </label>
                                        <input
                                            type="text"
                                            id="nom"
                                            name="nom"
                                            value={formData.nom}
                                            onChange={handleChange}
                                            required
                                            className={`w-full px-4 py-4 bg-white/50 dark:bg-gray-700/50 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 dark:text-white dark:placeholder-gray-400 ${
                                                errors.nom 
                                                    ? 'border-red-500 focus:ring-red-500' 
                                                    : 'border-gray-200 dark:border-gray-600 hover:border-green-300 dark:hover:border-green-400'
                                            }`}
                                            placeholder={t('register.nom', 'Votre nom')}
                                        />
                                        {errors.nom && <p className="text-red-500 text-xs mt-1">{errors.nom}</p>}
                                    </div>

                                    <div>
                                        <label htmlFor="prenom" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                            {t('register.prenom', 'Prénom')}
                                        </label>
                                        <input
                                            type="text"
                                            id="prenom"
                                            name="prenom"
                                            value={formData.prenom}
                                            onChange={handleChange}
                                            required
                                            className={`w-full px-4 py-4 bg-white/50 dark:bg-gray-700/50 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 dark:text-white dark:placeholder-gray-400 ${
                                                errors.prenom 
                                                    ? 'border-red-500 focus:ring-red-500' 
                                                    : 'border-gray-200 dark:border-gray-600 hover:border-green-300 dark:hover:border-green-400'
                                            }`}
                                            placeholder={t('register.prenom', 'Votre prénom')}
                                        />
                                        {errors.prenom && <p className="text-red-500 text-xs mt-1">{errors.prenom}</p>}
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="email" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                        {t('register.email', 'Adresse email')}
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type="email"
                                            id="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            required
                                            className={`w-full px-4 py-4 pl-44 bg-white/50 dark:bg-gray-700/50 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 group-hover:border-green-300 dark:hover:border-green-400 dark:text-white dark:placeholder-gray-400 ${
                                                errors.email 
                                                    ? 'border-red-500 focus:ring-red-500' 
                                                    : 'border-gray-200 dark:border-gray-600'
                                            }`}
                                            placeholder="exemple@gmail.com"
                                        />
                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                            <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                                            </svg>
                                        </div>
                                    </div>
                                    {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email}</p>}
                                </div>

                                <div>
                                    <label htmlFor="mot_de_passe" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                        {t('register.password', 'Mot de passe')}
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            id="mot_de_passe"
                                            name="mot_de_passe"
                                            value={formData.mot_de_passe}
                                            onChange={handleChange}
                                            required
                                            className={`w-full px-4 py-4 pl-20 pr-12 bg-white/50 dark:bg-gray-700/50 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 dark:text-white dark:placeholder-gray-400 ${
                                                errors.mot_de_passe 
                                                    ? 'border-red-500 focus:ring-red-500' 
                                                    : 'border-gray-200 dark:border-gray-600 group-hover:border-green-300 dark:hover:border-green-400'
                                            }`}
                                            placeholder="••••••••"
                                        />
                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                            <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                            </svg>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-green-500 hover:text-green-700 transition-colors duration-200"
                                        >
                                            {showPassword ? (
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                                                </svg>
                                            ) : (
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                    {errors.mot_de_passe && typeof errors.mot_de_passe === 'object' && (
                                        <div className="mt-2 space-y-1">
                                            <p className="text-red-500 text-xs font-semibold">Le mot de passe doit respecter les critères suivants :</p>
                                            <ul className="text-xs space-y-1">
                                                <li className={`flex items-center ${errors.mot_de_passe.hasMinLength ? 'text-green-600' : 'text-red-500'}`}>
                                                    <span className="mr-2">{errors.mot_de_passe.hasMinLength ? '✓' : '✗'}</span>
                                                    Au moins 12 caractères
                                                </li>
                                                <li className={`flex items-center ${errors.mot_de_passe.hasUpperCase ? 'text-green-600' : 'text-red-500'}`}>
                                                    <span className="mr-2">{errors.mot_de_passe.hasUpperCase ? '✓' : '✗'}</span>
                                                    Au moins une lettre majuscule (A-Z)
                                                </li>
                                                <li className={`flex items-center ${errors.mot_de_passe.hasLowerCase ? 'text-green-600' : 'text-red-500'}`}>
                                                    <span className="mr-2">{errors.mot_de_passe.hasLowerCase ? '✓' : '✗'}</span>
                                                    Au moins une lettre minuscule (a-z)
                                                </li>
                                                <li className={`flex items-center ${errors.mot_de_passe.hasNumbers ? 'text-green-600' : 'text-red-500'}`}>
                                                    <span className="mr-2">{errors.mot_de_passe.hasNumbers ? '✓' : '✗'}</span>
                                                    Au moins un chiffre (0-9)
                                                </li>
                                                <li className={`flex items-center ${errors.mot_de_passe.hasSpecialChar ? 'text-green-600' : 'text-red-500'}`}>
                                                    <span className="mr-2">{errors.mot_de_passe.hasSpecialChar ? '✓' : '✗'}</span>
                                                    Au moins un caractère spécial (@, #, %, &, !)
                                                </li>
                                            </ul>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="confirmation_mot_de_passe" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                        {t('register.confirmPassword', 'Confirmer le mot de passe')}
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type={showConfirmPassword ? "text" : "password"}
                                            id="confirmation_mot_de_passe"
                                            name="confirmation_mot_de_passe"
                                            value={formData.confirmation_mot_de_passe}
                                            onChange={handleChange}
                                            required
                                            className={`w-full px-4 py-4 pl-20 pr-12 bg-white/50 dark:bg-gray-700/50 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 dark:text-white dark:placeholder-gray-400 ${
                                                errors.confirmation_mot_de_passe 
                                                    ? 'border-red-500 focus:ring-red-500' 
                                                    : 'border-gray-200 dark:border-gray-600 group-hover:border-green-300 dark:hover:border-green-400'
                                            }`}
                                            placeholder="••••••••"
                                        />
                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                            <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                            </svg>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-green-500 hover:text-green-700 transition-colors duration-200"
                                        >
                                            {showConfirmPassword ? (
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L3 3m6.878 6.878L21 21" />
                                                </svg>
                                            ) : (
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                    {errors.confirmation_mot_de_passe && <p className="text-red-500 text-xs mt-1">{errors.confirmation_mot_de_passe}</p>}
                                </div>

                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full bg-gradient-to-r from-green-600 to-blue-600 text-white font-semibold py-4 px-6 rounded-xl hover:from-green-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg hover:shadow-xl"
                                >
                                    {isLoading ? (
                                        <div className="flex items-center justify-center">
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            {t('register.creating', 'Création en cours...')}
                                        </div>
                                    ) : (
                                        t('register.createButton', 'Créer mon compte')
                                    )}
                                </button>

                                <div className="text-center pt-4">
                                    <p className="text-sm text-gray-600 dark:text-gray-300">
                                        {t('register.haveAccount', 'Déjà un compte ?')} 
                                        <Link to="/login" className="font-semibold text-green-600 hover:text-green-500 dark:text-green-400 dark:hover:text-green-300 transition-colors duration-200 ml-1">
                                            {t('register.signIn', 'Se connecter')}
                                        </Link>
                                    </p>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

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

            {/* Popup de succès */}
            <SuccessModal
                isOpen={showSuccessModal}
                onClose={handleSuccessModalClose}
                title={t('register.successTitle', 'Inscription réussie !')}
                message={t('register.successMessage', 'Vous allez maintenant remplir le questionnaire.')}
                buttonText={t('register.startQuestionnaire', 'Commencer le questionnaire')}
                onButtonClick={handleSuccessModalClose}
            />

            {/* Popup d'erreur */}
            <ErrorModal
                isOpen={showErrorModal}
                onClose={handleErrorModalClose}
                title={t('register.errorTitle', 'Erreur lors de l\'inscription')}
                message={errorMessage}
                buttonText={t('register.tryAgain', 'Réessayer')}
            />
        </div>
    );
};

export default Register;