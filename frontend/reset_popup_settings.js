// Script pour réinitialiser les paramètres de la popup quotidienne
// À exécuter dans la console du navigateur

console.log('🔄 Réinitialisation des paramètres de la popup quotidienne...');

// Supprimer les données de session et localStorage liées à la popup
sessionStorage.removeItem('lastDailyPopupDate');
sessionStorage.removeItem('isFromRegistration');
sessionStorage.removeItem('welcomePopupShown');

localStorage.removeItem('hasLoggedInBefore');
localStorage.removeItem('connectionCount');

console.log('✅ Paramètres de la popup réinitialisés !');
console.log('💡 La popup quotidienne ne s\'affichera plus lors de la prochaine connexion.');

// Optionnel : recharger la page pour appliquer les changements
if (confirm('Voulez-vous recharger la page pour appliquer les changements ?')) {
  window.location.reload();
}
