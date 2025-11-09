import React, { useState } from 'react';
import axios from 'axios';
import { useI18n } from '../i18n';

const ProfileModal = ({ isOpen, onClose, onProfileUpdated }) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState('email'); // 'email' | 'password'
  const [email, setEmail] = useState(() => {
    try {
      const u = JSON.parse(localStorage.getItem('user'));
      return u?.email || '';
    } catch { return ''; }
  });
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleUpdateEmail = async (e) => {
    e.preventDefault();
    setMessage(''); setError(''); setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put('http://localhost:5000/api/auth/update-email', { email }, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
      });
      setMessage(res.data?.message || t('profile.emailUpdated', 'Email mis à jour avec succès'));
      // Mettre à jour localStorage
      try {
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          user.email = email;
          localStorage.setItem('user', JSON.stringify(user));
        }
      } catch {}
      if (onProfileUpdated) onProfileUpdated({ email });
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Erreur';
      setError(msg);
    } finally { setLoading(false); }
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setMessage(''); setError('');
    if (!currentPassword || !newPassword) {
      setError(t('profile.passwordRequired', 'Veuillez remplir les champs requis'));
      return;
    }
    if (newPassword.length < 6) {
      setError(t('profile.passwordTooShort', 'Le nouveau mot de passe doit contenir au moins 6 caractères'));
      return;
    }
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.put('http://localhost:5000/api/auth/update-password', {
        current_password: currentPassword,
        new_password: newPassword,
      }, { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
      setMessage(res.data?.message || t('profile.passwordUpdated', 'Mot de passe mis à jour avec succès'));
      setCurrentPassword('');
      setNewPassword('');
      if (onProfileUpdated) onProfileUpdated({ passwordChanged: true });
    } catch (err) {
      const msg = err?.response?.data?.message || err.message || 'Erreur';
      setError(msg);
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">{t('profile.title', 'Mon profil')}</h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 dark:text-gray-300">✕</button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4 flex space-x-2">
          <button
            className={`px-3 py-2 rounded-lg text-sm font-medium ${activeTab==='email' ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 dark:text-gray-200'}`}
            onClick={() => setActiveTab('email')}
          >{t('profile.tabEmail', 'Changer l\'email')}</button>
          <button
            className={`px-3 py-2 rounded-lg text-sm font-medium ${activeTab==='password' ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-700 dark:text-gray-200'}`}
            onClick={() => setActiveTab('password')}
          >{t('profile.tabPassword', 'Changer le mot de passe')}</button>
        </div>

        {/* Content */}
        <div className="px-6 py-4 space-y-4">
          {message && (
            <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{message}</div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
          )}

          {activeTab === 'email' ? (
            <form onSubmit={handleUpdateEmail} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('profile.newEmail', 'Nouvel email')}</label>
                <input
                  type="email"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border">{t('profile.cancel', 'Annuler')}</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white disabled:opacity-50">{loading ? t('profile.saving', 'Enregistrement...') : t('profile.save', 'Enregistrer')}</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('profile.currentPassword', 'Mot de passe actuel')}</label>
                <input
                  type="password"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('profile.newPassword', 'Nouveau mot de passe')}</label>
                <input
                  type="password"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border">{t('profile.cancel', 'Annuler')}</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white disabled:opacity-50">{loading ? t('profile.saving', 'Enregistrement...') : t('profile.save', 'Enregistrer')}</button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProfileModal;
