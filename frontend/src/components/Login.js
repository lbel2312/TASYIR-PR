import React, { useState } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { useI18n } from '../i18n';
import LanguageSwitcher from './LanguageSwitcher';
import DarkModeToggle from './DarkModeToggle';

const Login = () => {
    const { t, lang } = useI18n();
    const [formData, setFormData] = useState({ email: '', mot_de_passe: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const navigate = useNavigate();

    // Charger les informations sauvegardées au montage du composant
    React.useEffect(() => {
        const savedEmail = localStorage.getItem('rememberedEmail');
        const savedRememberMe = localStorage.getItem('rememberMe') === 'true';
        
        if (savedEmail && savedRememberMe) {
            setFormData(prev => ({ ...prev, email: savedEmail }));
            setRememberMe(true);
        }
    }, []);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleRememberMeChange = (e) => {
        setRememberMe(e.target.checked);
        
        // Si on décoche "Se souvenir de moi", supprimer les données sauvegardées
        if (!e.target.checked) {
            localStorage.removeItem('rememberedEmail');
            localStorage.removeItem('rememberMe');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const res = await axios.post('http://localhost:5000/api/auth/login', formData);
            const { token, utilisateur } = res.data;
            
            // Stocker les informations de l'utilisateur
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(utilisateur));
            
            // Gérer "Se souvenir de moi"
            if (rememberMe) {
                localStorage.setItem('rememberedEmail', formData.email);
                localStorage.setItem('rememberMe', 'true');
            } else {
                // Si pas coché, supprimer les données sauvegardées
                localStorage.removeItem('rememberedEmail');
                localStorage.removeItem('rememberMe');
            }
            
            // Nettoyer les flags de popup pour éviter les conflits
            sessionStorage.removeItem('isFromRegistration');
            
            // Marquer que c'est un utilisateur existant qui se connecte (pas un nouvel utilisateur)
            sessionStorage.removeItem('isNewUser');
            
            // Réinitialiser le flag du popup quotidien pour la nouvelle session
            sessionStorage.removeItem('dailyPopupShownThisSession');
            
            // Déclencher un événement pour notifier les autres composants
            window.dispatchEvent(new CustomEvent('userLoggedIn', {
                detail: { utilisateur }
            }));
            
            // Rediriger vers le dashboard
            navigate('/dashboard');
        } catch (error) {
            alert(error.response?.data?.message || "Erreur lors de la connexion");
        } finally {
            setIsLoading(false);
        }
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
                                {t('home.title', 'Gérez vos finances avec intelligence')}
                            </p>
                        </div>

                        {/* Features */}
                        <div className="space-y-6">
                            {/* Feature 1 */}
                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-emerald-500 to-green-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('login.left.securityTitle', 'Sécurité garantie')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('login.left.securityDesc', 'Vos données financières sont protégées avec le plus haut niveau de sécurité.')}
                                    </p>
                                </div>
                            </div>

                            {/* Feature 2 */}
                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('login.left.intuitiveTitle', 'Interface intuitive')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('login.left.intuitiveDesc', 'Application simple et ergonomique, conçue pour tous les utilisateurs.')}
                                    </p>
                                </div>
                            </div>

                            {/* Feature 3 */}
                            <div className={`flex items-start space-x-4 group ${lang === 'ar' ? 'flex-row-reverse' : ''}`}>
                                <div className="flex-shrink-0 w-12 h-12 bg-gradient-to-r from-emerald-500 to-green-500 rounded-xl flex items-center justify-center shadow-lg group-hover:shadow-xl transition-all duration-300">
                                    <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                                    </svg>
                                </div>
                                <div className="flex-1 flex flex-col justify-start pt-1">
                                    <h3 className="font-semibold text-gray-900 dark:text-white text-lg mb-1">
                                        {t('login.left.aiTitle', 'IA personnalisée')}
                                    </h3>
                                    <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
                                        {t('login.left.aiDesc', 'Conseils intelligents et notifications pour optimiser votre budget.')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Section droite : Formulaire de connexion */}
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
                         <div className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-3xl p-8 shadow-2xl border border-white/20 dark:border-gray-700/20">
                             <div className="text-center mb-8">
                                 <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                                     {t('login.welcome', 'Bienvenue')}
                                 </h2>
                                 <p className="text-gray-600 dark:text-gray-400">
                                     {t('login.signInToAccount', 'Connectez-vous à votre compte TASYIR')}
                                 </p>
                             </div>

                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div>
                                    <label htmlFor="email" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                        {t('login.email', 'Adresse email')}
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type="email"
                                            id="email"
                                            name="email"
                                            value={formData.email}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-4 py-4 pl-96 bg-white/50 dark:bg-gray-700/50 border-2 border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 group-hover:border-green-300 dark:group-hover:border-green-400 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                                            placeholder="exemple@gmail.com"
                                        />
                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                            <svg className="h-4 w-4 text-green-500 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                                            </svg>
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="mot_de_passe" className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-3">
                                        {t('login.password', 'Mot de passe')}
                                    </label>
                                    <div className="relative group">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            id="mot_de_passe"
                                            name="mot_de_passe"
                                            value={formData.mot_de_passe}
                                            onChange={handleChange}
                                            required
                                            className="w-full px-4 py-4 pl-96 pr-12 bg-white/50 dark:bg-gray-700/50 border-2 border-gray-200 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-300 group-hover:border-green-300 dark:group-hover:border-green-400 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400"
                                            placeholder="••••••••"
                                        />
                                        <div className="absolute inset-y-0 left-0 pl-2 flex items-center pointer-events-none">
                                            <svg className="h-4 w-4 text-green-500 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                            </svg>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute inset-y-0 right-0 pr-4 flex items-center text-green-500 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 transition-colors duration-200"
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
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="flex items-center">
                                        <input
                                            id="remember-me"
                                            name="remember-me"
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={handleRememberMeChange}
                                            className="h-4 w-4 text-green-600 focus:ring-green-500 border-gray-300 dark:border-gray-600 dark:bg-gray-700 rounded"
                                        />
                                        <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700 dark:text-gray-200">
                                            {t('login.rememberMe', 'Se souvenir de moi')}
                                        </label>
                                    </div>
                                    <div className="text-sm">
                                        <a href="#" className="font-medium text-green-600 dark:text-green-400 hover:text-green-500 dark:hover:text-green-300 transition-colors duration-200">
                                            {t('login.forgotPassword', 'Mot de passe oublié ?')}
                                        </a>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={isLoading}
                                    className="w-full bg-gradient-to-r from-green-600 to-blue-600 text-white font-semibold py-4 px-6 rounded-xl hover:from-green-700 hover:to-blue-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg hover:shadow-xl"
                                >
                                    {isLoading ? (
                                        <div className="flex items-center justify-center">
                                            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                            </svg>
                                            {t('login.signingIn', 'Connexion en cours...')}
                                        </div>
                                    ) : (
                                        t('login.signIn', 'Se connecter')
                                    )}
                                </button>

                                <div className="text-center pt-4">
                                    <p className="text-sm text-gray-600 dark:text-gray-300">
                                        {t('login.noAccount', "Vous n'avez pas de compte ?")} 
                                        <Link to="/register" className="font-semibold text-green-600 dark:text-green-400 hover:text-green-500 dark:hover:text-green-300 transition-colors duration-200 ml-1">
                                            {t('login.registerNow', "S'inscrire")}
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
        </div>
    );
};

export default Login;