import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useI18n } from '../i18n';
import ProfileModal from './ProfileModal';

const UserProfile = () => {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('profile');
  const [profileData, setProfileData] = useState({
    firstName: 'fati',
    lastName: 'fatima',
    email: 'testf@gmail.com',
    photo: null
  });
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [createdAt, setCreatedAt] = useState(null);

  // Helper: extract creation date from different possible backend keys
  const extractCreatedAt = (obj) => {
    if (!obj) return null;
    return (
      obj.created_at ||
      obj.createdAt ||
      obj.created ||
      obj.date_creation ||
      obj.createdDate ||
      null
    );
  };
  
  // Validation des critères du mot de passe
  const passwordCriteria = {
    minLength: passwordData.newPassword.length >= 6,
    hasLetterAndNumber: /[a-zA-Z]/.test(passwordData.newPassword) && /[0-9]/.test(passwordData.newPassword),
    hasUppercaseAndSpecial: /[A-Z]/.test(passwordData.newPassword) && /[!@#$%^&*(),.?":{}|<>]/.test(passwordData.newPassword),
    passwordsMatch: passwordData.newPassword === passwordData.confirmPassword && passwordData.confirmPassword.length > 0
  };

  // Calcul du pourcentage de complétion du profil
  const calculateProfileCompletion = () => {
    const criteria = {
      firstName: profileData.firstName && profileData.firstName.length >= 2,
      lastName: profileData.lastName && profileData.lastName.length >= 2,
      email: profileData.email && profileData.email.length > 0,
      photo: profileData.photo && profileData.photo.length > 0
    };

    const completedCriteria = Object.values(criteria).filter(Boolean).length;
    const totalCriteria = Object.keys(criteria).length;
    
    return Math.round((completedCriteria / totalCriteria) * 100);
  };

  const profileCompletionPercentage = calculateProfileCompletion();

  useEffect(() => {
    // Récupérer les informations de l'utilisateur depuis localStorage
    try {
      const userData = JSON.parse(localStorage.getItem('user'));
      setUser(userData);
      if (userData) {
        setProfileData({
          firstName: userData.prenom || 'fati',
          lastName: userData.nom || 'fatima',
          email: userData.email || 'testf@gmail.com',
          photo: userData.photo_profil || null
        });
        // Date de création de compte depuis localStorage si disponible
        const lcCreated = extractCreatedAt(userData);
        setCreatedAt(lcCreated || null);
      }
      
      // Récupérer les données complètes du profil depuis le backend
      fetchProfileData();
    } catch (error) {
      console.error('Erreur lors de la récupération des données utilisateur:', error);
    }
  }, []);

  const fetchProfileData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:5000/api/auth/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.utilisateur) {
        const userData = response.data.utilisateur;
        setProfileData({
          firstName: userData.prenom || 'fati',
          lastName: userData.nom || 'fatima',
          email: userData.email || 'testf@gmail.com',
          photo: userData.photo_profil || null
        });
        // Enregistrer la date de création renvoyée par le backend
        const apiCreated = extractCreatedAt(userData);
        setCreatedAt(apiCreated || null);
        
        // Mettre à jour localStorage avec les données du backend
        try {
          const currentUser = JSON.parse(localStorage.getItem('user'));
          if (currentUser) {
            currentUser.prenom = userData.prenom;
            currentUser.nom = userData.nom;
            currentUser.email = userData.email;
            currentUser.photo_profil = userData.photo_profil;
            const storedCreated = extractCreatedAt(userData);
            if (storedCreated) currentUser.created_at = storedCreated;
            localStorage.setItem('user', JSON.stringify(currentUser));
          }
        } catch (error) {
          console.error('Erreur mise à jour localStorage:', error);
        }
      }
    } catch (error) {
      console.error('Erreur lors de la récupération du profil:', error);
    }
  };

  const handleProfileUpdated = (updatedData) => {
    // Mettre à jour les données utilisateur après modification
    if (updatedData.email) {
      setUser(prev => ({ ...prev, email: updatedData.email }));
      setProfileData(prev => ({ ...prev, email: updatedData.email }));
    }
  };

  const handleInputChange = (field, value) => {
    setProfileData(prev => ({ ...prev, [field]: value }));
  };

  const handlePasswordChange = (field, value) => {
    setPasswordData(prev => ({ ...prev, [field]: value }));
  };

  const handleUpdateProfile = async () => {
    setLoading(true);
    setMessage('');
    setError('');
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put('http://localhost:5000/api/auth/profile', {
        nom: profileData.lastName,
        prenom: profileData.firstName
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMessage('Profil mis à jour avec succès');
      
      // Mettre à jour les données locales avec la photo du backend
      const updatedProfileData = {
        firstName: response.data.utilisateur.prenom,
        lastName: response.data.utilisateur.nom,
        email: response.data.utilisateur.email,
        photo: response.data.utilisateur.photo_profil || profileData.photo // Utiliser la photo du backend ou garder l'existante
      };
      
      setProfileData(updatedProfileData);
      
      // Mettre à jour localStorage pour persister les données
      try {
        const currentUser = JSON.parse(localStorage.getItem('user'));
        if (currentUser) {
          currentUser.nom = response.data.utilisateur.nom;
          currentUser.prenom = response.data.utilisateur.prenom;
          // Préserver la photo de profil si elle existe
          if (response.data.utilisateur.photo_profil) {
            currentUser.photo_profil = response.data.utilisateur.photo_profil;
          }
          localStorage.setItem('user', JSON.stringify(currentUser));
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour de localStorage:', error);
      }
      
      // Déclencher l'événement pour mettre à jour le sidebar
      window.dispatchEvent(new CustomEvent('userProfileUpdated', {
        detail: { 
          nom: response.data.utilisateur.nom,
          prenom: response.data.utilisateur.prenom,
          photo_profil: response.data.utilisateur.photo_profil
        }
      }));
      
      // Faire disparaître le message après 3 secondes
      setTimeout(() => {
        setMessage('');
      }, 3000);
      
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la mise à jour');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdatePassword = async () => {
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setError('Les mots de passe ne correspondent pas');
      return;
    }
    
    if (passwordData.newPassword.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    setLoading(true);
    setMessage('');
    setError('');
    
    try {
      const token = localStorage.getItem('token');
      await axios.put('http://localhost:5000/api/auth/update-password', {
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMessage('Mot de passe mis à jour avec succès');
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      
      // Faire disparaître le message après 3 secondes
      setTimeout(() => {
        setMessage('');
      }, 3000);
      
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la mise à jour du mot de passe');
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    console.log('Fichier sélectionné:', file.name, file.size, file.type);

    // Vérifier la taille du fichier (5MB max)
    if (file.size > 5 * 1024 * 1024) {
      setError('Le fichier est trop volumineux. Taille maximale : 5MB');
      return;
    }

    // Vérifier le type de fichier
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];
    if (!allowedTypes.includes(file.type)) {
      setError('Veuillez sélectionner un fichier JPG, PNG ou GIF valide');
      return;
    }

    setLoading(true);
    setMessage('');
    setError('');

    try {
      // Créer un FormData pour l'upload
      const formData = new FormData();
      formData.append('photo', file);

      const token = localStorage.getItem('token');
      console.log('Token:', token ? 'Présent' : 'Absent');
      
      const response = await axios.put('http://localhost:5000/api/auth/profile/photo', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          // Ne pas définir Content-Type pour multipart/form-data
          // Axios le fait automatiquement avec la boundary
        }
      });

      console.log('Réponse serveur:', response.data);
      setMessage('Photo de profil mise à jour avec succès');
      
      // Mettre à jour la photo dans l'état local
      setProfileData(prev => ({
        ...prev,
        photo: response.data.photo_url
      }));
      
      // Mettre à jour localStorage
      try {
        const currentUser = JSON.parse(localStorage.getItem('user'));
        if (currentUser) {
          currentUser.photo_profil = response.data.photo_url;
          localStorage.setItem('user', JSON.stringify(currentUser));
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour de localStorage:', error);
      }
      
      // Déclencher l'événement pour mettre à jour le sidebar
      window.dispatchEvent(new CustomEvent('userProfileUpdated', {
        detail: { photo_profil: response.data.photo_url }
      }));
      
      // Faire disparaître le message après 3 secondes
      setTimeout(() => {
        setMessage('');
      }, 3000);

    } catch (err) {
      console.error('Erreur upload:', err);
      console.error('Réponse erreur:', err.response?.data);
      console.error('Status:', err.response?.status);
      
      let errorMessage = 'Erreur lors de l\'upload de la photo';
      
      if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 401) {
        errorMessage = 'Vous devez être connecté pour uploader une photo';
      } else if (err.response?.status === 413) {
        errorMessage = 'Le fichier est trop volumineux';
      } else if (err.code === 'NETWORK_ERROR') {
        errorMessage = 'Erreur de connexion au serveur';
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePhoto = async () => {
    if (!profileData.photo) return;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete('http://localhost:5000/api/auth/profile/photo', {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      console.log('Réponse suppression:', response.data);
      setMessage('Photo de profil supprimée avec succès');
      
      // Mettre à jour l'état local
      setProfileData(prev => ({
        ...prev,
        photo: null
      }));

      // Mettre à jour localStorage
      try {
        const currentUser = JSON.parse(localStorage.getItem('user'));
        if (currentUser) {
          currentUser.photo_profil = null;
          localStorage.setItem('user', JSON.stringify(currentUser));
        }
      } catch (error) {
        console.error('Erreur lors de la mise à jour de localStorage:', error);
      }

      // Déclencher l'événement pour mettre à jour le sidebar
      window.dispatchEvent(new CustomEvent('userProfileUpdated', {
        detail: { photo_profil: null }
      }));

      // Faire disparaître le message après 3 secondes
      setTimeout(() => {
        setMessage('');
      }, 3000);

    } catch (err) {
      console.error('Erreur suppression photo:', err);
      
      let errorMessage = 'Erreur lors de la suppression de la photo';
      
      if (err.response?.data?.message) {
        errorMessage = err.response.data.message;
      } else if (err.response?.status === 401) {
        errorMessage = 'Vous devez être connecté pour supprimer la photo';
      } else if (err.code === 'NETWORK_ERROR') {
        errorMessage = 'Erreur de connexion au serveur';
      }
      
      setError(errorMessage);
      setTimeout(() => setError(''), 3000);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400 dark:text-gray-400">{t('profile.loading', 'Chargement...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-blue-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header avec logo TASYIR */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent">
                TASYIR
              </span>
            </div>
            <nav className="flex items-center space-x-2 text-sm">
              <button 
                onClick={() => navigate('/dashboard')}
                className="text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors cursor-pointer"
              >
                Dashboard
              </button>
              <span className="text-gray-400 dark:text-gray-500">›</span>
              <span className="text-purple-600 dark:text-purple-400 font-medium">Mon Profil</span>
            </nav>
          </div>
        </div>

        {/* Profile Header - Réduit */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-4 mb-6">
          <div className="flex items-center justify-between">
            {/* User Info */}
            <div className="flex items-center space-x-4">
              <div className="relative">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center overflow-hidden">
                  {profileData.photo ? (
                    <img 
                      src={`http://localhost:5000${profileData.photo}`} 
                      alt="Photo de profil" 
                      className="w-full h-full object-cover rounded-full"
                      onError={(e) => {
                        console.error('Erreur chargement image:', e);
                        e.target.style.display = 'none';
                        e.target.nextSibling.style.display = 'block';
                      }}
                    />
                  ) : null}
                  <svg 
                    className={`w-6 h-6 text-gray-400 ${profileData.photo ? 'hidden' : ''}`} 
                    fill="currentColor" 
                    viewBox="0 0 20 20"
                  >
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-purple-600 rounded-full flex items-center justify-center">
                  <svg className="w-2 h-2 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                </div>
              </div>
              <div>
                <h1 className="text-lg font-bold text-gray-900 dark:text-white">
                  {profileData.firstName} {profileData.lastName}
                </h1>
                <div className="flex items-center space-x-3 text-sm text-gray-600 dark:text-gray-400">
                  <span>
                    Membre depuis {createdAt ? String(createdAt).split('T')[0].split(' ')[0] : '-'}
                  </span>
                  <div className="flex items-center space-x-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-green-600 font-medium">Compte actif</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Profile Completion - Compact */}
            <div className="text-right">
              <div className="flex flex-col items-end">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Complétion</span>
                <span className="text-sm font-bold bg-gradient-to-r from-green-500 to-blue-500 bg-clip-text text-transparent mb-1">{profileCompletionPercentage}%</span>
                <div className="w-24 bg-gray-200 rounded-full h-1.5">
                  <div 
                    className="bg-gradient-to-r from-green-500 to-blue-500 h-1.5 rounded-full transition-all duration-300" 
                    style={{ width: `${profileCompletionPercentage}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
              {/* Sidebar */}
              <div className="lg:col-span-1">
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                  <h3 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
                    PARAMÈTRES
                  </h3>
                  
                  <nav className="space-y-2">
                    <button
                      onClick={() => setActiveSection('profile')}
                      className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${
                        activeSection === 'profile' 
                          ? 'bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900 dark:to-blue-900 text-gray-800 dark:text-white border border-green-200 dark:border-green-700 shadow-sm' 
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-green-50 hover:to-blue-50 dark:hover:from-green-800 dark:hover:to-blue-800 hover:text-gray-800 dark:hover:text-white'
                      }`}
                    >
                      <div className="relative">
                        <svg className={`w-5 h-5 ${activeSection === 'profile' ? 'text-green-600' : 'text-gray-500'}`} fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                        </svg>
                        {activeSection === 'profile' && (
                          <div className="absolute -top-1 -right-1 w-3 h-3 bg-gradient-to-r from-green-500 to-blue-500 rounded-full"></div>
                        )}
                      </div>
                      <span className="font-medium">Profil</span>
                    </button>

                    <button
                      onClick={() => setActiveSection('password')}
                      className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${
                        activeSection === 'password' 
                          ? 'bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900 dark:to-blue-900 text-gray-800 dark:text-white border border-green-200 dark:border-green-700 shadow-sm' 
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-green-50 hover:to-blue-50 dark:hover:from-green-800 dark:hover:to-blue-800 hover:text-gray-800 dark:hover:text-white'
                      }`}
                    >
                      <svg className={`w-5 h-5 ${activeSection === 'password' ? 'text-green-600' : 'text-gray-500'}`} fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                      </svg>
                      <span className="font-medium">Mot de passe</span>
                    </button>

                    <button
                      onClick={() => setActiveSection('photo')}
                      className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${
                        activeSection === 'photo' 
                          ? 'bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900 dark:to-blue-900 text-gray-800 dark:text-white border border-green-200 dark:border-green-700 shadow-sm' 
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-green-50 hover:to-blue-50 dark:hover:from-green-800 dark:hover:to-blue-800 hover:text-gray-800 dark:hover:text-white'
                      }`}
                    >
                      <svg className={`w-5 h-5 ${activeSection === 'photo' ? 'text-green-600' : 'text-gray-500'}`} fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                      </svg>
                      <span className="font-medium">Photo de profil</span>
                    </button>

                    <button
                      onClick={() => setActiveSection('danger')}
                      className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg text-left transition-all duration-200 ${
                        activeSection === 'danger' 
                          ? 'bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900 dark:to-blue-900 text-gray-800 dark:text-white border border-green-200 dark:border-green-700 shadow-sm' 
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gradient-to-r hover:from-green-50 hover:to-blue-50 dark:hover:from-green-800 dark:hover:to-blue-800 hover:text-gray-800 dark:hover:text-white'
                      }`}
                    >
                      <svg className={`w-5 h-5 ${activeSection === 'danger' ? 'text-green-600' : 'text-gray-500'}`} fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span className="font-medium">Zone de danger</span>
                    </button>
                  </nav>
                </div>
              </div>

              {/* Content */}
              <div className="lg:col-span-3">
            {/* Messages */}
            {message && (
              <div className="mb-6 p-4 bg-green-50 dark:bg-green-900 border border-green-200 dark:border-green-700 rounded-lg">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span className="text-green-700 dark:text-green-200 font-medium">{message}</span>
                </div>
              </div>
            )}
            
            {error && (
              <div className="mb-6 p-4 bg-red-50 dark:bg-red-900 border border-red-200 dark:border-red-700 rounded-lg">
                <div className="flex items-center space-x-2">
                  <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span className="text-red-700 dark:text-red-200 font-medium">{error}</span>
                </div>
              </div>
            )}

            {/* Dynamic Content Based on Active Section */}
            {activeSection === 'profile' && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Informations Personnelles</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Prénom <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={profileData.firstName}
                      onChange={(e) => handleInputChange('firstName', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Nom <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={profileData.lastName}
                      onChange={(e) => handleInputChange('lastName', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                    />
                  </div>
                  
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Email
                    </label>
                    <div className="relative">
                      <input
                        type="email"
                        value={profileData.email}
                        readOnly
                        className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-600 text-gray-500 dark:text-gray-400"
                      />
                      <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                        <svg className="w-5 h-5 text-gray-400" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                    </div>
                    
                    {/* Email Lock Info */}
                    <div className="mt-3 p-4 bg-amber-50 rounded-lg border border-amber-200">
                      <div className="flex items-center space-x-2 mb-3">
                        <svg className="w-5 h-5 text-amber-500" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <span className="text-base font-bold text-amber-800">Email verrouillé</span>
                      </div>
                      <p className="text-sm text-amber-800">
                        L'email ne peut pas être modifié pour des raisons de sécurité.
                      </p>
                    </div>
                  </div>
                </div>
                
                {/* Save Button */}
                <div className="mt-8 flex justify-end">
                  <button
                    onClick={handleUpdateProfile}
                    disabled={loading}
                    className="px-6 py-3 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium disabled:opacity-50 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                  >
                    {loading ? 'Enregistrement...' : 'Enregistrer les modifications'}
                  </button>
                </div>
              </div>
            )}

            {activeSection === 'password' && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6 text-center">Changer le mot de passe</h2>
                
                <div className="max-w-md mx-auto space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Mot de passe actuel <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      value={passwordData.currentPassword}
                      onChange={(e) => handlePasswordChange('currentPassword', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      placeholder="Entrez votre mot de passe actuel"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Nouveau mot de passe <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      value={passwordData.newPassword}
                      onChange={(e) => handlePasswordChange('newPassword', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      placeholder="Entrez votre nouveau mot de passe"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      Confirmer le nouveau mot de passe <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="password"
                      value={passwordData.confirmPassword}
                      onChange={(e) => handlePasswordChange('confirmPassword', e.target.value)}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      placeholder="Confirmez votre nouveau mot de passe"
                    />
                  </div>
                  
                  <div className="bg-yellow-50 dark:bg-yellow-900 border border-yellow-200 dark:border-yellow-700 rounded-lg p-4">
                    <div className="flex items-start space-x-2">
                      <svg className="w-5 h-5 text-yellow-500 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div>
                        <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">Exigences du mot de passe :</p>
                        <ul className="text-sm mt-1 space-y-1">
                          <li className={`flex items-center space-x-2 ${passwordCriteria.minLength ? 'text-green-600' : 'text-yellow-700 dark:text-yellow-200'}`}>
                            {passwordCriteria.minLength ? (
                              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <span>•</span>
                            )}
                            <span>Au moins 6 caractères</span>
                          </li>
                          <li className={`flex items-center space-x-2 ${passwordCriteria.hasLetterAndNumber ? 'text-green-600' : 'text-yellow-700 dark:text-yellow-200'}`}>
                            {passwordCriteria.hasLetterAndNumber ? (
                              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <span>•</span>
                            )}
                            <span>Mélange de lettres et de chiffres recommandé</span>
                          </li>
                          <li className={`flex items-center space-x-2 ${passwordCriteria.hasUppercaseAndSpecial ? 'text-green-600' : 'text-yellow-700 dark:text-yellow-200'}`}>
                            {passwordCriteria.hasUppercaseAndSpecial ? (
                              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <span>•</span>
                            )}
                            <span>Majuscules et caractères spéciaux</span>
                          </li>
                          <li className={`flex items-center space-x-2 ${passwordCriteria.passwordsMatch ? 'text-green-600' : 'text-yellow-700 dark:text-yellow-200'}`}>
                            {passwordCriteria.passwordsMatch ? (
                              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                              </svg>
                            ) : (
                              <span>•</span>
                            )}
                            <span>Les mots de passe correspondent</span>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex justify-center">
                    <button 
                      onClick={handleUpdatePassword}
                      disabled={loading}
                      className="px-8 py-3 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 font-medium disabled:opacity-50 shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                    >
                      {loading ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'photo' && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4 text-center">Photo de profil</h2>
                
                <div className="max-w-lg mx-auto">
                  {/* Photo actuelle */}
                  <div className="flex items-center space-x-6 mb-6">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                      {profileData.photo ? (
                        <img 
                          src={`http://localhost:5000${profileData.photo}`} 
                          alt="Photo de profil" 
                          className="w-full h-full object-cover rounded-full"
                          onError={(e) => {
                            console.error('Erreur chargement image:', e);
                            e.target.style.display = 'none';
                            e.target.nextSibling.style.display = 'block';
                          }}
                        />
                      ) : null}
                      <svg 
                        className={`w-8 h-8 text-gray-400 ${profileData.photo ? 'hidden' : ''}`} 
                        fill="currentColor" 
                        viewBox="0 0 20 20"
                      >
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-sm font-medium text-gray-900">
                        {profileData.photo ? 'Photo de profil actuelle' : 'Aucune photo de profil'}
                      </h3>
                    </div>
                  </div>
                  
                  {/* Zone d'upload */}
                  <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 mb-4 hover:border-purple-300 transition-colors">
                    <div className="text-center">
                      <svg className="w-8 h-8 text-gray-400 mx-auto mb-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4l4-8 3 6 2-4 3 6z" clipRule="evenodd" />
                      </svg>
                      <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">Déposez une image ici</p>
                      <p className="text-xs text-gray-500 mb-3">ou</p>
                      <input
                        type="file"
                        id="profile-photo-upload"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handlePhotoUpload(e)}
                      />
                      <label
                        htmlFor="profile-photo-upload"
                        className="inline-block px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white text-sm rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 cursor-pointer shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                      >
                        Parcourir les fichiers
                      </label>
                      <p className="text-xs text-blue-400 mt-2">JPG, PNG, GIF (max 5MB)</p>
                    </div>
                  </div>
                  
                  {/* Bouton de suppression */}
                  {profileData.photo && (
                    <div className="text-center">
                      <button
                        onClick={handleDeletePhoto}
                        disabled={loading}
                        className="px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white text-sm rounded-lg hover:from-green-600 hover:to-blue-600 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 mx-auto shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                      >
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9zM4 5a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1zM6 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8zm4 0a1 1 0 012 0v6a1 1 0 11-2 0V8z" clipRule="evenodd" />
                        </svg>
                        <span>Supprimer la photo</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeSection === 'danger' && (
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-6">Zone de danger</h2>
                
                <div className="space-y-6">
                  <div className="border border-red-200 dark:border-red-700 rounded-lg p-6">
                    <div className="flex items-start space-x-3">
                      <svg className="w-6 h-6 text-red-500 mt-1" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-red-800 dark:text-red-200 mb-2">Supprimer le compte</h3>
                        <p className="text-red-700 dark:text-red-200 mb-4">
                          Une fois que vous supprimez votre compte, il n'y a pas de retour en arrière. 
                          Veuillez être certain.
                        </p>
                        <button className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                          Supprimer mon compte
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onProfileUpdated={handleProfileUpdated}
      />
    </div>
  );
};

export default UserProfile;
