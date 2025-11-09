/**
 * Script de diagnostic pour le chatbot
 * Utilisation: node debug_chatbot.js
 */

require('dotenv').config();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

console.log('🔍 DIAGNOSTIC COMPLET DU CHATBOT\n');
console.log('='.repeat(70));

// 1. Vérifier les clés API
console.log('\n1️⃣ VÉRIFICATION DES CLÉS API:');
console.log('  - OPENAI_API_KEY:', OPENAI_API_KEY ? '✅ Configuré (' + OPENAI_API_KEY.substring(0, 7) + '...)' : '❌ NON CONFIGURÉ');
console.log('  - GOOGLE_API_KEY:', GOOGLE_API_KEY ? '✅ Configuré (' + GOOGLE_API_KEY.substring(0, 7) + '...)' : '❌ NON CONFIGURÉ');

if (!OPENAI_API_KEY && !GOOGLE_API_KEY) {
  console.log('\n  ⚠️  PROBLÈME CRITIQUE: Aucune API IA n\'est configurée!');
  console.log('     Le chatbot ne pourra pas fonctionner correctement.');
}

// 2. Tester la détection des demandes de conseils
console.log('\n2️⃣ TEST DE DÉTECTION DES DEMANDES DE CONSEILS:');
const testMessages = [
  'donne moi des conseilles sur mes dépenses',
  'vous pouvez identifier les catégories de dépenses les plus coûteuse',
  'conseils financiers',
  'total dépenses'
];

const advicePattern = /(conseil|conseils|conseilles|conseiller|conseillé|conseillée|suggestion|suggestions|recommandation|recommandations|astuce|astuces|comment|faire|mieux|améliorer|optimiser|réduire|gérer|gestion|stratégie|plan|aide|guide|identifier|analyser|analyse)/i;

testMessages.forEach(msg => {
  const detected = advicePattern.test(msg);
  console.log(`  - "${msg}" → ${detected ? '✅ Détecté comme demande de conseils' : '❌ NON détecté'}`);
});

// 3. Vérifier les dépendances
console.log('\n3️⃣ VÉRIFICATION DES DÉPENDANCES:');
try {
  const axios = require('axios');
  console.log('  - axios: ✅ Installé');
} catch (e) {
  console.log('  - axios: ❌ NON INSTALLÉ');
}

try {
  const { GoogleGenerativeAI } = require('@google/generative-ai');
  console.log('  - @google/generative-ai: ✅ Installé');
} catch (e) {
  console.log('  - @google/generative-ai: ❌ NON INSTALLÉ');
}

// 4. Vérifier le fichier .env
console.log('\n4️⃣ VÉRIFICATION DU FICHIER .env:');
const fs = require('fs');
const path = require('path');
const envPath = path.join(__dirname, '.env');

if (fs.existsSync(envPath)) {
  console.log('  - Fichier .env: ✅ Existe');
  const envContent = fs.readFileSync(envPath, 'utf8');
  const hasOpenAI = envContent.includes('OPENAI_API_KEY=');
  const hasGoogle = envContent.includes('GOOGLE_API_KEY=');
  console.log('  - Contient OPENAI_API_KEY:', hasOpenAI ? '✅' : '❌');
  console.log('  - Contient GOOGLE_API_KEY:', hasGoogle ? '✅' : '❌');
} else {
  console.log('  - Fichier .env: ❌ N\'EXISTE PAS');
  console.log('     Créez un fichier .env dans le dossier backend/ avec:');
  console.log('     OPENAI_API_KEY=votre_clé_ici');
}

// 5. Recommandations
console.log('\n' + '='.repeat(70));
console.log('\n📋 RECOMMANDATIONS:');

if (!OPENAI_API_KEY) {
  console.log('\n  ⚠️  ACTION REQUISE:');
  console.log('     1. Obtenez une clé API OpenAI: https://platform.openai.com/api-keys');
  console.log('     2. Ajoutez-la dans backend/.env: OPENAI_API_KEY=votre_clé');
  console.log('     3. Redémarrez le serveur backend');
}

console.log('\n  💡 POUR DÉBOGUER:');
console.log('     - Vérifiez les logs du serveur backend lors d\'une requête');
console.log('     - Vérifiez les logs du navigateur (F12) pour voir les requêtes');
console.log('     - Vérifiez que le frontend envoie bien financialContext');
console.log('     - Vérifiez que asksForAdvice est bien détecté');

console.log('\n');

