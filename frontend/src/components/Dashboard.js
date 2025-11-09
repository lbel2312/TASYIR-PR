import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import CategoryDonut from './CategoryDonut';
import { useI18n } from '../i18n';
import LanguageSwitcher from './LanguageSwitcher';
import DarkModeToggle from './DarkModeToggle';
import DailyExpensePopup from './DailyExpensePopup';
import WelcomePopup from './WelcomePopup';
import Chatbot from './Chatbot';
import Notification from './Notification';
import DynamicSidebar from './DynamicSidebar';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

const Dashboard = () => {
  console.log('🚀🚀🚀 DASHBOARD COMPONENT LOADED - VERSION CORRIGÉE 🚀🚀🚀');
  
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [financialData, setFinancialData] = useState({
    balance: 0,
    income: 0,
    baseIncome: 0,
    additionalIncome: 0,
    reserve: 0,
    reserveAfterGoals: 0,
    expenses: 0,
    savings: 0,
    goals: [],
    recentTransactions: [],
    // Revenus individuels du questionnaire
    questionnaireMonthlyIncome: 0,
    questionnaireExtraIncome: 0
  });
  const [byCategory, setByCategory] = useState([]);
  const [remainingByCategory, setRemainingByCategory] = useState([]);
  const [overviewData, setOverviewData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showDailyPopup, setShowDailyPopup] = useState(false);
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(() => {
    // Récupérer l'état depuis localStorage au chargement
    const savedState = localStorage.getItem('showSalaryModal');
    return savedState === 'true';
  });
  const [showAdditionalIncomeList, setShowAdditionalIncomeList] = useState(false);
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [showEditIncomeModal, setShowEditIncomeModal] = useState(false);
  const [incomeToDelete, setIncomeToDelete] = useState(null);
  const [incomeToEdit, setIncomeToEdit] = useState(null);
  const [sidebarKey, setSidebarKey] = useState(0); // Pour forcer le re-rendu du sidebar
  const [salaryAmount, setSalaryAmount] = useState('');
  const [salaryDescription, setSalaryDescription] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [reportMonthModalOpen, setReportMonthModalOpen] = useState(false);
  const [reportSelectedMonth, setReportSelectedMonth] = useState(() => new Date().toISOString().slice(0,7));
  const [reportMonthError, setReportMonthError] = useState('');
  const [availableReportMonths, setAvailableReportMonths] = useState([]);
  const [loadingReportMonths, setLoadingReportMonths] = useState(false);
  // Ouvrir le popup de dépense quotidienne seulement une fois par session après connexion
  useEffect(() => {
    // Vérifier si le popup quotidien a déjà été affiché dans cette session
    const dailyPopupShownThisSession = sessionStorage.getItem('dailyPopupShownThisSession');
    if (!dailyPopupShownThisSession) {
      setShowDailyPopup(true);
      // Marquer que le popup a été affiché dans cette session
      sessionStorage.setItem('dailyPopupShownThisSession', 'true');
    }
  }, []);
  const prevMonthIso = (() => {
    const d = new Date();
    // Aller au mois précédent
    d.setMonth(d.getMonth() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  })();

  // Couleurs stables par catégorie (en phase avec CategoryDonut)
  const donutColors = [
    '#22c55e', '#06b6d4', '#f59e0b', '#ef4444', '#6366f1', '#a855f7', '#14b8a6', '#84cc16',
    '#0ea5e9', '#eab308', '#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#d946ef', '#06d6a0',
    '#ffd166', '#ef476f', '#118ab2', '#073b4c', '#2dd4bf', '#4ade80', '#fb7185', '#60a5fa'
  ];
  const hashString = (str) => {
    let h = 0; const s = String(str || '');
    for (let i = 0; i < s.length; i++) { h = ((h << 5) - h) + s.charCodeAt(i); h |= 0; }
    return Math.abs(h);
  };
  const getCategoryColor = (label) => donutColors[hashString(label) % donutColors.length];

  // Générateur de couleurs distinctes (HSL) pour garantir l'unicité par catégorie (aligné avec CategoryDonut)
  const hslToHex = (h, s, l) => {
    h = h % 360; s /= 100; l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (0 <= h && h < 60) { r = c; g = x; b = 0; }
    else if (60 <= h && h < 120) { r = x; g = c; b = 0; }
    else if (120 <= h && h < 180) { r = 0; g = c; b = x; }
    else if (180 <= h && h < 240) { r = 0; g = x; b = c; }
    else if (240 <= h && h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    const to255 = (v) => Math.round((v + m) * 255);
    const toHex = (n) => n.toString(16).padStart(2, '0');
    return `#${toHex(to255(r))}${toHex(to255(g))}${toHex(to255(b))}`;
  };
  const colorFromIndex = (i) => {
    const goldenAngle = 137.508;
    const h = (i * goldenAngle) % 360;
    return hslToHex(h, 70, 50);
  };
  const distinctColorFor = (label, categories) => {
    const labels = (categories || []).map(c => String(c.name || c.label || ''));
    const uniq = Array.from(new Set(labels)).sort((a, b) => hashString(a) - hashString(b));
    const map = new Map(uniq.map((lab, idx) => [lab, colorFromIndex(idx)]));
    return map.get(String(label)) || colorFromIndex(0);
  };

  // Fonction de génération de rapport 
  const generateModernReport = async () => {
    try {
      console.log('🔄 Génération du rapport moderne (style Weekly Financial Report)...');
      console.log('🔍 Vérification jsPDF:', typeof jsPDF);

      if (typeof jsPDF === 'undefined') {
        console.error('❌ jsPDF n\'est pas disponible');
        throw new Error("jsPDF n'est pas disponible");
      }
      console.log('✅ jsPDF disponible, création du document...');
      
      // Test simple pour vérifier que jsPDF fonctionne
      try {
        const testDoc = new jsPDF();
        console.log('✅ Test jsPDF réussi');
      } catch (testError) {
        console.error('❌ Test jsPDF échoué:', testError);
        throw new Error('jsPDF ne peut pas être instancié: ' + testError.message);
      }

      // Récupérer les données nécessaires
      let overviewData = null;
      let goalsData = null;
      let transactionsData = [];

      try {
        console.log('📡 Récupération des données (alignées avec le Dashboard)...');
        const token = localStorage.getItem('token');
        console.log('🔑 Token disponible:', !!token);

        const headers = { Authorization: `Bearer ${token}` };
        console.log('📊 Appels API en cours...');

        const [overviewRes, goalsRes, transactionsRes] = await Promise.all([
          axios.get('http://localhost:5000/api/questionnaire-overview/overview', { headers }),
          axios.get('http://localhost:5000/api/goals', { headers }),
          axios.get('http://localhost:5000/api/transactions/recent', { headers })
        ]);

        overviewData = overviewRes.data || null;
        goalsData = goalsRes.data || [];
        transactionsData = Array.isArray(transactionsRes.data)
          ? transactionsRes.data
          : (transactionsRes.data?.transactions || []);

        // Fallback vers l'état du composant si nécessaire
        if (!overviewData && typeof window !== 'undefined') {
          overviewData = (typeof setOverviewData === 'function') ? overviewData : null;
        }

        console.log('✅ Données récupérées:', {
          overview: !!overviewData,
          goals: goalsData.length,
          transactions: transactionsData.length
        });
      } catch (error) {
        console.warn('⚠️ Impossible de récupérer certaines données:', error);
        console.log('📊 Utilisation des données du state...');
        // Utiliser les données déjà chargées par le Dashboard
        overviewData = overviewData || null;
        goalsData = financialData?.goals || [];
        transactionsData = financialData?.recentTransactions || [];
      }

      console.log('📄 Création du document PDF...');
      const doc = new jsPDF();
      // Sanitize all text written to the PDF (normalization + remove control/zero-width/emojis)
      const __origText = doc.text.bind(doc);
      const sanitizeText = (s) => {
        try {
          return String(s ?? '')
            .normalize('NFKC')
            .replace(/[\x00-\x1F\x7F]/g, '')
            .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C]/g, '')
            .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
            .replace(/\s+/g, ' ')
            .trim();
        } catch { return String(s || '').trim(); }
      };
      doc.text = (txt, ...rest) => {
        if (Array.isArray(txt)) {
          return __origText(txt.map(sanitizeText), ...rest);
        }
        return __origText(sanitizeText(txt), ...rest);
      };
      console.log('✅ Document PDF créé');

      // Charger une police Unicode si disponible (NotoSans), sinon fallback
      const arrayBufferToBase64 = (buffer) => {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const len = bytes.byteLength;
        for (let i = 0; i < len; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
      };

      const ensureUnicodeFont = async () => {
        try {
          if (typeof window !== 'undefined' && window.__NotoSansLoaded) {
            doc.setFont('NotoSans', 'normal');
            return true;
          }
          // Tente de charger depuis le dossier public: public/fonts/NotoSans-Regular.ttf
          const res = await fetch('/fonts/NotoSans-Regular.ttf');
          if (!res.ok) return false;
          const buf = await res.arrayBuffer();
          const b64 = arrayBufferToBase64(buf);
          doc.addFileToVFS('NotoSans-Regular.ttf', b64);
          doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
          doc.setFont('NotoSans', 'normal');
          if (typeof window !== 'undefined') window.__NotoSansLoaded = true;
          return true;
        } catch (e) {
          console.warn('⚠️ Police Unicode non chargée, fallback Helvetica. Détail:', e?.message);
          return false;
        }
      };

      const unicodeReady = await ensureUnicodeFont();
      // La sanitisation globale est déjà appliquée via la surcharge précédente de doc.text
      const TR = (fr) => fr;
      doc.setFont('helvetica');
      console.log('✅ Configuration langue: français');
      
      // Déclarer les variables avant leur utilisation
      let thisWeekIncome = 0;
      let thisWeekExpenses = 0;
      let thisWeekNet = 0;
      let thisWeekCash = 0;
      
      // Vérification des données essentielles
      console.log('🔍 Vérification des données...');
      const hasValidData = (thisWeekIncome > 0 || thisWeekExpenses > 0 || overviewData || goalsData.length > 0);
      
      if (!hasValidData) {
        console.warn('⚠️ Données insuffisantes, utilisation des valeurs par défaut');
        // Utiliser des valeurs par défaut pour éviter les erreurs
        thisWeekIncome = thisWeekIncome || 1000;
        thisWeekExpenses = thisWeekExpenses || 500;
        thisWeekNet = thisWeekIncome - thisWeekExpenses;
        thisWeekCash = thisWeekNet * 0.8;
      }
      
      doc.setFont('helvetica');
      console.log('✅ Configuration française appliquée');

      // Définir la période: cette semaine (7 jours) et semaine dernière (7 jours précédents)
      console.log('📅 Calcul des périodes...');
      const endThisWeek = new Date();
      const startThisWeek = new Date();
      startThisWeek.setDate(endThisWeek.getDate() - 6);
      const endLastWeek = new Date(startThisWeek);
      endLastWeek.setDate(startThisWeek.getDate() - 1);
      const startLastWeek = new Date(startThisWeek);
      startLastWeek.setDate(startThisWeek.getDate() - 7);
      
      console.log('📅 Périodes calculées:', {
        thisWeek: `${startThisWeek.toLocaleDateString()} - ${endThisWeek.toLocaleDateString()}`,
        lastWeek: `${startLastWeek.toLocaleDateString()} - ${endLastWeek.toLocaleDateString()}`
      });

      const inRange = (d, s, e) => {
        const x = new Date(d);
        return x >= new Date(s.toDateString()) && x <= new Date(e.toDateString());
      };


      // Fonction pour calculer le pourcentage de variation
      const pct = (current, previous) => {
        if (previous === 0) return current > 0 ? '+100%' : '0%';
        const change = ((current - previous) / previous) * 100;
        return `${change >= 0 ? '+' : ''}${change.toFixed(1)}%`;
      };

      // Agréger transactions par période (supporte 'income' et 'revenu')
      const isIncomeTx = (t) => (t.type === 'income' || t.type === 'revenu');
      const sumIncome = (txs) => txs.filter(isIncomeTx).reduce((s, t) => s + Number(t.amount || t.montant || 0), 0);
      const sumExpenses = (txs) => txs.filter(t => !isIncomeTx(t)).reduce((s, t) => s + Number(t.amount || t.montant || 0), 0);

      console.log('💰 Calcul des transactions...');
      const thisWeekTx = transactionsData.filter(t => inRange(t.date || t.created_at, startThisWeek, endThisWeek));
      const lastWeekTx = transactionsData.filter(t => inRange(t.date || t.created_at, startLastWeek, endLastWeek));
      
      console.log('📊 Transactions filtrées:', {
        thisWeek: thisWeekTx.length,
        lastWeek: lastWeekTx.length
      });

      // Utiliser les données globales de l'utilisateur
      const totalUserIncome = Number(financialData.income) || 0;
      const totalUserExpenses = Number(financialData.expenses) || 0;
      
      // Si pas de transactions cette semaine, utiliser les données globales
      thisWeekIncome = thisWeekTx.length > 0 ? sumIncome(thisWeekTx) : totalUserIncome;
      let lastWeekIncome = lastWeekTx.length > 0 ? sumIncome(lastWeekTx) : totalUserIncome * 0.9;
      thisWeekExpenses = thisWeekTx.length > 0 ? sumExpenses(thisWeekTx) : totalUserExpenses;
      let lastWeekExpenses = lastWeekTx.length > 0 ? sumExpenses(lastWeekTx) : totalUserExpenses * 0.95;
      
      console.log('💰 Montants calculés:', {
        thisWeekIncome,
        lastWeekIncome,
        thisWeekExpenses,
        lastWeekExpenses,
        financialDataIncome: financialData.income,
        financialDataExpenses: financialData.expenses,
        transactionsTotal: transactionsData.length,
        totalUserIncome,
        totalUserExpenses
      });
      
      // Vérification que les données ne sont pas vides
      if (thisWeekIncome === 0 && thisWeekExpenses === 0) {
        console.warn('⚠️ Aucune donnée financière trouvée, utilisation des données globales');
        // Utiliser les données globales comme fallback
        const fallbackIncome = totalUserIncome || 1000; // Valeur par défaut si pas de données
        const fallbackExpenses = totalUserExpenses || 800;
        
        // Mettre à jour les valeurs
        thisWeekIncome = fallbackIncome;
        lastWeekIncome = fallbackIncome * 0.9;
        thisWeekExpenses = fallbackExpenses;
        lastWeekExpenses = fallbackExpenses * 0.95;
        
        console.log('🔄 Utilisation des données de fallback:', {
          thisWeekIncome,
          thisWeekExpenses
        });
      }

      // COGS/OpEx estimés à partir des dépenses (même logique que le code existant)
      const thisWeekCogs = thisWeekExpenses * 0.6;
      const lastWeekCogs = lastWeekExpenses * 0.6;
      const thisWeekGross = thisWeekIncome - thisWeekCogs;
      const lastWeekGross = lastWeekIncome - lastWeekCogs;
      const thisWeekOpEx = thisWeekExpenses * 0.4;
      const lastWeekOpEx = lastWeekExpenses * 0.4;
      thisWeekNet = thisWeekGross - thisWeekOpEx;
      const lastWeekNet = lastWeekGross - lastWeekOpEx;
      thisWeekCash = (thisWeekIncome - thisWeekExpenses) * 0.8;
      const lastWeekCash = (lastWeekIncome - lastWeekExpenses) * 0.8;

      // === EN-TÊTE MODERNE PROFESSIONNEL ===
      console.log('🎨 Génération de l\'en-tête moderne...');
      
      // Fond principal avec dégradé subtil
      doc.setFillColor(248, 250, 252); // Bleu très clair
      doc.rect(0, 0, 210, 70, 'F');
      
      // Barre d'accent colorée
      doc.setFillColor(16, 185, 129); // Vert émeraude moderne
      doc.rect(0, 0, 210, 6, 'F');
      
      // Bordure moderne avec coins arrondis simulés
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(1.5);
      doc.rect(20, 20, 170, 250, 'S');
      
      // Logo/icône simulé
      doc.setFillColor(16, 185, 129);
      doc.circle(35, 35, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('T', 32, 39);
      
      // Titre principal avec style moderne
      doc.setFontSize(28);
      doc.setTextColor(15, 23, 42); // Gris très foncé
      doc.setFont('helvetica', 'bold');
      const title = 'Monthly Financial Report';
      doc.text(title, 105, 40, { align: 'center' });

      // Sous-titre avec style élégant
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105); // Gris moyen
      doc.setFont('helvetica', 'normal');
      const covered = `Period: ${startThisWeek.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
      doc.text(covered, 105, 50, { align: 'center' });
      
      // Informations client avec style
      const { name } = getUserInfo();
      doc.setFontSize(11);
      doc.setTextColor(100, 116, 139); // Gris clair
      doc.text(`Prepared for: ${name || 'User'}`, 105, 60, { align: 'center' });

      // === TABLEAU DES MÉTRIQUES MODERNE ===
      console.log('📊 Génération du tableau des métriques...');
      let yPosition = 85;
      
      // Titre de section avec style moderne
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42); // Gris très foncé
      doc.setFont('helvetica', 'bold');
      const metricsTitle = 'Key Metrics Summary';
      doc.text(metricsTitle, 25, yPosition);
      
      // Ligne de séparation moderne
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(2);
      doc.line(25, yPosition + 3, 80, yPosition + 3);
      
      yPosition += 20;
      
      // === TABLEAU MODERNE DES MÉTRIQUES ===
      const tableY = yPosition;
      const colX = [30, 100, 140, 180];
      
      // En-tête du tableau avec style moderne
      doc.setFillColor(16, 185, 129); // Vert émeraude
      doc.rect(25, tableY - 8, 160, 18, 'F');
      doc.setFontSize(12);
      doc.setTextColor(255, 255, 255); // Blanc
      doc.setFont('helvetica', 'bold');
      
      const headers = [
        'Metric',
        'This Week',
        'Last Week',
        '% Change'
      ];
      
      headers.forEach((header, i) => {
        doc.text(header, colX[i], tableY + 2);
      });
      
      // Données du tableau avec style moderne
      const metricsData = [
        {
          metric: 'Revenue',
          thisWeek: thisWeekIncome,
          lastWeek: lastWeekIncome,
          change: pct(thisWeekIncome, lastWeekIncome)
        },
        {
          metric: 'Expenses',
          thisWeek: thisWeekExpenses,
          lastWeek: lastWeekExpenses,
          change: pct(thisWeekExpenses, lastWeekExpenses)
        },
        {
          metric: 'Net Profit',
          thisWeek: thisWeekNet,
          lastWeek: lastWeekNet,
          change: pct(thisWeekNet, lastWeekNet)
        },
        {
          metric: 'Cash Flow',
          thisWeek: thisWeekCash,
          lastWeek: lastWeekCash,
          change: pct(thisWeekCash, lastWeekCash)
        }
      ];
      
      doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
      
      metricsData.forEach((row, rowIndex) => {
        const rowY = tableY + 18 + (rowIndex * 16);
        
        // Fond alterné moderne
        if (rowIndex % 2 === 0) {
          doc.setFillColor(248, 250, 252); // Bleu très clair
        } else {
          doc.setFillColor(255, 255, 255); // Blanc
        }
        doc.rect(25, rowY - 6, 160, 16, 'F');
        
        // Bordure subtile
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.rect(25, rowY - 6, 160, 16, 'S');
        
        // Contenu des cellules
        doc.setTextColor(71, 85, 105); // Gris moyen
        doc.text(row.metric, colX[0], rowY + 4);
        doc.text(formatCurrency(row.thisWeek), colX[1], rowY + 4);
        doc.text(formatCurrency(row.lastWeek), colX[2], rowY + 4);
        
        // Couleur du changement
        const changeValue = parseFloat(row.change.replace('%', '').replace('+', ''));
        const changeColor = changeValue >= 0 ? [34, 197, 94] : [239, 68, 68]; // Vert ou rouge
        doc.setTextColor(changeColor[0], changeColor[1], changeColor[2]);
        doc.setFont('helvetica', 'bold');
        doc.text(row.change, colX[3], rowY + 4);
        doc.setFont('helvetica', 'normal');
      });
      
      yPosition = tableY + 18 + (metricsData.length * 16) + 25;

      // === ANALYSE DÉTAILLÉE DES FINANCES ===
      console.log('📊 Génération de l\'analyse détaillée...');
      
      // Titre de section
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      const analysisTitle = 'Detailed Financial Analysis';
      doc.text(analysisTitle, 25, yPosition);
      
      // Ligne de séparation
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(2);
      doc.line(25, yPosition + 3, 80, yPosition + 3);
      
      yPosition += 25;
      
      // === DÉPENSES PAR CATÉGORIE ===
      console.log('💳 Génération des dépenses par catégorie...');
      
      // Titre sous-section
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      const expensesTitle = 'Expenses by Category';
      doc.text(expensesTitle, 25, yPosition);
      
      yPosition += 15;
      
      // Récupérer les données des dépenses par catégorie
      const categoryExpenses = byCategory || [];
      const topCategories = categoryExpenses.slice(0, 5); // Top 5 catégories
      
      if (topCategories.length > 0) {
        topCategories.forEach((category, index) => {
          const categoryY = yPosition + (index * 15);
          
          // Barre de progression avec vérification
          const categoryAmount = Number(category.montant) || 0;
          const maxExpense = Math.max(...topCategories.map(c => Number(c.montant) || 0));
          const barWidth = maxExpense > 0 ? (categoryAmount / maxExpense) * 100 : 0;
        
        // Fond de la barre
        doc.setFillColor(248, 250, 252);
        doc.rect(25, categoryY - 3, 100, 8, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.5);
        doc.rect(25, categoryY - 3, 100, 8, 'S');
        
        // Barre colorée
        const colors = [
          [16, 185, 129], [59, 130, 246], [239, 68, 68], [245, 158, 11], [139, 92, 246]
        ];
        doc.setFillColor(colors[index % colors.length][0], colors[index % colors.length][1], colors[index % colors.length][2]);
        doc.rect(25, categoryY - 3, barWidth, 8, 'F');
        
          // Nom de la catégorie
          doc.setTextColor(15, 23, 42);
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text(category.categorie || 'Autre', 30, categoryY + 2);
          
          // Montant
          doc.setTextColor(71, 85, 105);
          doc.setFont('helvetica', 'bold');
          doc.text(formatCurrency(categoryAmount), 130, categoryY + 2);
          
          // Pourcentage avec vérification
          const percentage = thisWeekExpenses > 0 ? ((categoryAmount / thisWeekExpenses) * 100).toFixed(1) : '0.0';
          doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.text(`${percentage}%`, 160, categoryY + 2);
        });
        
        yPosition += topCategories.length * 15 + 20;
      } else {
        // Message si pas de catégories
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'italic');
        doc.text('No expense data available', 25, yPosition);
        yPosition += 20;
      }
      
      // === SALAIRES ET REVENUS SUPPLÉMENTAIRES ===
      console.log('💰 Génération des revenus supplémentaires...');
      
      // Titre sous-section
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      const incomeTitle = 'Salaries & Additional Income';
      doc.text(incomeTitle, 25, yPosition);
      
      yPosition += 15;
      
      // Données des revenus (simulées ou réelles)
      const baseSalary = Number(overviewData?.questionnaireMonthlyIncome) || 0;
      const additionalIncome = Number(overviewData?.questionnaireExtraIncome) || 0;
      const totalIncome = baseSalary + additionalIncome;
      
      const incomeData = [
        {
          label: 'Base Salary',
          amount: baseSalary,
          color: [16, 185, 129]
        },
        {
          label: 'Additional Income',
          amount: additionalIncome,
          color: [59, 130, 246]
        }
      ];
      
      incomeData.forEach((income, index) => {
        const incomeY = yPosition + (index * 18);
        
        // Icône
        doc.setFillColor(income.color[0], income.color[1], income.color[2]);
        doc.circle(30, incomeY, 4, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        // Remplacer l'emoji par un caractère ASCII pour éviter les symboles incompris dans le PDF
        doc.text('+', 28, incomeY + 1);
        
        // Label
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text(income.label, 40, incomeY + 2);
        
        // Montant
        doc.setTextColor(income.color[0], income.color[1], income.color[2]);
        doc.setFont('helvetica', 'bold');
        doc.text(formatCurrency(income.amount), 40, incomeY + 12);
      });
      
      yPosition += incomeData.length * 18 + 20;
      
      // === RÉSERVE ET ÉPARGNE ===
      console.log('🏦 Génération des données de réserve...');
      
      // Titre sous-section
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      const reserveTitle = 'Reserve & Savings';
      doc.text(reserveTitle, 25, yPosition);
      
      yPosition += 15;
      
      // Données de réserve
      const reserveAmount = Number(overviewData?.reserve) || 0;
      const savingsRate = thisWeekIncome > 0 ? ((thisWeekIncome - thisWeekExpenses) / thisWeekIncome * 100) : 0;
      
      const reserveData = [
        {
          label: 'Reserve Amount',
          amount: reserveAmount,
          color: [16, 185, 129]
        },
        {
          label: 'Savings Rate',
          amount: `${savingsRate.toFixed(1)}%`,
          color: [59, 130, 246]
        }
      ];
      
      reserveData.forEach((reserve, index) => {
        const reserveY = yPosition + (index * 18);
        
        // Icône
        doc.setFillColor(reserve.color[0], reserve.color[1], reserve.color[2]);
        doc.circle(30, reserveY, 4, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        // Remplacer l'emoji par un caractère ASCII
        doc.text('R', 28, reserveY + 1);
        
        // Label
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.text(reserve.label, 40, reserveY + 2);
        
        // Valeur
        doc.setTextColor(reserve.color[0], reserve.color[1], reserve.color[2]);
        doc.setFont('helvetica', 'bold');
        doc.text(typeof reserve.amount === 'string' ? reserve.amount : formatCurrency(reserve.amount), 40, reserveY + 12);
      });
      
      yPosition += reserveData.length * 18 + 20;
      
      // === OBJECTIFS FINANCIERS ===
      console.log('🎯 Génération des objectifs financiers...');
      
      // Titre sous-section
      doc.setFontSize(14);
        doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      const goalsTitle = 'Financial Goals';
      doc.text(goalsTitle, 25, yPosition);
      
      yPosition += 15;
      
      // Données des objectifs
      const activeGoals = goalsData || [];
      const topGoals = activeGoals.slice(0, 3); // Top 3 objectifs
      
      if (topGoals.length > 0) {
        topGoals.forEach((goal, index) => {
          const goalY = yPosition + (index * 20);
          
          // Fond de la carte objectif
          doc.setFillColor(248, 250, 252);
          doc.rect(25, goalY - 5, 160, 18, 'F');
          doc.setDrawColor(226, 232, 240);
          doc.setLineWidth(1);
          doc.rect(25, goalY - 5, 160, 18, 'S');
          
          // Icône
          doc.setFillColor(139, 92, 246); // Violet
          doc.circle(30, goalY + 2, 4, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFontSize(8);
          doc.setFont('helvetica', 'bold');
          // Remplacer l'emoji par un caractère ASCII pour compatibilité PDF
          doc.text('*', 28, goalY + 3);
          
          // Nom de l'objectif
          doc.setTextColor(15, 23, 42);
        doc.setFontSize(10);
          doc.setFont('helvetica', 'bold');
          doc.text(goal.nom || 'Objectif', 40, goalY + 2);
          
          // Montant cible
          doc.setTextColor(71, 85, 105);
          doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
          const targetAmount = Number(goal.montant_cible) || 0;
          doc.text(`Target: ${formatCurrency(targetAmount)}`, 40, goalY + 10);
          
          // Progression
          const progress = Number(goal.montant_actuel) || 0;
          const progressPercent = targetAmount > 0 ? (progress / targetAmount * 100) : 0;
          doc.setTextColor(139, 92, 246);
          doc.setFont('helvetica', 'bold');
          doc.text(`${progressPercent.toFixed(1)}%`, 150, goalY + 2);
        });
        
        yPosition += topGoals.length * 20 + 20;
          } else {
        // Message si pas d'objectifs
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'italic');
        doc.text('No active financial goals', 25, yPosition);
        yPosition += 20;
      }
      
      // === TRANSACTIONS RÉCENTES ===
      console.log('📅 Génération des transactions récentes...');
      
      // Titre sous-section
      doc.setFontSize(14);
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      const transactionsTitle = 'Recent Transactions';
      doc.text(transactionsTitle, 25, yPosition);
      
      yPosition += 15;
      
      // Données des transactions
      const recentTransactions = transactionsData.slice(0, 5); // 5 dernières transactions
      
      if (recentTransactions.length > 0) {
        // En-tête du tableau des transactions
        doc.setFillColor(71, 85, 105);
        doc.rect(25, yPosition - 5, 160, 12, 'F');
        doc.setFontSize(9);
        doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
        
        const transactionHeaders = [
          'Date',
          'Description',
          'Amount',
          'Type'
        ];
        
        const transactionColX = [30, 70, 130, 170];
        transactionHeaders.forEach((header, i) => {
          doc.text(header, transactionColX[i], yPosition + 2);
        });
        
        yPosition += 12;
        
        recentTransactions.forEach((transaction, index) => {
          const transactionY = yPosition + (index * 12);
          
          // Fond alterné
          if (index % 2 === 0) {
            doc.setFillColor(248, 250, 252);
          } else {
            doc.setFillColor(255, 255, 255);
          }
          doc.rect(25, transactionY - 3, 160, 12, 'F');
          
          // Date
          const transactionDate = new Date(transaction.date);
          const formattedDate = transactionDate.toLocaleDateString('fr-FR');
          doc.setTextColor(71, 85, 105);
          doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
          doc.text(formattedDate, transactionColX[0], transactionY + 2);
          
          // Description
          doc.setTextColor(15, 23, 42);
          doc.text(transaction.description || transaction.categorie || 'Transaction', transactionColX[1], transactionY + 2);
          
          // Montant
          const amount = Number(transaction.montant) || 0;
          const amountColor = transaction.type === 'revenu' ? [34, 197, 94] : [239, 68, 68];
          doc.setTextColor(amountColor[0], amountColor[1], amountColor[2]);
          doc.setFont('helvetica', 'bold');
          doc.text(formatCurrency(amount), transactionColX[2], transactionY + 2);
          
          // Type
          doc.setTextColor(100, 116, 139);
          doc.setFont('helvetica', 'normal');
          const typeText = transaction.type === 'revenu' 
            ? 'Income' 
            : 'Expense';
          doc.text(typeText, transactionColX[3], transactionY + 2);
        });
        
        yPosition += recentTransactions.length * 12 + 20;
      } else {
        // Message si pas de transactions
        doc.setTextColor(100, 116, 139);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'italic');
        doc.text('No recent transactions', 25, yPosition);
        yPosition += 20;
      }
      
      // === POINTS CLÉS MODERNES ===
      console.log('🎯 Génération des points clés...');
      
      // Titre de section
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      const highlightsTitle = 'Points clés';
      doc.text(highlightsTitle, 25, yPosition);
      
      // Ligne de séparation
      doc.setDrawColor(16, 185, 129);
      doc.setLineWidth(2);
      doc.line(25, yPosition + 3, 80, yPosition + 3);
      
      yPosition += 20;

      const pctChange = (a, b) => (b > 0 ? ((a - b) / b) * 100 : 0);
      const hRevenue = pctChange(thisWeekIncome, lastWeekIncome);
      const hExpenseRed = pctChange(lastWeekExpenses, thisWeekExpenses);
      const hNet = pctChange(thisWeekNet, lastWeekNet);
      
      const highlights = [
        {
          icon: '📈',
          label: 'Croissance des revenus',
          value: `${hRevenue >= 0 ? '+' : ''}${hRevenue.toFixed(1)}%`,
          color: [34, 197, 94]
        },
        {
          icon: '💰',
          label: 'Bénéfice net',
          value: formatCurrency(thisWeekNet),
          color: [59, 130, 246]
        },
        {
          icon: '📊',
          label: 'Amélioration de la performance',
          value: `${hNet >= 0 ? '+' : ''}${hNet.toFixed(1)}%`,
          color: [245, 158, 11]
        }
      ];
      
      highlights.forEach((highlight, index) => {
        const highlightY = yPosition + (index * 20);
        
        // Icône avec fond coloré
        doc.setFillColor(highlight.color[0], highlight.color[1], highlight.color[2]);
        doc.circle(35, highlightY, 6, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
        // Remplacer les emojis par un caractère compatible
        doc.text('*', 32, highlightY + 2);
        
        // Label
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(highlight.label, 50, highlightY + 2);
        
        // Valeur
        doc.setTextColor(highlight.color[0], highlight.color[1], highlight.color[2]);
        doc.setFontSize(10);
        doc.text(highlight.value, 50, highlightY + 12);
      });

      yPosition += highlights.length * 20 + 20;

      // === DÉFIS MODERNES ===
      console.log('⚠️ Génération des défis...');
      
      // Titre de section
      doc.setFontSize(18);
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      const challengesTitle = 'Défis et opportunités';
      doc.text(challengesTitle, 25, yPosition);
      
      // Ligne de séparation
      doc.setDrawColor(239, 68, 68); // Rouge pour les défis
      doc.setLineWidth(2);
      doc.line(25, yPosition + 3, 80, yPosition + 3);
      
      yPosition += 20;

      const challenges = [
        {
          icon: '⚠️',
          title: 'Surveillance de la trésorerie',
          description: 'Hausse des paiements de dettes de 5% pouvant impacter la liquidité',
          color: [239, 68, 68]
        },
        {
          icon: '📈',
          title: 'Stratégie de croissance',
          description: 'Réduction des dépenses marketing pouvant affecter les revenus futurs',
          color: [245, 158, 11]
        },
        {
          icon: '🎯',
          title: 'Amélioration de l’efficacité',
          description: 'Opportunités d’optimisation des coûts opérationnels',
          color: [59, 130, 246]
        }
      ];
      
      challenges.forEach((challenge, index) => {
        const challengeY = yPosition + (index * 25);
        
        // Fond de la carte
        doc.setFillColor(248, 250, 252);
        doc.rect(25, challengeY - 5, 160, 20, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(1);
        doc.rect(25, challengeY - 5, 160, 20, 'S');
        
        // Icône
        doc.setFillColor(challenge.color[0], challenge.color[1], challenge.color[2]);
        doc.circle(35, challengeY + 2, 4, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.text(challenge.icon, 33, challengeY + 3);
        
        // Titre
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
        doc.text(challenge.title, 45, challengeY + 2);
        
        // Description
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
        doc.text(challenge.description, 45, challengeY + 10);
      });

      yPosition += challenges.length * 25 + 20;

      // === PIED DE PAGE MODERNE ===
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        
        // Fond du pied de page moderne
        doc.setFillColor(15, 23, 42); // Gris très foncé
        doc.rect(0, 280, 210, 20, 'F');
        
        // Barre d'accent
        doc.setFillColor(16, 185, 129);
        doc.rect(0, 280, 210, 3, 'F');
        
        // Informations du pied de page
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184); // Gris clair
        doc.setFont('helvetica', 'normal');
        const { name } = getUserInfo();
        const footer = 'Système de gestion financière personnelle';
        // Remplacer le point médian (•) par un tiret pour éviter les caractères illisibles
        doc.text(`${footer} - ${name || 'User'}`, 25, 290);
        
        // Numéro de page avec style
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.text(`Page ${i} of ${pageCount}`, 185, 290, { align: 'right' });
        
        // Date de génération
        const now = new Date();
        const dateStr = now.toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long', 
          day: 'numeric' 
        });
        doc.setTextColor(148, 163, 184);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(`Generated on ${dateStr}`, 25, 295);
      }

      // Sauvegarde
      console.log('💾 Sauvegarde du PDF...');
      try {
        const { name } = getUserInfo();
        const dateStr = new Date().toISOString().split('T')[0];
        const languageSuffix = 'fr';
        const fileName = `rapport_financier_complet_${(name || 'utilisateur').replace(/\s+/g, '_')}_${dateStr}_${languageSuffix}.pdf`;
        
        console.log('📁 Nom du fichier:', fileName);
        console.log('💾 Appel de doc.save()...');
        
        doc.save(fileName);
        
        console.log('✅ Rapport financier généré avec succès');
        setSuccessMessage('Rapport généré avec succès');
        setTimeout(() => setSuccessMessage(''), 3000);
      } catch (saveError) {
        console.error('❌ Erreur lors de la sauvegarde:', saveError);
        console.error('❌ Détails de l\'erreur:', saveError.message);
        throw new Error('Impossible de sauvegarder le fichier PDF: ' + saveError.message);
      }


    } catch (error) {
      console.error('❌ Erreur génération rapport moderne (style weekly):', error);
      console.error('❌ Détails de l\'erreur:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
      
      let errorMessage = 'Erreur lors de la génération du rapport';
      
      if (error.message.includes('jsPDF')) {
        errorMessage = 'Erreur: jsPDF n\'est pas disponible. Vérifiez que la bibliothèque est installée.';
      } else if (error.message.includes('Token')) {
        errorMessage = 'Erreur d\'authentification. Veuillez vous reconnecter.';
      } else if (error.message.includes('network') || error.message.includes('ECONNREFUSED')) {
        errorMessage = 'Erreur de connexion. Vérifiez votre connexion internet.';
      } else if (error.message.includes('Cannot read property')) {
        errorMessage = 'Erreur de données. Certaines informations sont manquantes.';
      } else {
        errorMessage = `Erreur: ${error.message}`;
      }
      
      const finalMessage = lang === 'ar' ? 'حدث خطأ أثناء إنشاء التقرير' : errorMessage;
      setSuccessMessage(finalMessage);
      setTimeout(() => setSuccessMessage(''), 5000);
    }
  };

  const openReportMonthModal = () => {
    setReportMonthModalOpen(true);
    // Pré-renseigner le mois courant si vide
    if (!reportSelectedMonth) setReportSelectedMonth(new Date().toISOString().slice(0,7));
    // Charger la liste des mois disponibles (avec données)
    (async () => {
      try {
        setLoadingReportMonths(true);
        setReportMonthError('');
        const token = localStorage.getItem('token');
        const resp = await axios.get('http://localhost:5000/api/reports/months', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const months = Array.isArray(resp.data?.months) ? resp.data.months : [];
        setAvailableReportMonths(months);
        // Toujours préférer le mois en cours comme valeur par défaut
        const currentMonthIso = new Date().toISOString().slice(0,7);
        if (months.includes(currentMonthIso)) {
          setReportSelectedMonth(currentMonthIso);
        } else if (months.length === 0) {
          setReportMonthError(t('dashboard.reportNoData', 'Aucun mois disponible. Le rapport n\'est pas disponible.'));
          // On laisse quand même la valeur par défaut au mois courant
          setReportSelectedMonth(currentMonthIso);
        } else {
          // Si le mois courant n'est pas disponible mais qu'il existe des mois disponibles,
          // sélectionner par défaut le plus récent (premier de la liste triée DESC)
          setReportSelectedMonth(months[0]);
        }
      } catch (e) {
        setReportMonthError(t('dashboard.reportFetchError', 'Impossible de charger les mois disponibles.'));
      } finally {
        setLoadingReportMonths(false);
      }
    })();
  };

  const confirmReportMonth = async () => {
    const month = reportSelectedMonth;
    setReportMonthError('');
    // Laisser le backend décider si le mois existe (404 si aucune donnée)
    if (!month) {
      setReportMonthError(t('dashboard.reportMonthInvalid', 'Veuillez sélectionner un mois.'));
      return;
    }
    try {
      await handleDownloadFinancialReport(month, { disableFallbacks: true });
      setReportMonthModalOpen(false);
    } catch (e) {
      // Afficher un message clair si pas de données
      const msg = e?.response?.data?.message || e?.message || t('dashboard.reportNoData', 'Le rapport n\'est pas disponible pour ce mois.');
      setReportMonthError(msg);
    }
  };

  // Fonction de génération PDF ultra-simple (dernier recours)
  const generateSimplePdf = async () => {
    try {
      console.log('🔄 Génération PDF ultra-simple...');
      
      if (typeof jsPDF === 'undefined') {
        throw new Error('jsPDF n\'est pas disponible');
      }
      
      // Récupérer les données d'overview pour les dépenses fixes et les objectifs
      let overviewData = null;
      let goalsData = null;
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        const [overviewRes, goalsRes] = await Promise.all([
          axios.get('http://localhost:5000/api/questionnaire/overview', { headers }),
          axios.get('http://localhost:5000/api/goals', { headers })
        ]);
        overviewData = overviewRes.data;
        goalsData = goalsRes.data;
        console.log('📊 Données récupérées:', { overview: overviewData, goals: goalsData });
      } catch (error) {
        console.warn('⚠️ Impossible de récupérer certaines données:', error);
      }
      
      const doc = new jsPDF();
      
      // Configuration des polices et couleurs
      doc.setFont('helvetica');
      
      // En-tête professionnel avec fond coloré
      doc.setFillColor(66, 139, 202); // Bleu professionnel
      doc.rect(0, 0, 210, 40, 'F');
      
      // Titre principal en blanc
      doc.setFontSize(28);
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('RAPPORT FINANCIER', 105, 20, { align: 'center' });
      
      // Sous-titre en blanc
      doc.setFontSize(14);
      doc.setFont('helvetica', 'normal');
      doc.text('Relevé des transactions', 105, 30, { align: 'center' });

      // Informations utilisateur dans un encadré
      doc.setFillColor(248, 249, 250); // Gris très clair
      doc.rect(20, 50, 170, 25, 'F');
      doc.setDrawColor(220, 220, 220);
      doc.rect(20, 50, 170, 25, 'S');
      
      const userName = getUserInfo().name || 'Utilisateur';
      doc.setFontSize(11);
      doc.setTextColor(60, 60, 60);
      doc.setFont('helvetica', 'bold');
      doc.text(`Utilisateur: ${userName}`, 25, 60);
      doc.setFont('helvetica', 'normal');
      doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, 25, 68);

      // Ligne de séparation décorative
      doc.setDrawColor(66, 139, 202);
      doc.setLineWidth(2);
      doc.line(20, 85, 190, 85);
      
      // Résumé financier dans un encadré
      doc.setFillColor(240, 248, 255); // Bleu très clair
      doc.rect(20, 95, 170, 40, 'F');
      doc.setDrawColor(66, 139, 202);
      doc.rect(20, 95, 170, 40, 'S');
      
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.setFont('helvetica', 'bold');
      doc.text('RÉSUMÉ FINANCIER', 25, 110);
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(0, 150, 0); // Vert pour les revenus
      doc.text(`Total des revenus: ${formatCurrency(financialData.income)}`, 25, 120);
      
      doc.setTextColor(200, 0, 0); // Rouge pour les dépenses
      doc.text(`Total des dépenses: ${formatCurrency(financialData.expenses)}`, 25, 128);
      
      const balance = financialData.income - financialData.expenses;
      if (balance >= 0) {
        doc.setTextColor(0, 150, 0); // Vert si positif
      } else {
        doc.setTextColor(200, 0, 0); // Rouge si négatif
      }
      doc.text(`Solde: ${formatCurrency(balance)}`, 25, 136);
      
      // Ligne de séparation décorative
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(1);
      doc.line(20, 145, 190, 145);
      
      // Section des dépenses fixes
      let yPosition = 155; // Position de base
      if (overviewData) {
        // Titre avec fond coloré
        doc.setFillColor(66, 139, 202);
        doc.rect(20, yPosition - 5, 170, 15, 'F');
        doc.setFontSize(16);
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.text('DÉPENSES FIXES MENSUELLES', 25, yPosition + 5);
        yPosition += 20;
        
        doc.setFontSize(10);
        doc.setTextColor(60, 60, 60);
        
        // En-têtes du tableau des dépenses fixes avec fond
        doc.setFillColor(240, 240, 240);
        doc.rect(20, yPosition - 5, 170, 12, 'F');
        doc.setDrawColor(200, 200, 200);
        doc.rect(20, yPosition - 5, 170, 12, 'S');
        
        doc.setFontSize(10);
        doc.setTextColor(60, 60, 60);
        doc.setFont('helvetica', 'bold');
        doc.text('Catégorie', 25, yPosition);
        doc.text('Montant', 120, yPosition);
        doc.text('Statut', 160, yPosition);
        yPosition += 15;
        
        // Données des dépenses fixes
        doc.setFontSize(9);
        const fixedExpenses = [
          { key: 'loyer', name: 'Loyer / Crédit logement', amount: overviewData.loyer || 0 },
          { key: 'electricite', name: 'Électricité', amount: overviewData.electricite || 0 },
          { key: 'eau', name: 'Eau', amount: overviewData.eau || 0 },
          { key: 'internet', name: 'Internet', amount: overviewData.internet || 0 },
          { key: 'nourriture', name: 'Nourriture', amount: overviewData.nourriture || 0 },
          { key: 'transport', name: 'Transport', amount: overviewData.transport || 0 },
          { key: 'loisirs', name: 'Loisirs', amount: overviewData.loisirs || 0 },
          { key: 'sante', name: 'Santé', amount: overviewData.sante || 0 }
        ];
        
        // Ajouter les catégories personnalisées
        if (overviewData.categories_personnalisees) {
          Object.entries(overviewData.categories_personnalisees).forEach(([categoryName, value]) => {
            if (Number(value) > 0) {
              fixedExpenses.push({
                key: categoryName,
                name: categoryName.charAt(0).toUpperCase() + categoryName.slice(1),
                amount: Number(value)
              });
            }
          });
        }
        
        fixedExpenses.forEach((expense, index) => {
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
          }
          
          // Couleur alternée pour les lignes avec bordures
          if (index % 2 === 0) {
            doc.setFillColor(248, 248, 248);
          } else {
            doc.setFillColor(255, 255, 255);
          }
          doc.rect(20, yPosition - 7, 170, 12, 'F');
          doc.setDrawColor(220, 220, 220);
          doc.rect(20, yPosition - 7, 170, 12, 'S');
          
          doc.setTextColor(60, 60, 60);
          doc.setFont('helvetica', 'normal');
          doc.text(expense.name, 25, yPosition);
          doc.text(formatCurrency(expense.amount), 120, yPosition);
          
          // Statut basé sur le montant
          if (expense.amount > 0) {
            doc.setTextColor(0, 150, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('Actif', 160, yPosition);
          } else {
            doc.setTextColor(150, 150, 150);
            doc.setFont('helvetica', 'normal');
            doc.text('Inactif', 160, yPosition);
          }
          
          yPosition += 15;
        });
        
        // Ligne de séparation après les dépenses fixes
        doc.line(20, yPosition + 5, 190, yPosition + 5);
        yPosition += 15;
        
        // Section des modifications des dépenses avec encadré
        doc.setFillColor(255, 248, 220); // Jaune très clair
        doc.rect(20, yPosition - 5, 170, 35, 'F');
        doc.setDrawColor(255, 193, 7);
        doc.rect(20, yPosition - 5, 170, 35, 'S');
        
        doc.setFontSize(16);
        doc.setTextColor(40, 40, 40);
        doc.setFont('helvetica', 'bold');
        doc.text('MODIFICATIONS DES DÉPENSES', 25, yPosition + 5);
        yPosition += 10;
        
        doc.setFontSize(10);
        doc.setTextColor(100, 100, 100);
        doc.setFont('helvetica', 'normal');
        doc.text('Cette section montre l\'historique des modifications de vos dépenses fixes', 25, yPosition);
        yPosition += 15;
        
        // Calculer les totaux des dépenses fixes
        const totalFixedExpenses = fixedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
        const activeExpenses = fixedExpenses.filter(expense => expense.amount > 0);
        
        doc.setFontSize(11);
        doc.setTextColor(60, 60, 60);
        doc.text(`Total des dépenses fixes: ${formatCurrency(totalFixedExpenses)}`, 20, yPosition);
        yPosition += 8;
        doc.text(`Nombre de catégories actives: ${activeExpenses.length}`, 20, yPosition);
        yPosition += 8;
        doc.text(`Moyenne par catégorie: ${formatCurrency(totalFixedExpenses / Math.max(activeExpenses.length, 1))}`, 20, yPosition);
        yPosition += 15;
        
        // Ligne de séparation
        doc.line(20, yPosition, 190, yPosition);
        yPosition += 10;
        
        // Section des objectifs financiers avec encadré
        if (goalsData && goalsData.length > 0) {
          doc.setFillColor(232, 245, 233); // Vert très clair
          doc.rect(20, yPosition - 5, 170, 20, 'F');
          doc.setDrawColor(76, 175, 80);
          doc.rect(20, yPosition - 5, 170, 20, 'S');
          
          doc.setFontSize(16);
          doc.setTextColor(40, 40, 40);
          doc.setFont('helvetica', 'bold');
          doc.text('OBJECTIFS FINANCIERS', 25, yPosition + 5);
          yPosition += 15;
          
          doc.setFontSize(10);
          doc.setTextColor(100, 100, 100);
          doc.setFont('helvetica', 'normal');
          doc.text('Vos objectifs financiers actifs', 25, yPosition);
          yPosition += 15;
          
          // En-têtes du tableau des objectifs avec fond
          doc.setFillColor(240, 240, 240);
          doc.rect(20, yPosition - 5, 170, 12, 'F');
          doc.setDrawColor(200, 200, 200);
          doc.rect(20, yPosition - 5, 170, 12, 'S');
          
          doc.setFontSize(10);
          doc.setTextColor(60, 60, 60);
          doc.setFont('helvetica', 'bold');
          doc.text('Objectif', 25, yPosition);
          doc.text('Progrès', 100, yPosition);
          doc.text('Cible', 140, yPosition);
          doc.text('Statut', 170, yPosition);
          yPosition += 15;
          
          // Données des objectifs
          doc.setFontSize(9);
          goalsData.forEach((goal, index) => {
            if (yPosition > 270) {
              doc.addPage();
              yPosition = 20;
            }
            
            // Couleur alternée pour les lignes avec bordures
            if (index % 2 === 0) {
              doc.setFillColor(248, 248, 248);
            } else {
              doc.setFillColor(255, 255, 255);
            }
            doc.rect(20, yPosition - 7, 170, 12, 'F');
            doc.setDrawColor(220, 220, 220);
            doc.rect(20, yPosition - 7, 170, 12, 'S');
            
            const progress = Number(goal.currentAmount || goal.current_amount || 0);
            const target = Number(goal.targetAmount || goal.target_amount || goal.amount || 0);
            const percentage = target > 0 ? Math.round((progress / target) * 100) : 0;
            
            doc.setTextColor(60, 60, 60);
            doc.setFont('helvetica', 'normal');
            doc.text(goal.title || goal.name || 'Objectif sans nom', 25, yPosition);
            doc.text(formatCurrency(progress), 100, yPosition);
            doc.text(formatCurrency(target), 140, yPosition);
            
            // Statut avec couleur
            if (percentage >= 100) {
              doc.setTextColor(0, 150, 0);
              doc.setFont('helvetica', 'bold');
              doc.text('Atteint', 170, yPosition);
            } else if (percentage >= 50) {
              doc.setTextColor(255, 165, 0);
              doc.setFont('helvetica', 'bold');
              doc.text('En cours', 170, yPosition);
            } else {
              doc.setTextColor(200, 0, 0);
              doc.setFont('helvetica', 'normal');
              doc.text('Début', 170, yPosition);
            }
            
            yPosition += 15;
          });
          
          // Ligne de séparation
          doc.line(20, yPosition + 5, 190, yPosition + 5);
          yPosition += 15;
        }
        
        // En-tête du tableau des transactions avec fond coloré
        doc.setFillColor(103, 58, 183); // Violet professionnel
        doc.rect(20, yPosition - 5, 170, 15, 'F');
        doc.setFontSize(16);
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.text('DÉTAIL DES TRANSACTIONS', 25, yPosition + 5);
        yPosition += 20;
      } else {
        // En-tête du tableau des transactions (si pas d'overview)
        doc.setFontSize(16);
        doc.setTextColor(40, 40, 40);
        doc.text('DÉTAIL DES TRANSACTIONS', 20, yPosition);
        yPosition += 15;
      }
      
      // En-têtes du tableau des transactions avec fond
      doc.setFillColor(240, 240, 240);
      doc.rect(20, yPosition - 5, 170, 12, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.rect(20, yPosition - 5, 170, 12, 'S');
      
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      doc.setFont('helvetica', 'bold');
      doc.text('Date', 25, yPosition);
      doc.text('Description', 50, yPosition);
      doc.text('Catégorie', 105, yPosition);
      doc.text('Type', 145, yPosition);
      doc.text('Montant', 170, yPosition);
      yPosition += 15;
      
      // Données des transactions avec gestion des caractères spéciaux
      doc.setFontSize(9);
      
      if (financialData.recentTransactions && financialData.recentTransactions.length > 0) {
        financialData.recentTransactions.forEach((transaction, index) => {
          // Vérifier si on a besoin d'une nouvelle page
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
            
            // Répéter les en-têtes sur la nouvelle page
            doc.setFontSize(10);
            doc.setTextColor(60, 60, 60);
            doc.text('Date', 20, yPosition);
            doc.text('Description', 45, yPosition);
            doc.text('Catégorie', 100, yPosition);
            doc.text('Type', 140, yPosition);
            doc.text('Montant', 165, yPosition);
            doc.line(20, yPosition + 3, 190, yPosition + 3);
            yPosition += 10;
            doc.setFontSize(9);
          }
          
          // Couleur alternée pour les lignes
          if (index % 2 === 0) {
            doc.setFillColor(248, 248, 248);
            doc.rect(20, yPosition - 7, 170, 10, 'F');
          }
          
          try {
            // Date
            const date = transaction.date ? new Date(transaction.date).toLocaleDateString('fr-FR') : 'N/A';
            doc.setTextColor(60, 60, 60);
            doc.text(date, 20, yPosition);
            
            // Description (nettoyer les caractères spéciaux)
            let description = (transaction.description || '').replace(/[^\w\s\-.,]/g, '').trim();
            if (description.length > 20) {
              description = description.substring(0, 17) + '...';
            }
            if (!description) description = 'Sans description';
            doc.text(description, 45, yPosition);
            
            // Catégorie
            const category = (transaction.category || 'Non spécifié').replace(/[^\w\s\-]/g, '').trim();
            doc.text(category, 100, yPosition);
            
            // Type avec couleur
            const typeText = transaction.type === 'income' ? 'Revenu' : 'Dépense';
            if (transaction.type === 'income') {
              doc.setTextColor(0, 150, 0);
            } else {
              doc.setTextColor(200, 0, 0);
            }
            doc.text(typeText, 140, yPosition);
            
            // Montant
            const amount = Number(transaction.amount) || 0;
            const amountText = `${transaction.type === 'income' ? '+' : '-'}${formatCurrency(Math.abs(amount))}`;
            doc.text(amountText, 165, yPosition);
            
            yPosition += 12;
          } catch (transactionError) {
            console.error('Erreur lors du traitement de la transaction:', transaction, transactionError);
            doc.setTextColor(200, 0, 0);
            doc.text('Erreur transaction', 20, yPosition);
            yPosition += 12;
          }
        });
      } else {
        doc.setTextColor(100, 100, 100);
        doc.text('Aucune transaction trouvée', 20, yPosition);
      }
      
      // Pied de page
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${i} sur ${pageCount}`, 105, 290, { align: 'center' });
        doc.text('Généré par TASYIR - Gestionnaire financier personnel', 105, 295, { align: 'center' });
      }
      
      // Sauvegarder
      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `rapport_financier_${userName.replace(/\s+/g, '_')}_${dateStr}.pdf`;
      doc.save(fileName);
      
      console.log('✅ PDF simple généré avec succès');
      setSuccessMessage('PDF professionnel généré avec succès');
      setTimeout(() => setSuccessMessage(''), 3000);
      
    } catch (error) {
      console.error('❌ Erreur génération PDF simple:', error);
      setSuccessMessage('Impossible de générer le PDF. Vérifiez que jsPDF est installé.');
      setTimeout(() => setSuccessMessage(''), 5000);
    }
  };

  // Fonction de génération PDF côté client (fallback)
  const generateClientSidePdf = async () => {
    try {
      console.log('🔄 Génération PDF côté client...');
      
      // Vérifier que jsPDF est disponible
      if (typeof jsPDF === 'undefined') {
        throw new Error('jsPDF n\'est pas disponible');
      }
      
      // Récupérer les données des transactions
      const token = localStorage.getItem('token');
      if (!token) {
        throw new Error('Token d\'authentification manquant');
      }
      
      const headers = { Authorization: `Bearer ${token}` };
      
      console.log('📡 Récupération des données...');
      const [transactionsRes, overviewRes] = await Promise.all([
        axios.get('http://localhost:5000/api/transactions', { headers }), // Récupérer TOUTES les transactions
        axios.get('http://localhost:5000/api/questionnaire/overview', { headers })
      ]);

      const transactions = transactionsRes.data;
      const overview = overviewRes.data;

      console.log('📊 Données récupérées:', { 
        transactionsCount: transactions?.length || 0, 
        overview: overview 
      });

      // Créer le document PDF
      console.log('📄 Création du document PDF...');
      const doc = new jsPDF();
      
      // Configuration des polices et couleurs
      doc.setFont('helvetica');

      // En-tête professionnel
      doc.setFontSize(24);
      doc.setTextColor(40, 40, 40);
      doc.text('RAPPORT FINANCIER', 105, 25, { align: 'center' });
      
      doc.setFontSize(14);
      doc.setTextColor(100, 100, 100);
      doc.text('Relevé des transactions', 105, 35, { align: 'center' });

      // Informations utilisateur
      const { name } = getUserInfo();
      doc.setFontSize(12);
      doc.setTextColor(60, 60, 60);
      doc.text(`Utilisateur: ${name || 'Utilisateur'}`, 20, 50);
      doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, 20, 60);

      // Ligne de séparation
      doc.setDrawColor(200, 200, 200);
      doc.line(20, 70, 190, 70);

      // Résumé financier professionnel
      const totalIncome = Number(overview.total_revenus) || 0;
      const totalExpenses = Number(overview.total_depenses) || 0;
      const balance = totalIncome - totalExpenses;

      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('RÉSUMÉ FINANCIER', 20, 85);
      
      doc.setFontSize(12);
      doc.setTextColor(0, 150, 0); // Vert pour les revenus
      doc.text(`Total des revenus: ${formatCurrency(totalIncome)}`, 20, 100);
      
      doc.setTextColor(200, 0, 0); // Rouge pour les dépenses
      doc.text(`Total des dépenses: ${formatCurrency(totalExpenses)}`, 20, 110);
      
      if (balance >= 0) {
        doc.setTextColor(0, 150, 0); // Vert si positif
      } else {
        doc.setTextColor(200, 0, 0); // Rouge si négatif
      }
      doc.text(`Solde: ${formatCurrency(balance)}`, 20, 120);

      // Ligne de séparation
      doc.line(20, 130, 190, 130);

      // En-tête du tableau des transactions
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('DÉTAIL DES TRANSACTIONS', 20, 145);
      
      // En-têtes du tableau
      doc.setFontSize(10);
      doc.setTextColor(60, 60, 60);
      let yPosition = 160;
      
      doc.text('Date', 20, yPosition);
      doc.text('Description', 45, yPosition);
      doc.text('Catégorie', 100, yPosition);
      doc.text('Type', 140, yPosition);
      doc.text('Montant', 165, yPosition);
      
      // Ligne sous les en-têtes
      doc.line(20, yPosition + 3, 190, yPosition + 3);
      yPosition += 10;

      // Données des transactions avec gestion des caractères spéciaux
      doc.setFontSize(9);
      const transactionsToShow = Array.isArray(transactions) ? transactions : [];
      
      if (transactionsToShow.length === 0) {
        doc.setTextColor(100, 100, 100);
        doc.text('Aucune transaction trouvée', 20, yPosition);
      } else {
        transactionsToShow.forEach((transaction, index) => {
          // Vérifier si on a besoin d'une nouvelle page
          if (yPosition > 270) {
            doc.addPage();
            yPosition = 20;
            
            // Répéter les en-têtes sur la nouvelle page
            doc.setFontSize(10);
            doc.setTextColor(60, 60, 60);
            doc.text('Date', 20, yPosition);
            doc.text('Description', 45, yPosition);
            doc.text('Catégorie', 100, yPosition);
            doc.text('Type', 140, yPosition);
            doc.text('Montant', 165, yPosition);
            doc.line(20, yPosition + 3, 190, yPosition + 3);
            yPosition += 10;
            doc.setFontSize(9);
          }
          
          // Couleur alternée pour les lignes
          if (index % 2 === 0) {
            doc.setFillColor(248, 248, 248);
            doc.rect(20, yPosition - 7, 170, 10, 'F');
          }
          
          try {
            // Date
            const date = transaction.date ? new Date(transaction.date).toLocaleDateString('fr-FR') : 'N/A';
            doc.setTextColor(60, 60, 60);
            doc.text(date, 20, yPosition);
            
            // Description (nettoyer les caractères spéciaux)
            let description = (transaction.description || '').replace(/[^\w\s\-.,]/g, '').trim();
            if (description.length > 20) {
              description = description.substring(0, 17) + '...';
            }
            if (!description) description = 'Sans description';
            doc.text(description, 45, yPosition);
            
            // Catégorie
            const category = (transaction.category || 'Non spécifié').replace(/[^\w\s\-]/g, '').trim();
            doc.text(category, 100, yPosition);
            
            // Type avec couleur
            const typeText = transaction.type === 'income' ? 'Revenu' : 'Dépense';
            if (transaction.type === 'income') {
              doc.setTextColor(0, 150, 0);
            } else {
              doc.setTextColor(200, 0, 0);
            }
            doc.text(typeText, 140, yPosition);
            
            // Montant
            const amount = Number(transaction.amount) || 0;
            const amountText = `${transaction.type === 'income' ? '+' : '-'}${formatCurrency(Math.abs(amount))}`;
            doc.text(amountText, 165, yPosition);
            
            yPosition += 12;
          } catch (transactionError) {
            console.error('Erreur lors du traitement de la transaction:', transaction, transactionError);
            doc.setTextColor(200, 0, 0);
            doc.text('Erreur transaction', 20, yPosition);
            yPosition += 12;
          }
        });
      }

      // Pied de page
      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${i} sur ${pageCount}`, 105, 290, { align: 'center' });
        doc.text('Généré par TASYIR - Gestionnaire financier personnel', 105, 295, { align: 'center' });
      }

      // Télécharger
      console.log('💾 Sauvegarde du PDF...');
      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `rapport_financier_${(name || 'utilisateur').replace(/\s+/g, '_')}_${dateStr}.pdf`;
      
      try {
        doc.save(fileName);
        console.log('✅ PDF côté client généré avec succès');
        setSuccessMessage('PDF professionnel généré avec succès');
        setTimeout(() => setSuccessMessage(''), 3000);
      } catch (saveError) {
        console.error('❌ Erreur lors de la sauvegarde:', saveError);
        throw new Error('Impossible de sauvegarder le fichier PDF');
      }

    } catch (error) {
      console.error('❌ Erreur génération PDF côté client:', error);
      
      let errorMessage = 'Erreur lors de la génération du PDF côté client';
      
      if (error.message?.includes('jsPDF')) {
        errorMessage = 'Erreur: jsPDF n\'est pas disponible. Vérifiez que la bibliothèque est installée.';
      } else if (error.message?.includes('network') || error.code === 'ECONNREFUSED') {
        errorMessage = 'Impossible de récupérer les données. Vérifiez votre connexion.';
      } else if (error.message?.includes('token')) {
        errorMessage = 'Erreur d\'authentification. Veuillez vous reconnecter.';
      } else {
        errorMessage = `Erreur: ${error.message || 'Erreur inconnue'}`;
      }
      
      setSuccessMessage(errorMessage);
      setTimeout(() => setSuccessMessage(''), 5000);
    }
  };


  // Nouvelle fonction pour télécharger le rapport financier complet
  // Générateur PDF professionnel simple, lisible et sans emojis
  const generateProfessionalReport = async () => {
    try {
      // Récupération des données (mêmes endpoints que le Dashboard)
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};

      let overview = null;
      let goals = [];
      let transactions = [];
      try {
        // IMPORTANT: pour le graphe 12 mois il faut toutes les transactions
        const [overviewRes, goalsRes, allTxRes] = await Promise.all([
          axios.get('http://localhost:5000/api/questionnaire-overview/overview', { headers }),
          axios.get('http://localhost:5000/api/goals', { headers }),
          axios.get('http://localhost:5000/api/transactions', { headers })
        ]);
        overview = overviewRes.data || null;
        goals = goalsRes.data || [];
        transactions = Array.isArray(allTxRes.data) ? allTxRes.data : (allTxRes.data?.transactions || []);
        // Fallback: si l'endpoint complet échoue ou est vide, utiliser /recent
        if (!transactions || transactions.length === 0) {
          try {
            const recentRes = await axios.get('http://localhost:5000/api/transactions/recent', { headers });
            transactions = Array.isArray(recentRes.data) ? recentRes.data : (recentRes.data?.transactions || []);
          } catch {}
        }
      } catch (e) {
        // Fallback: utiliser le state actuel
        overview = overview || null;
        goals = financialData?.goals || [];
        transactions = (financialData?.recentTransactions && financialData.recentTransactions.length > 0)
          ? financialData.recentTransactions
          : (Array.isArray(financialData?.transactions) ? financialData.transactions : []);
      }

      const doc = new jsPDF();

      // Charger une police Unicode si dispo (NotoSans)
      const arrayBufferToBase64 = (buffer) => {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
        return btoa(binary);
      };
      try {
        if (!(typeof window !== 'undefined' && window.__NotoSansLoaded)) {
          const res = await fetch('/fonts/NotoSans-Regular.ttf');
          if (res.ok) {
            const b = await res.arrayBuffer();
            const b64 = arrayBufferToBase64(b);
            doc.addFileToVFS('NotoSans-Regular.ttf', b64);
            doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
            if (typeof window !== 'undefined') window.__NotoSansLoaded = true;
          }
        }
        doc.setFont('NotoSans', 'normal');
      } catch {
        doc.setFont('helvetica', 'normal');
      }

      // Si la police Unicode n'est pas chargée, normaliser le texte pour éviter les glyphes (supprimer accents/émoticônes)
      const unicodeReady = (typeof window !== 'undefined' && window.__NotoSansLoaded) ? true : false;
      const sanitizeText = (s) => {
        if (unicodeReady) return s || '';
        try {
          return (s ?? '').toString()
            .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // retire les accents
            .replace(/[\u{1F300}-\u{1FAFF}]/gu, ''); // retire les emojis
        } catch {
          return s || '';
        }
      };
      const __origText = doc.text.bind(doc);
      doc.text = (txt, ...rest) => {
        if (Array.isArray(txt)) {
          return __origText(txt.map(sanitizeText), ...rest);
        }
        return __origText(sanitizeText(txt), ...rest);
      };

      // Traduction minimale locale pour éviter une ReferenceError
      // Améliorable plus tard avec un mapping AR si nécessaire
      const TR = (fr) => fr;

      // Helpers
      const rightText = (text, xRight, y) => {
        const w = doc.getTextWidth(text);
        doc.text(text, xRight - w, y);
      };
      const line = (x1, y1, x2, y2) => { doc.setDrawColor(200); doc.line(x1, y1, x2, y2); };
      const title = (txt, y) => { doc.setFont('NotoSans', 'normal'); doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.text(txt, 20, y); };
      const section = (txt, y) => { doc.setFontSize(14); doc.setFont(undefined, 'bold'); doc.text(txt, 20, y); };
      const body = () => { doc.setFontSize(12); doc.setFont(undefined, 'normal'); };
      // Helpers table visuelles
      const drawHeaderRow = (xPositions, titles, y, h = 8) => {
        doc.setFillColor(245);
        doc.rect(20, y - 6, 170, h, 'F');
        doc.setFont(undefined, 'bold');
        titles.forEach((t, i) => doc.text(t, xPositions[i], y));
        doc.setFont(undefined, 'normal');
        line(20, y + 1, 190, y + 1);
        return y + 6;
      };
      const drawZebra = (y, h = 7, odd = false) => {
        doc.setFillColor(odd ? 252 : 248);
        doc.rect(20, y - 5.5, 170, h, 'F');
      };
      const parseAmount = (val) => {
        if (typeof val === 'number') return isFinite(val) ? val : 0;
        if (typeof val !== 'string') return 0;
        // Nettoyer devise et espaces
        let s = val.replace(/[^0-9,.-]/g, '').trim();
        // Si format européen 1.234,56 -> 1234.56
        const comma = s.lastIndexOf(',');
        const dot = s.lastIndexOf('.');
        if (comma > dot) {
          s = s.replace(/\./g, '').replace(',', '.');
        }
        const n = Number(s);
        return isNaN(n) ? 0 : n;
      };
      const parseSignedAmount = (val) => {
        // Conserve le signe si présent dans la chaîne
        if (typeof val === 'number') return val;
        if (typeof val !== 'string') return Number(val) || 0;
        const negative = /-/.test(val);
        const abs = parseAmount(val);
        return negative ? -abs : abs;
      };
      const getTxDate = (t) => {
        const raw = t?.date || t?.created_at || t?.createdAt || t?.dateOperation || t?.operation_date || t?.timestamp || null;
        if (!raw) return null;
        // Déjà une Date
        if (raw instanceof Date) return raw;
        // Timestamp numérique (ms ou s)
        if (typeof raw === 'number') {
          const ms = raw > 1e12 ? raw : raw * 1000; // heuristique
          const d = new Date(ms);
          return isNaN(d) ? null : d;
        }
        if (typeof raw !== 'string') {
          const d = new Date(raw);
          return isNaN(d) ? null : d;
        }
        const s = raw.trim();
        // ISO ou YYYY-MM-DD
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
          const d = new Date(s);
          return isNaN(d) ? null : d;
        }
        // DD/MM/YYYY ou DD-MM-YYYY
        const m = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
        if (m) {
          const [_, dd, mm, yyyy] = m;
          const d = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
          return isNaN(d) ? null : d;
        }
        // Fallback parsing natif
        const d = new Date(s);
        return isNaN(d) ? null : d;
      };
      const getTxType = (t) => (t.type || t.transaction_type || t.kind || '').toString().toLowerCase();
      const isIncomeTx = (t) => {
        const tp = getTxType(t);
        return tp === 'income' || tp === 'revenu' || tp === 'revenue' || tp === 'salaire' || tp === 'pay';
      };
      const isExpenseTx = (t) => {
        const tp = getTxType(t);
        if (tp === 'transfer' || tp === 'virement') return false; // ignorer
        // Considérer dépense si type explicite dépense OU type inconnu (par défaut)
        return tp === 'expense' || tp === 'depense' || tp === 'dépense' || (!isIncomeTx(t));
      };
      const getTxCategory = (t) => (t.categorie || t.category || t.nom_categorie || t.category_name || t.nom || t.label || 'Autre');

      // Coordonnées utilisateur (sous la ligne d'entête globale à y=20)
      const { name, email } = getUserInfo();
      const today = new Date();
      doc.setFontSize(11);
      const userTop = 28;
      doc.text(`${TR('Utilisateur:')} ${(name || '').trim()}`.trim(), 20, userTop);
      if (email) doc.text(`${TR('Email:')} ${email}`, 20, userTop + 7);
      doc.text(`${TR('Date de génération:')} ${today.toLocaleDateString('fr-FR')}`, 20, userTop + 14);
      line(20, userTop + 18, 190, userTop + 18);

      // Titre principal
      // Période couverte (mois courant)
      const periodStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const periodEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      doc.setFontSize(11);
      doc.text(`${TR('Période:')} ${periodStart.toLocaleDateString('fr-FR')} - ${periodEnd.toLocaleDateString('fr-FR')}`, 20, 58);

      title(TR('Résumé Financier'), 66);
      body();

      // Calculs basés sur les données utilisateur
      const incomeTotal = (Number(financialData.income) || Number(overview?.total_income) || 0);
      const expensesTotal = (Number(financialData.expenses) || Number(overview?.total_expenses) || 0);
      const net = incomeTotal - expensesTotal;
      const savingsRate = incomeTotal > 0 ? ((net / incomeTotal) * 100) : 0;
      const expenseRatio = incomeTotal > 0 ? ((expensesTotal / incomeTotal) * 100) : 0;
      const txCount = Array.isArray(transactions) ? transactions.length : 0;

      const yStart = 74;
      const labelX = 20;
      const valueRightX = 190;
      const rowH = 8;
      let y = yStart;
      const row = (label, value) => {
        doc.text(label, labelX, y);
        rightText(value, valueRightX, y);
        y += rowH;
      };

      row('Total des revenus:', formatCurrency(incomeTotal));
      row('Total des dépenses:', formatCurrency(expensesTotal));
      row('Solde net:', formatCurrency(net));
      row("Taux d'épargne:", `${savingsRate.toFixed(1)}%`);
      row('Ratio des dépenses:', `${expenseRatio.toFixed(1)}%`);
      row('Nombre de transactions:', `${txCount}`);

      y += 6;
      line(20, y, 190, y);
      y += 12;

      // Santé Financière
      section('Santé Financière', y);
      y += 10; body();

      const reserve = Number(overview?.reserve) || Number(financialData.reserve) || 0;
      const advisory = [];
      if (net < 0) advisory.push('Votre solde est négatif. Réduisez les dépenses ou augmentez vos revenus.');
      if (savingsRate < 20) advisory.push("Votre taux d'épargne est faible (<20%). Essayez d'augmenter votre épargne mensuelle.");
      if (reserve < expensesTotal) advisory.push('Votre réserve est inférieure à vos dépenses. Envisagez de l’augmenter.');
      if (advisory.length === 0) advisory.push('Votre situation est stable. Poursuivez vos bonnes pratiques.');

      const wrapText = (txt, maxWidth) => doc.splitTextToSize(txt, maxWidth);
      wrapText(advisory.join(' '), 170).forEach((lineTxt) => { doc.text(lineTxt, 20, y); y += 6; });
      // Espace supplémentaire avant la section Objectifs
      y += 8;


      // (Section Réserve en mois couverts retirée à la demande)

      // Objectifs (Top 3)
      section('Objectifs', y); y += 10; body();
      doc.setFont(undefined, 'bold');
      // En-tête aligné: Objectif | Cible | %
      doc.text('Objectif', 20, y);
      rightText('Cible', 170, y);
      rightText('%', 190, y);
      doc.setFont(undefined, 'normal');
      y += 7; line(20, y, 190, y); y += 7;
      // Préparer les objectifs (utiliser les vrais champs s'ils existent)
      const goalsMapped = (goals || []).map((g) => {
        const name = g.nom || g.name || g.titre || g.title || 'Objectif';
        const target = Number(
          g.target_amount ?? g.montant_cible ?? g.target ?? g.amount ?? 0
        );
        const current = Number(
          g.current_amount ?? g.montant_actuel ?? g.current ?? g.saved_amount ?? g.progress ?? 0
        );
        return { name, target, current };
      });
      const goalsTop = goalsMapped.slice(0, 3);
      if (goalsTop.length === 0) {
        doc.text('Aucun objectif actif', 20, y); y += 10;
      } else {
        goalsTop.forEach((g, idx) => {
          const pct = g.target > 0 ? (g.current / g.target * 100) : 0;
          const nameText = g.name || 'Objectif';
          const nameLine = doc.splitTextToSize(nameText, 110)[0];
          // Bande alternée pour lisibilité
          drawZebra(y, 7, idx % 2 === 1);
          doc.text(nameLine, 20, y);
          rightText(formatCurrency(Number(g.target || 0)), 170, y);
          rightText(`${pct.toFixed(1)}%`, 190, y);
          y += 7;
        });
        y += 5;
      }

      // Dépenses par catégorie (Top 5)
      section('Dépenses par catégorie', y); y += 10; body();
      // En-tête visuelle
      doc.setFont(undefined, 'bold');
      const catHeaderY = y;
      y = drawHeaderRow([20, 160], ['Catégorie', 'Montant / %'], y);
      doc.setFont(undefined, 'normal');
      y += 2;
      // Catégories de dépenses: utiliser byCategory si pertinent, sinon reconstruire (mois courant -> global -> overview)
      let catList = Array.isArray(byCategory) ? byCategory : [];
      // Normaliser d'éventuelles formes différentes de byCategory
      if (catList && catList.length > 0) {
        const normalizeCat = (c) => ({
          categorie: (c.categorie || c.category || c.nom_categorie || c.nom || c.name || c.label || 'Autre').toString(),
          montant: Number(c.montant ?? c.amount ?? c.total ?? c.value ?? 0) || 0
        });
        catList = catList.map(normalizeCat);
      }
      // Si byCategory existe mais que tout est nul/"Autre" ou sans montant, on considérera que ce n'est pas exploitable
      if (
        catList && catList.length > 0 &&
        catList.every(c => !Number(c.montant || c.amount || 0))
      ) {
        console.log('ℹ️ byCategory non exploitable (montants nuls) -> reconstruction depuis transactions/overview');
        catList = [];
      }
      if (!catList || catList.length === 0) {
        // Construire depuis les transactions réelles
        const isIncome = (t) => isIncomeTx(t);
        const isExpense = (t) => isExpenseTx(t);
        const groups = {};
        // Filtrer transactions sur le mois courant
        const inMonth = (d) => {
          const date = d ? new Date(d) : null;
          if (!date) return false;
          return date >= new Date(today.getFullYear(), today.getMonth(), 1) &&
                 date <= new Date(today.getFullYear(), today.getMonth() + 1, 0);
        };
        (transactions || []).forEach((t) => {
          if (!isExpense(t)) return; // seulement dépenses
          const when = getTxDate(t);
          if (!inMonth(when)) return;
          const cat = getTxCategory(t).toString();
          const rawAmt = (t.montant ?? t.amount ?? 0);
          const amt = Math.abs(parseAmount(rawAmt));
          if (!groups[cat]) groups[cat] = 0;
          groups[cat] += amt;
        });
        catList = Object.keys(groups).map((k) => ({ categorie: k, montant: groups[k] }));
        
        // Fallback: si le mois courant n'a rien, recalculer sur toutes les transactions
        if (!catList || catList.length === 0 || catList.every(c => !c.montant)) {
          const groupsAll = {};
          (transactions || []).forEach((t) => {
            if (!isExpense(t)) return;
            const cat = getTxCategory(t).toString();
            const rawAmt = (t.montant ?? t.amount ?? 0);
            const amt = Math.abs(parseAmount(rawAmt));
            if (!groupsAll[cat]) groupsAll[cat] = 0;
            groupsAll[cat] += amt;
          });
          catList = Object.keys(groupsAll).map((k) => ({ categorie: k, montant: groupsAll[k] }));
        }
        // Fallback supplémentaire: si toujours vide, utiliser les postes fixes d'overview (réels du client)
        if (!catList || catList.length === 0 || catList.every(c => !Number(c.montant || 0))) {
          const overviewCats = [
            { name: 'Loyer / Crédit logement', amount: Number(overview?.loyer || 0) },
            { name: 'Électricité', amount: Number(overview?.electricite || 0) },
            { name: 'Eau', amount: Number(overview?.eau || 0) },
            { name: 'Internet', amount: Number(overview?.internet || 0) },
            { name: 'Nourriture', amount: Number(overview?.nourriture || 0) },
            { name: 'Transport', amount: Number(overview?.transport || 0) },
            { name: 'Loisirs', amount: Number(overview?.loisirs || 0) },
            { name: 'Santé', amount: Number(overview?.sante || 0) }
          ];
          catList = overviewCats.filter(c => c.amount > 0).map(c => ({ categorie: c.name, montant: c.amount }));
        }
        // Trier desc
        catList.sort((a, b) => Number(b.montant || 0) - Number(a.montant || 0));
      }
      const top5 = catList.slice(0, 5);
      // Debug: journaliser ce qui est agrégé (aide au diagnostic si 0,00)
      try {
        console.log('📊 Debug catégories agrégées:', {
          countAll: catList.length,
          sample: catList.slice(0, 3),
          sumAll: (catList || []).reduce((s, c) => s + Number(c.montant || 0), 0)
        });
      } catch {}
      const totalExpForPct = (() => {
        const sumTop = top5.reduce((s, c) => s + Number(c.montant || c.amount || 0), 0);
        // Utiliser la somme des groupes du mois pour cohérence
        const sumAll = (catList || []).reduce((s, c) => s + Number(c.montant || c.amount || 0), 0);
        return sumAll > 0 ? sumAll : (expensesTotal > 0 ? expensesTotal : sumTop);
      })();
      if (top5.length === 0) {
        doc.text('Aucune donnée', 20, y); y += 10;
      } else {
        // Nettoyage des libellés (normalisation Unicode, suppression contrôles/zero-width/emojis)
        const sanitize = (s) => {
          try {
            return String(s ?? '')
              .normalize('NFKC')
              .replace(/[\x00-\x1F\x7F]/g, '') // contrôle ASCII
              .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C]/g, '') // zero-width/bidi
              .replace(/[\u{1F300}-\u{1FAFF}]/gu, '') // emojis courants
              .replace(/\s+/g, ' ')
              .trim();
          } catch { return String(s || '').trim(); }
        };

        top5.forEach((c, idx) => {
          const amount = Number(c.montant || c.amount || 0);
          const pct = totalExpForPct > 0 ? (amount / totalExpForPct * 100) : 0;
          const rawName = (c.categorie || c.category || 'Autre');
          const nameText = sanitize((typeof translateCategory === 'function') ? translateCategory(rawName) : rawName);
          const right = `${formatCurrency(amount)}  |  ${pct.toFixed(1)}%`;
          drawZebra(y, 7, idx % 2 === 1);
          doc.text(nameText, 20, y);
          rightText(right, 190, y);
          y += 7;
        });
        // Suppression des lignes "Total Top 5" (espacement léger à la place)
        y += 5;
      }

      // Transactions récentes (3 à 5)
      // Si l'espace est insuffisant sur la page 1, basculer sur une nouvelle page
      if (y > 200) {
        doc.addPage();
        y = 30;
      }
      section(TR('Transactions récentes'), y); y += 10; body();
      // En-tête visuelle
      doc.setFont(undefined, 'bold');
      y = drawHeaderRow([20, 60, 170], [TR('Date'), TR('Libellé'), TR('Montant')], y);
      doc.setFont(undefined, 'normal');
      y += 2;
      const recent = (transactions || []).slice(0, 5);
      if (recent.length === 0) {
        doc.text('Aucune transaction récente', 20, y); y += 10;
      } else {
        recent.forEach((t, idx) => {
          const d = t.date || t.created_at;
          const dateStr = d ? new Date(d).toLocaleDateString('fr-FR') : '';
          const sanitize = (s) => {
            try {
              return String(s ?? '')
                .normalize('NFKC')
                .replace(/[\x00-\x1F\x7F]/g, '') // contrôle ASCII
                .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C]/g, '') // zero-width/bidi
                .replace(/[\u{1F300}-\u{1FAFF}]/gu, '') // emojis
                .replace(/\s+/g, ' ')
                .trim();
            } catch { return String(s || '').trim(); }
          };
          const rawCat = (t.categorie || t.category || t.nom_categorie || t.category_name || 'Transaction');
          const label = sanitize((typeof translateCategory === 'function') ? translateCategory(rawCat) : rawCat);
          const amount = Number(t.amount || t.montant || 0);
          drawZebra(y, 7, idx % 2 === 1);
          doc.text(dateStr, 20, y);
          // Libellé tronqué si trop long
          const libMax = doc.splitTextToSize(label, 110);
          doc.text(libMax[0], 60, y);
          // montant coloré +/-
          if (amount < 0) doc.setTextColor(220, 38, 38); else doc.setTextColor(22, 163, 74);
          rightText(formatCurrency(Math.abs(amount)), 190, y);
          doc.setTextColor(0, 0, 0);
          y += 7;
          // Saut de page si on dépasse la zone imprimable en cours de liste
          if (y > 270) { doc.addPage(); y = 30; }
        });
        y += 5;
      }

      // Nouveaux graphiques/analyses annuels
      // Si l'espace est insuffisant, nouvelle page
      if (y > 220) {
        doc.addPage();
        // Barre et pied de page seront ajoutés plus tard
        y = 30;
      } else {
        y += 10;
      }

      // 12 mois: revenus vs dépenses
      section(TR('Évolution sur 12 mois'), y); y += 10; body();

      // Préparer agrégations sur 12 mois
      const months = [];
      const monthNames = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
      // Utiliser comme borne haute le mois de la DERNIÈRE transaction disponible (sinon, le mois courant)
      let baseDate = new Date();
      try {
        const dates = (transactions || [])
          .map((t) => getTxDate(t))
          .filter((d) => d && !isNaN(d));
        if (dates.length > 0) {
          baseDate = new Date(Math.max(...dates.map((d) => d.getTime())));
        }
      } catch {}
      for (let i = 11; i >= 0; i--) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
        months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`, income: 0, expense: 0 });
      }
      const idxByKey = new Map(months.map((m, i) => [m.key, i]));
      (transactions || []).forEach((t) => {
        const d = getTxDate(t);
        if (!d || isNaN(d)) return;
        const key = `${d.getFullYear()}-${d.getMonth()}`;
        if (!idxByKey.has(key)) return; // hors fenêtre 12 mois
        const i = idxByKey.get(key);
        const signed = parseSignedAmount(t.montant ?? t.amount ?? 0);
        if (isIncomeTx(t)) {
          months[i].income += Math.abs(signed);
        } else if (isExpenseTx(t)) {
          months[i].expense += Math.abs(signed);
        }
      });

      // Ajouter les dépenses fixes mensuelles (questionnaire) à chaque mois
      const fixedMonthlyExpenses = (
        Number(overview?.loyer || 0) +
        Number(overview?.electricite || 0) +
        Number(overview?.eau || 0) +
        Number(overview?.internet || 0) +
        Number(overview?.nourriture || 0) +
        Number(overview?.transport || 0) +
        Number(overview?.loisirs || 0) +
        Number(overview?.sante || 0)
      );
      // Ajouter champs fixes/variables pour le graphe
      // variable = dépenses agrégées par transactions
      // fixe n'est ajouté que pour les mois avec vraie activité (ne pas remplir le futur)
      months.forEach(m => {
        const variableOnly = Number(m.expense || 0);
        const isActive = (Number(m.income) > 0 || variableOnly > 0);
        const fixed = isActive ? (Number(fixedMonthlyExpenses) || 0) : 0;
        m.variable = Math.max(0, variableOnly);
        m.fixed = fixed;
        m.expense = m.variable + m.fixed;
      });

      // Fallback et échelle pour le graphe 12 mois
      const totalIncome12 = months.reduce((s, m) => s + m.income, 0);
      const totalExpense12 = months.reduce((s, m) => s + m.expense, 0);
      let maxVal = Math.max(1, ...months.map(m => Math.max(m.income, m.expense)));
      if (maxVal <= 1 && totalIncome12 === 0 && totalExpense12 === 0 && (!transactions || transactions.length === 0)) {
        // Utiliser les données d'overview si aucune transaction n'alimente le graphe
        const monthlyIncomeFallback = Number(overview?.questionnaireMonthlyIncome || financialData?.questionnaireMonthlyIncome || overview?.total_income || financialData?.income || 0) +
          Number(overview?.questionnaireExtraIncome || financialData?.questionnaireExtraIncome || 0);
        const monthlyFixedExpensesFallback = (
          Number(overview?.loyer || 0) +
          Number(overview?.electricite || 0) +
          Number(overview?.eau || 0) +
          Number(overview?.internet || 0) +
          Number(overview?.nourriture || 0) +
          Number(overview?.transport || 0) +
          Number(overview?.loisirs || 0) +
          Number(overview?.sante || 0)
        );
        if (monthlyIncomeFallback > 0 || monthlyFixedExpensesFallback > 0) {
          months.forEach(m => { m.income = monthlyIncomeFallback; m.expense = monthlyFixedExpensesFallback; });
          maxVal = Math.max(1, monthlyIncomeFallback, monthlyFixedExpensesFallback);
        }
      }

      // Préparer séries de mois
      // - Base: premier mois ACTIF (income>0 ou variable>0)
      // - Diagramme: occupe 12 emplacements à partir de ce premier mois (mois futurs vides autorisés)
      // - Tableau: seulement les mois ACTIFS (pas de mois futurs vides)
      const isActiveMonth = (m) => (Number(m.income) > 0 || Number(m.variable || 0) > 0);
      const firstIdx = months.findIndex(isActiveMonth);
      const monthsFromFirst = firstIdx !== -1 ? months.slice(firstIdx) : [];
      // Pour le tableau: uniquement mois actifs
      const monthsActiveOnly = monthsFromFirst.filter(isActiveMonth);
      // Pour le diagramme: remplir jusqu'à 12 mois en gardant les futurs vides
      let monthsToDrawChart = monthsFromFirst.slice(0, 12);
      while (monthsToDrawChart.length < 12 && monthsToDrawChart.length > 0) {
        const last = monthsToDrawChart[monthsToDrawChart.length - 1];
        const [yStr, mStr] = last.key.split('-');
        const yNum = Number(yStr); const mNum = Number(mStr);
        const next = new Date(yNum, mNum + 1, 1);
        monthsToDrawChart.push({
          key: `${next.getFullYear()}-${next.getMonth()}`,
          label: `${monthNames[next.getMonth()]} ${next.getFullYear()}`,
          income: 0, expense: 0, variable: 0, fixed: 0
        });
      }

      // Si aucun mois utile, sauter le graphe et le tableau
      if (monthsToDrawChart.length === 0) {
        y += 5; // petit espace avant la prochaine section
      } else {
      // Dessiner un graphe en bâtons: dépenses totales (fixes + variables) uniquement
      const chart = { x: 20, y, w: 170, h: 70 };
      // axes
      doc.setDrawColor(180);
      doc.line(chart.x, chart.y, chart.x, chart.y + chart.h);
      doc.line(chart.x, chart.y + chart.h, chart.x + chart.w, chart.y + chart.h);
      // échelle
      const expMax = Math.max(1, ...monthsToDrawChart.map(m => Number(m.expense || 0)));
      const barW = chart.w / monthsToDrawChart.length - 2;
      // barres dépenses totales (orange)
      monthsToDrawChart.forEach((m, k) => {
        const x = chart.x + k * (chart.w / monthsToDrawChart.length) + 1;
        doc.setFillColor(245, 158, 11); // amber-500
        const h = ((Number(m.expense || 0)) / expMax) * (chart.h - 10);
        doc.rect(x, chart.y + chart.h - h, barW, h, 'F');
        // labels: total au-dessus de la barre
        const total = Number(m.expense || 0);
        doc.setFontSize(7); doc.setTextColor(60);
        rightText(formatCurrency(total), x + barW, chart.y + chart.h - h - 2);
        doc.setTextColor(0);
      });
      // légende
      doc.setFontSize(10);
      doc.setTextColor(60);
      doc.text(TR('Dépenses totales par mois (fixes + variables)'), chart.x, chart.y - 4);
      // labels x (1 sur 3 pour lisibilité)
      doc.setFontSize(8);
      monthsToDrawChart.forEach((m, k) => {
        if (k % 3 === 0) {
          const x = chart.x + k * (chart.w / monthsToDrawChart.length) + 1;
          rightText(m.label, x + barW, chart.y + chart.h + 8);
        }
      });
      y = chart.y + chart.h + 20;

      // Tableau récap: uniquement mois ACTIFS (pas de mois futurs vides)
      // Commenter ce bloc si vous ne souhaitez pas l'afficher dans le PDF
      doc.setFontSize(9); body();
      const header = [TR('Mois'), TR('Revenus'), TR('Dépenses')];
      doc.setFont(undefined, 'bold');
      doc.text(header[0], 20, y);
      rightText(header[1], 115, y);
      rightText(header[2], 190, y);
      doc.setFont(undefined, 'normal');
      y += 6; line(20, y, 190, y); y += 6;
      // Note: inclut les dépenses fixes du questionnaire
      doc.setFontSize(9);
      monthsActiveOnly.forEach((m) => {
        doc.text(m.label, 20, y);
        rightText(formatCurrency(m.income), 115, y);
        rightText(formatCurrency(m.expense), 190, y);
        y += 6;
        if (y > 270) { doc.addPage(); y = 30; }
      });
      // Note sous le tableau des mois
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(TR('Note: Les dépenses incluent les charges fixes du questionnaire'), 20, y + 2);
      doc.setTextColor(0);
      y += 12;
      }

      // Top catégories de l'année (barres horizontales)
      section(TR('Top catégories (12 mois)'), y); y += 6; body();
      // Note: basé uniquement sur les transactions réelles de la période active (sans charges fixes)
      doc.setFontSize(8);
      doc.setTextColor(100);
      doc.text(TR('Note: Basé uniquement sur les transactions réelles de la période active (sans charges fixes du questionnaire)'), 20, y);
      doc.setTextColor(0);
      doc.setFontSize(10);
      y += 4;
      // Agrégation des catégories uniquement à partir des transactions RÉELLES dans la fenêtre active
      const catYear = {};
      // déterminer la fenêtre: du premier mois actif au mois courant
      let activeStartDate = null;
      if (Array.isArray(monthsFromFirst) && monthsFromFirst.length > 0) {
        const [ys, ms] = String(monthsFromFirst[0].key || '').split('-');
        const y0 = Number(ys); const m0 = Number(ms);
        if (!isNaN(y0) && !isNaN(m0)) activeStartDate = new Date(y0, m0, 1);
      }
      const activeEndDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0);
      (transactions || []).forEach((t) => {
        if (isIncomeTx(t)) return;
        const when = t.date || t.created_at;
        const d = when ? new Date(when) : null;
        if (!d || isNaN(d)) return;
        // si fenêtre active connue, filtrer dedans; sinon, garder les 12 derniers mois classiques
        const d12 = new Date(baseDate.getFullYear(), baseDate.getMonth() - 11, 1);
        const inActiveWindow = activeStartDate ? (d >= activeStartDate && d <= activeEndDate) : (d >= d12);
        if (!inActiveWindow) return;
        const cat = (t.categorie || t.category || 'Autre').toString();
        const val = Math.abs(parseAmount(t.montant ?? t.amount ?? 0));
        catYear[cat] = (catYear[cat] || 0) + val;
      });
      const sanitizeName = (s) => {
        try {
          return String(s || '')
            .replace(/[\x00-\x1F\x7F]/g, '')
            .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
            .replace(/\s+/g, ' ')
            .trim();
        } catch { return String(s || '').trim(); }
      };
      const catYearArr = Object.keys(catYear).map(k => ({ name: sanitizeName((typeof translateCategory === 'function') ? translateCategory(k) : k), val: catYear[k] }))
        .sort((a, b) => b.val - a.val).slice(0, 5);
      const barArea = { x: 20, y, w: 170 };
      const maxCat = Math.max(1, ...catYearArr.map(c => c.val));
      catYearArr.forEach((c, i) => {
        const yy = barArea.y + i * 10;
        doc.setFont(undefined, 'normal'); doc.setFontSize(10);
        doc.text(c.name, barArea.x, yy + 6);
        const bw = (c.val / maxCat) * 100;
        doc.setFillColor(16, 185, 129);
        doc.rect(barArea.x + 70, yy, bw, 6, 'F');
        rightText(formatCurrency(c.val), barArea.x + barArea.w, yy + 6);
      });
      y = barArea.y + catYearArr.length * 10 + 10;

      // En‑tête: nom du site + titre sur TOUTES les pages
      const addHeaderAllPages = (siteName, title) => {
        const pageCount = doc.getNumberOfPages();
        for (let p = 1; p <= pageCount; p++) {
          doc.setPage(p);
          doc.setFontSize(10);
          doc.text(siteName, 20, 15);
          // Titre à droite
          doc.setFontSize(10);
          rightText(title, 190, 15);
          // Ligne séparatrice
          line(20, 20, 190, 20);
        }
      };

      // Pied de page: nom du site + pagination sur TOUTES les pages
      const addFooterAllPages = (siteName) => {
        const pageCount = doc.getNumberOfPages();
        for (let p = 1; p <= pageCount; p++) {
          doc.setPage(p);
          line(20, 285, 190, 285);
          doc.setFontSize(10);
          doc.text(siteName, 20, 292);
          rightText(`Page ${p}/${pageCount}`, 190, 292);
        }
      };
      // Appliquer en‑tête puis pied de page
      addHeaderAllPages('TASYIR', TR('Rapport financier'));
      addFooterAllPages(TR('TASYIR - Rapport financier'));

      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `rapport_financier_pro_${(name || 'utilisateur').replace(/\s+/g, '_')}_${dateStr}.pdf`;
      doc.save(fileName);
      setSuccessMessage('Rapport professionnel généré avec succès');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (e) {
      console.error('❌ Erreur génération du rapport professionnel:', e);
      setSuccessMessage('Erreur lors de la génération du rapport professionnel');
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  const handleDownloadFinancialReport = async (month, options = {}) => {
    try {
      console.log('🔄 Génération du rapport financier complet...');
      
      const token = localStorage.getItem('token');
      console.log('🔑 Token trouvé:', token ? 'Oui' : 'Non');
      
      if (!token) {
        console.error('❌ Token manquant');
        setSuccessMessage('Token d\'authentification manquant');
        setTimeout(() => setSuccessMessage(''), 4000);
        return;
      }

      console.log('📡 Appel de l\'API rapport financier...');
      console.log('🌐 URL:', 'http://localhost:5000/api/reports/financial');
      console.log('🔐 Headers:', { Authorization: `Bearer ${token.substring(0, 20)}...` });
      
      const langParam = (lang === 'ar' ? 'ar' : 'fr');
      const base = 'http://localhost:5000/api/reports/financial';
      const url = month 
        ? `${base}?month=${encodeURIComponent(month)}&lang=${encodeURIComponent(langParam)}`
        : `${base}?lang=${encodeURIComponent(langParam)}`;
      const response = await axios.get(url, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('✅ Réponse reçue:', response.status);
      
      if (response.status !== 200) {
        throw new Error(`Erreur HTTP: ${response.status}`);
      }

      // Vérifier le type de contenu renvoyé
      const contentType = response.headers?.['content-type'] || response.headers?.get?.('content-type') || '';
      if (!contentType.includes('application/pdf')) {
        console.warn('⚠️ Type de contenu inattendu:', contentType);
        throw new Error('Le serveur n\'a pas renvoyé un PDF');
      }

      const blob = new Blob([response.data], { type: 'application/pdf' });
      console.log('📄 Blob créé:', blob.size, 'bytes');
      
      if (blob.size === 0) {
        throw new Error('Le fichier PDF généré est vide');
      }

      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const { name } = getUserInfo();
      const dateStr = new Date().toISOString().split('T')[0];
      a.download = `rapport_financier_complet_${(name || 'utilisateur').replace(/\s+/g, '_')}_${dateStr}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);
      
      console.log('✅ Rapport financier téléchargé avec succès');
      setSuccessMessage('Rapport financier téléchargé avec succès');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (error) {
      console.error('❌ Erreur téléchargement rapport:', error);
      if (options.disableFallbacks) {
        throw error;
      }
      console.error('❌ Détails erreur:', {
        message: error.message,
        status: error.response?.status,
        statusText: error.response?.statusText,
        data: error.response?.data,
        code: error.code
      });

      // Message d'information avant fallback
      setSuccessMessage('Service de rapport indisponible. Génération locale du PDF...');
      setTimeout(() => setSuccessMessage(''), 2500);

      // Fallback 1: génération côté client complète
      try {
        await generateClientSidePdf();
        return;
      } catch (clientErr) {
        console.warn('⚠️ Fallback client échoué:', clientErr?.message);
      }

      // Fallback 2: génération ultra-simple
      try {
        await generateSimplePdf();
        return;
      } catch (simpleErr) {
        console.error('❌ Fallback simple échoué:', simpleErr?.message);
      }

      // Si tous les fallback échouent, afficher un message détaillé
      let errorMessage = 'Erreur lors de la génération du rapport.';
      if (error.code === 'ECONNREFUSED') {
        errorMessage = 'Impossible de se connecter au serveur. Vérifiez que le backend est démarré.';
      } else if (error.response?.status === 401) {
        errorMessage = 'Session expirée. Veuillez vous reconnecter.';
        navigate('/login');
      } else if (error.response?.status === 404) {
        errorMessage = error.response?.data?.message || 'Le rapport n\'est pas disponible pour ce mois.';
      } else if (error.response?.status === 500) {
        errorMessage = 'Erreur serveur lors de la génération du rapport.';
      } else if (error.message?.includes('empty')) {
        errorMessage = 'Le rapport est vide. Aucune donnée à afficher.';
      } else if (error.response?.data?.message) {
        errorMessage = `Erreur: ${error.response.data.message}`;
      }

      setSuccessMessage(errorMessage);
      setTimeout(() => setSuccessMessage(''), 5000);
    }
  };

  // Fonction simple pour envoyer un email de notification
  const sendNotificationEmail = (title, message) => {
    try {
      const { name, email } = getUserInfo();
      const userName = name || 'Utilisateur';
      const userEmail = email || '';
      
      if (!userEmail) {
        setSuccessMessage('Aucune adresse email trouvée dans votre profil');
        setTimeout(() => setSuccessMessage(''), 3000);
        return;
      }
      
      // Créer le contenu de l'email
      const subject = `🔔 ${title}`;
      const body = `
Bonjour ${userName},

${message}

Date: ${new Date().toLocaleDateString('fr-FR')}

---
TASYIR - Gestionnaire Financier Personnel
      `;
      
      // Créer le lien mailto
      const mailtoLink = `mailto:${userEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      // Ouvrir le client email
      window.open(mailtoLink, '_blank');
      
      setSuccessMessage('Client email ouvert - vous pouvez envoyer la notification');
      setTimeout(() => setSuccessMessage(''), 3000);
      
    } catch (error) {
      console.error('❌ Erreur envoi email:', error);
      setSuccessMessage('Erreur lors de l\'ouverture du client email');
      setTimeout(() => setSuccessMessage(''), 3000);
    }
  };

  // Enregistrer une alerte côté backend (anti-duplication quotidienne)
  const postBackendWarningOnce = async (title, message) => {
    try {
      const todayKey = new Date().toISOString().split('T')[0];
      const storageKey = 'warningsSent';
      const sent = JSON.parse(localStorage.getItem(storageKey) || '{}');
      const daily = sent[todayKey] || {};
      const hash = `${title}`;
      if (daily[hash]) return; // déjà envoyée aujourd'hui

      const token = localStorage.getItem('token');
      if (!token) return;

      await axios.post('http://localhost:5000/api/notifications', {
        title,
        message,
        type: 'warning',
        priority: 'high'
      }, { headers: { Authorization: `Bearer ${token}` } });

      // marquer comme envoyée
      daily[hash] = true;
      sent[todayKey] = daily;
      localStorage.setItem(storageKey, JSON.stringify(sent));

      // rafraîchir la liste locale
      await refreshNotifications();
    } catch (e) {
      console.warn('⚠️ Impossible d\'envoyer l\'alerte au backend:', e?.message);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('fr-MA', {
      style: 'currency',
      currency: 'MAD'
    }).format(amount);
  };

  const getProgressPercentage = (current, target) => {
    return Math.min((current / target) * 100, 100);
  };

  const generateFinancialAdvice = (financialData, overview) => {
    const advice = [];
    
    // Conseils basés sur le solde
    if (financialData.balance < 0) {
      advice.push({
        type: 'warning',
        title: 'Solde négatif détecté',
        message: 'Votre solde est négatif. Considérez réduire vos dépenses ou augmenter vos revenus.',
        timestamp: new Date()
      });
    } else if (financialData.balance < 1000) {
      advice.push({
        type: 'info',
        title: 'Solde faible',
        message: 'Votre solde est faible. Pensez à épargner davantage pour votre sécurité financière.',
        timestamp: new Date()
      });
    }

    // Conseils basés sur les dépenses essentielles
    const billsSum = (overview?.electricite || 0) + (overview?.eau || 0) + (overview?.internet || 0);
    const essentialExpenses = (overview?.loyer || 0) + billsSum + (overview?.nourriture || 0) + (overview?.transport || 0) + 
                             (overview?.sante || 0);
    
    if (essentialExpenses > 0) {
      const essentialExpensesPercentage = (essentialExpenses / financialData.income) * 100;
      
      if (essentialExpensesPercentage > 70) {
        advice.push({
          type: 'warning',
          title: 'Dépenses essentielles élevées',
          message: `Vos dépenses essentielles représentent ${essentialExpensesPercentage.toFixed(1)}% de vos revenus. Considérez optimiser vos coûts fixes.`,
          timestamp: new Date()
        });
      } else if (essentialExpensesPercentage > 50) {
        advice.push({
          type: 'info',
          title: 'Dépenses essentielles modérées',
          message: `Vos dépenses essentielles représentent ${essentialExpensesPercentage.toFixed(1)}% de vos revenus. C'est acceptable mais surveillez les augmentations.`,
          timestamp: new Date()
        });
      } else {
        advice.push({
          type: 'success',
          title: 'Dépenses essentielles bien gérées',
          message: `Vos dépenses essentielles représentent ${essentialExpensesPercentage.toFixed(1)}% de vos revenus. Excellente gestion !`,
          timestamp: new Date()
        });
      }

      // Conseils sur le solde après dépenses essentielles
      const remainingAfterEssentials = financialData.balance + essentialExpenses;
      if (remainingAfterEssentials < 500) {
        advice.push({
          type: 'warning',
          title: 'Solde faible après dépenses essentielles',
          message: `Après vos dépenses essentielles, il vous reste ${formatCurrency(remainingAfterEssentials)}. Pensez à épargner davantage.`,
          timestamp: new Date()
        });
      }
    }

    // Conseils basés sur les dépenses
    if (financialData.expenses > financialData.income * 0.8) {
      advice.push({
        type: 'warning',
        title: 'Dépenses élevées',
        message: 'Vos dépenses représentent plus de 80% de vos revenus. Considérez réduire vos dépenses non essentielles.',
        timestamp: new Date()
      });
    }

    // Conseils basés sur l'épargne
    if (financialData.savings < financialData.income * 0.2) {
      advice.push({
        type: 'info',
        title: 'Épargne insuffisante',
        message: 'Votre capacité d\'épargne est faible. Essayez d\'épargner au moins 20% de vos revenus.',
        timestamp: new Date()
      });
    }

    // Alerte 1: Budget restant < charges fixes mensuelles (loyer + élec + eau + internet)
    try {
      const fixedCharges =
        (Number(overview?.loyer) || 0) +
        (Number(overview?.electricite) || 0) +
        (Number(overview?.eau) || 0) +
        (Number(overview?.internet) || 0);
      const budgetRemaining = Number(financialData?.balance) || 0; // solde calculé dans le dashboard

      if (fixedCharges > 0 && budgetRemaining < fixedCharges) {
        const title = 'Budget restant insuffisant pour les charges fixes';
        const message = `Votre budget restant (${formatCurrency(budgetRemaining)}) est inférieur au total de vos charges fixes (${formatCurrency(fixedCharges)}). Pensez à ajuster vos dépenses.`;
        advice.push({ type: 'warning', title, message, timestamp: new Date() });
        // Essayer d\'enregistrer côté serveur (une fois par jour)
        postBackendWarningOnce(title, message);
      }
    } catch (e) {
      console.warn('⚠️ Calcul alerte charges fixes:', e?.message);
    }

    // Alerte 2: Budget restant < épargne mensuelle requise pour les objectifs actifs
    try {
      const activeGoals = Array.isArray(financialData?.goals) ? financialData.goals.filter(g => (g.status || 'active') === 'active') : [];
      let monthlyNeeded = 0;
      if (activeGoals.length > 0) {
        const today = new Date();
        monthlyNeeded = activeGoals.reduce((sum, g) => {
          const target = Number(g.target_amount || g.montant_cible || g.amount || 0);
          const current = Number(g.current_amount || g.montant_actuel || g.progress || 0);
          const remaining = Math.max(0, target - current);
          // due date
          const due = g.dueDate || g.due_date || g.target_date;
          let monthsRemaining = 12; // défaut
          if (due) {
            const dueDate = new Date(due);
            monthsRemaining = Math.max(1, (dueDate.getFullYear() - today.getFullYear()) * 12 + (dueDate.getMonth() - today.getMonth()));
          }
          const monthly = remaining / monthsRemaining;
          return sum + (isFinite(monthly) ? monthly : 0);
        }, 0);
      }
      const budgetRemaining = Number(financialData?.balance) || 0;
      if (monthlyNeeded > 0 && budgetRemaining < monthlyNeeded) {
        const title = 'Budget insuffisant pour couvrir les objectifs en cours';
        const message = `Votre budget restant (${formatCurrency(budgetRemaining)}) est inférieur à l\'épargne mensuelle requise (${formatCurrency(monthlyNeeded)}) pour vos objectifs actifs. Révisez votre budget ou vos échéances.`;
        advice.push({ type: 'warning', title, message, timestamp: new Date() });
        postBackendWarningOnce(title, message);
      }
    } catch (e) {
      console.warn('⚠️ Calcul alerte objectifs:', e?.message);
    }

    // Conseils détaillés basés sur les objectifs
    if (financialData.goals && financialData.goals.length > 0) {
      const activeGoals = financialData.goals.filter(goal => goal.status === 'active');
      const completedGoals = financialData.goals.filter(goal => goal.status === 'completed');
      
      if (activeGoals.length > 0) {
        // Analyser chaque objectif actif
        activeGoals.forEach(goal => {
          const progress = goal.current_amount || 0;
          const target = goal.target_amount || 0;
          const progressPercentage = target > 0 ? (progress / target) * 100 : 0;
          const remaining = target - progress;
          
          if (progressPercentage >= 100) {
            advice.push({
              type: 'success',
              title: `Objectif atteint : ${goal.name}`,
              message: `Félicitations ! Vous avez atteint votre objectif "${goal.name}". Vous pouvez le marquer comme terminé.`,
              timestamp: new Date()
            });
          } else if (progressPercentage >= 75) {
            advice.push({
              type: 'success',
              title: `Objectif presque atteint : ${goal.name}`,
              message: `Vous êtes à ${progressPercentage.toFixed(1)}% de votre objectif "${goal.name}". Plus que ${formatCurrency(remaining)} à épargner !`,
              timestamp: new Date()
            });
          } else if (progressPercentage >= 50) {
            advice.push({
              type: 'info',
              title: `Objectif en cours : ${goal.name}`,
              message: `Vous êtes à ${progressPercentage.toFixed(1)}% de votre objectif "${goal.name}". Continuez vos efforts !`,
              timestamp: new Date()
            });
          } else if (progressPercentage >= 25) {
            advice.push({
              type: 'info',
              title: `Objectif en progression : ${goal.name}`,
              message: `Vous avez commencé votre objectif "${goal.name}" (${progressPercentage.toFixed(1)}%). Gardez le rythme !`,
              timestamp: new Date()
            });
          } else {
            advice.push({
              type: 'warning',
              title: `Objectif à relancer : ${goal.name}`,
              message: `Votre objectif "${goal.name}" est à ${progressPercentage.toFixed(1)}%. Pensez à épargner régulièrement.`,
              timestamp: new Date()
            });
          }
        });

        // Conseils sur la répartition des objectifs
        if (activeGoals.length > 1) {
          const totalTarget = activeGoals.reduce((sum, goal) => sum + (goal.target_amount || 0), 0);
          const totalCurrent = activeGoals.reduce((sum, goal) => sum + (goal.current_amount || 0), 0);
          const overallProgress = totalTarget > 0 ? (totalCurrent / totalTarget) * 100 : 0;
          
          advice.push({
            type: 'info',
            title: 'Progression globale des objectifs',
            message: `Vous avez ${activeGoals.length} objectifs actifs avec une progression globale de ${overallProgress.toFixed(1)}%.`,
            timestamp: new Date()
          });
        }
      }

      if (completedGoals.length > 0) {
        advice.push({
          type: 'success',
          title: 'Objectifs accomplis',
          message: `Félicitations ! Vous avez accompli ${completedGoals.length} objectif(s). Continuez sur cette lancée !`,
          timestamp: new Date()
        });
      }
    }

    // Conseils sur les transactions récentes
    if (financialData.recentTransactions && financialData.recentTransactions.length > 0) {
      const recentExpenses = financialData.recentTransactions
        .filter(t => t.type === 'expense')
        .slice(0, 5); // 5 dernières dépenses
      
      if (recentExpenses.length > 0) {
        const totalRecentExpenses = recentExpenses.reduce((sum, t) => sum + Number(t.amount), 0);
        const avgRecentExpense = totalRecentExpenses / recentExpenses.length;
        
        if (avgRecentExpense > 500) {
          advice.push({
            type: 'warning',
            title: 'Dépenses récentes élevées',
            message: `Vos dépenses récentes sont en moyenne de ${formatCurrency(avgRecentExpense)}. Surveillez vos dépenses quotidiennes.`,
            timestamp: new Date()
          });
        }
      }
    }

    // Conseils généraux si pas assez de conseils spécifiques
    if (advice.length < 3) {
      if (financialData.balance > 5000) {
        advice.push({
          type: 'success',
          title: 'Situation financière excellente',
          message: 'Votre situation financière est excellente ! Continuez à maintenir de bonnes habitudes.',
          timestamp: new Date()
        });
      } else if (advice.length === 0) {
        advice.push({
          type: 'success',
          title: 'Situation financière stable',
          message: 'Votre situation financière semble stable. Continuez à maintenir de bonnes habitudes !',
          timestamp: new Date()
        });
      }
    }

    return advice;
  };

  const getCategoryBadgeClass = (category) => {
    const colors = {
      'Salaire': 'badge-success',
      'Revenus': 'badge-primary',
      'Alimentation': 'badge-warning',
      'Transport': 'badge-primary',
      'Loisirs': 'badge-error',
      'Santé': 'badge-error',
      'Logement': 'badge-primary'
    };
    return colors[category] || 'badge-primary';
  };

  // Fonction pour obtenir le nom d'affichage d'une catégorie (gère les catégories personnalisées)
  const getCategoryDisplayName = (category) => {
    // Si c'est une catégorie standard, utiliser la traduction
    if (category && (category.startsWith('category.') || category.startsWith('questionnaire.'))) {
      return t(category, category.split('.').pop());
    }
    
    // Si c'est une catégorie personnalisée (pas dans la liste des catégories standard)
    const standardCategories = ['loyer', 'electricite', 'eau', 'internet', 'nourriture', 'transport', 'loisirs', 'sante'];
    if (category && !standardCategories.includes(category.toLowerCase())) {
      // Retourner le nom de la catégorie personnalisée tel quel (avec première lettre en majuscule)
      return category.charAt(0).toUpperCase() + category.slice(1).toLowerCase();
    }
    
    // Sinon, utiliser la traduction normale
    return translateCategory(category);
  };

  // Traduction des catégories pour l'affichage
  const translateCategory = (category) => {
    // Si la catégorie est déjà une clé de traduction (commence par 'category.' ou 'questionnaire.')
    if (category && (category.startsWith('category.') || category.startsWith('questionnaire.'))) {
      return t(category, category.split('.').pop()); // Utiliser la clé de traduction directement
    }
    
    const translations = {
      'Loyer': 'category.loyer',
      'Électricité': 'category.electricite',
      'Eau': 'category.eau',
      'Internet': 'category.internet',
      'Nourriture': 'category.nourriture',
      'Transport': 'category.transport',
      'Loisirs': 'category.loisirs',
      'Santé': 'category.sante',
      // Ajout des versions avec accents et variations
      'Electricite': 'category.electricite',
      'Sante': 'category.sante',
      // Versions en minuscules
      'loyer': 'category.loyer',
      'électricité': 'category.electricite',
      'eau': 'category.eau',
      'internet': 'category.internet',
      'nourriture': 'category.nourriture',
      'transport': 'category.transport',
      'loisirs': 'category.loisirs',
      'santé': 'category.sante',
      'sante': 'category.sante',
      'electricite': 'category.electricite',
      // Noms composés
      'Nourriture / Courses': 'questionnaire.foodLabel',
      'Loyer / Crédit logement': 'questionnaire.rentLabel'
    };
    
    const translationKey = translations[category] || `category.${category.toLowerCase()}`;
    return t(translationKey, category);
  };

  const handleManageExpenses = () => {
    navigate('/edit-expenses');
  };

  // Fusionne deux listes de notifications en supprimant les doublons (clé: type+title+message)
  const mergeNotificationsUnique = (a = [], b = []) => {
    const key = (n) => `${n.type || ''}|${n.title || ''}|${n.message || ''}`;
    const seen = new Set();
    const out = [];
    [...a, ...b].forEach(n => {
      if (!n) return;
      const k = key(n);
      if (!seen.has(k)) {
        seen.add(k);
        out.push(n);
      }
    });
    return out;
  };

  // Rafraîchir les notifications au montage
  useEffect(() => {
    refreshNotifications();
  }, []);

  // Rafraîchir les notifications quand les données changent (objectifs, overview, revenus/dépenses)
  useEffect(() => {
    // Petite temporisation pour laisser les setState se propager
    const id = setTimeout(() => refreshNotifications(), 200);
    return () => clearTimeout(id);
  }, [overviewData, financialData.income, financialData.expenses, financialData.goals?.length]);

  // Rafraîchir quand l'utilisateur ouvre la fenêtre de notifications
  useEffect(() => {
    if (showNotifications) {
      refreshNotifications();
    }
  }, [showNotifications]);

  // Sauvegarder l'état du modal salary dans localStorage
  useEffect(() => {
    localStorage.setItem('showSalaryModal', showSalaryModal.toString());
  }, [showSalaryModal]);

  const refreshNotifications = async () => {
    try {
      // Récupérer les notifications du backend
      const token = localStorage.getItem('token');
      if (token) {
        const response = await axios.get('http://localhost:5000/api/notifications', {
          headers: { Authorization: `Bearer ${token}` }
        });
        
        if (response.data && response.data.length > 0) {
          console.log('📧 Notifications backend récupérées:', response.data.length);
          // Normaliser le champ de date pour l'UI/compteur
          const mapped = response.data.map(n => ({
            ...n,
            timestamp: n.timestamp || n.created_at
          }));
          // Générer les avertissements côté client et fusionner pour ne pas les perdre
          let clientWarnings = [];
          if (financialData && overviewData) {
            clientWarnings = generateFinancialAdvice(financialData, overviewData);
            // Garder uniquement les warnings (les infos/success du client sont déjà couvertes ailleurs)
            clientWarnings = clientWarnings.filter(n => n.type === 'warning');
          }
          const combined = mergeNotificationsUnique(mapped, clientWarnings);
          setNotifications(combined);
          computeUnreadCount(combined);
          return;
        }
      }
    } catch (error) {
      console.error('❌ Erreur récupération notifications backend:', error);
    }
    
    // Fallback: générer les notifications côté frontend
    if (financialData && overviewData) {
      const financialAdvice = generateFinancialAdvice(financialData, overviewData);
      // Fusionner avec l'existant pour éviter un clignotement
      setNotifications(prev => {
        const merged = mergeNotificationsUnique(prev, financialAdvice);
        computeUnreadCount(merged);
        return merged;
      });
    }
  };

  // Calcul du nombre de notifications non lues (compte uniquement celles du backend)
  const computeUnreadCount = (notifs) => {
    try {
      // Ne compter que les notifications backend (persistées):
      // - celles qui ont un champ is_read (backend) OU
      // - celles qui ont created_at (backend)
      const raw = Array.isArray(notifs) ? notifs : notifications;
      const items = (raw || []).filter(n => (typeof n?.is_read !== 'undefined') || n?.created_at);

      if (!items || items.length === 0) {
        setUnreadCount(0);
        return;
      }

      if (items.some(n => typeof n?.is_read !== 'undefined')) {
        const count = items.filter(n => !n?.is_read).length;
        setUnreadCount(count);
        return;
      }

      // Fallback basé sur le dernier timestamp lu
      const stored = JSON.parse(localStorage.getItem('lastNotificationsRead') || '{}');
      const lastReadTs = Number(stored.timestamp) || 0;
      const count = items.filter(n => {
        const ts = n?.timestamp || n?.created_at;
        return ts && new Date(ts).getTime() > lastReadTs;
      }).length;
      setUnreadCount(count);
    } catch {
      setUnreadCount(0);
    }
  };

  // Recalculer à chaque mise à jour des notifications ou ouverture/fermeture
  useEffect(() => {
    computeUnreadCount(notifications);
  }, [notifications, showNotifications]);

  // Handler appelé par le composant Notification quand l'utilisateur lit
  const handleNotificationRead = async () => {
    try {
      // Enregistrer localement
      localStorage.setItem('lastNotificationsRead', JSON.stringify({ timestamp: Date.now() }));
      // Marquer toutes comme lues côté backend
      const token = localStorage.getItem('token');
      if (token) {
        await axios.put('http://localhost:5000/api/notifications/mark-all-read', {}, {
          headers: { Authorization: `Bearer ${token}` }
        });
        // Rafraîchir les notifications depuis le serveur pour refléter is_read
        await refreshNotifications();
      }
    } catch (e) {
      console.warn('⚠️ Impossible de marquer toutes les notifications comme lues côté serveur:', e?.message);
    }
    computeUnreadCount(notifications);
  };

  // Fonction pour récupérer les données du dashboard
  const fetchData = async () => {
    console.log('📊 DASHBOARD: fetchData appelée - VERSION CORRIGÉE');
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [overviewRes, goalsRes, transactionsRes, transactionsByCategoryRes, transactionsFullRes] = await Promise.all([
        axios.get('http://localhost:5000/api/questionnaire-overview/overview', { headers }),
        axios.get('http://localhost:5000/api/goals', { headers }),
        axios.get('http://localhost:5000/api/transactions/recent', { headers }),
        axios.get('http://localhost:5000/api/transactions/by-category?period=month', { headers }),
        axios.get('http://localhost:5000/api/transactions', { headers })
      ]);

      const overview = overviewRes.data || null;
      const goals = goalsRes.data || [];
      const recentTransactions = transactionsRes.data || [];
      const allTransactions = Array.isArray(transactionsFullRes.data)
        ? transactionsFullRes.data
        : (transactionsFullRes.data?.transactions || []);
      const transactionsByCategory = Array.isArray(transactionsByCategoryRes.data)
        ? transactionsByCategoryRes.data
        : (transactionsByCategoryRes.data?.data || []);

      // Détection d'objectifs atteints -> créer notification backend
      try {
        // Mémoriser les progressions précédentes
        if (!window.__prevGoalsProgress) window.__prevGoalsProgress = {};
        const prev = window.__prevGoalsProgress;

        const toKey = (g) => String(g.id || g.goal_id || g.name || g.nom || JSON.stringify({ n: g.name || g.nom, t: g.target_amount }));
        const getProgressPct = (g) => {
          const target = Number(g.target_amount || g.montant_cible || 0);
          const current = Number(g.current_amount || g.montant_actuel || 0);
          return target > 0 ? (current / target) * 100 : 0;
        };

        const newlyCompleted = [];
        goals.forEach(g => {
          const key = toKey(g);
          const prevPct = Number(prev[key] ?? 0);
          const nowPct = getProgressPct(g);
          // Transition vers atteint
          if (prevPct < 100 && nowPct >= 100) {
            newlyCompleted.push({ key, goal: g, nowPct });
          }
          prev[key] = nowPct;
        });

        // Créer une notification côté serveur pour chaque objectif atteint
        if (newlyCompleted.length > 0 && token) {
          for (const item of newlyCompleted) {
            const g = item.goal;
            const name = g.name || g.nom || 'Objectif';
            try {
              await axios.post('http://localhost:5000/api/notifications', {
                title: `Objectif atteint : ${name}`,
                message: `Félicitations ! Vous avez atteint votre objectif "${name}".`,
                type: 'success',
                priority: 'normal'
              }, { headers });
            } catch (e) {
              console.warn('⚠️ Échec création notification objectif atteint:', e?.message);
            }
          }
          // Rafraîchir la liste des notifications
          await refreshNotifications();
        }
      } catch (notifErr) {
        console.warn('⚠️ Détection objectifs atteints: erreur ignorée:', notifErr?.message);
      }

      setOverviewData(overview);

      // Récupérer les revenus individuels du questionnaire
      // Si les champs individuels ne sont pas disponibles, les calculer
      let questionnaireMonthlyIncome = Number(overview?.revenus_mensuels) || 0;
      let questionnaireExtraIncome = Number(overview?.revenu_supplementaire) || 0;
      
      // Si les valeurs individuelles ne sont pas disponibles, utiliser le total comme revenu mensuel
      if (questionnaireMonthlyIncome === 0) {
        questionnaireMonthlyIncome = Number(overview?.total_revenus) || 0;
      }
      
      console.log('🔍 Debug revenus questionnaire:', {
        overview: overview,
        revenus_mensuels: overview?.revenus_mensuels,
        revenu_supplementaire: overview?.revenu_supplementaire,
        questionnaireMonthlyIncome,
        questionnaireExtraIncome,
        total_revenus: overview?.total_revenus
      });
      
      // Calculer le total des revenus en utilisant les données du questionnaire
      const baseIncome = Number(overview?.revenus_mensuels) || 0;
      const supplementaryIncome = Number(overview?.revenu_supplementaire) || 0;
      const totalExpenses = Number(overview?.total_depenses) || 0;
      
      // Le total des revenus = revenus mensuels + revenus supplémentaires du questionnaire
      // Les transactions récentes sont déjà incluses dans revenu_supplementaire via les mises à jour
      const totalIncome = baseIncome + supplementaryIncome;
      
      console.log('💰 Calcul des revenus corrigé:', {
        baseIncome: baseIncome,
        supplementaryIncome: supplementaryIncome,
        totalIncome: totalIncome,
        'overview.total_revenus': overview?.total_revenus
      });
      const reserve = Number(overview?.reserve) || 0;
      const reserveUsedInGoals = Number(overview?.reserve_used_in_goals || 0);
      const reserveAfterGoals = Number(
        overview?.reserve_after_goals !== undefined && overview?.reserve_after_goals !== null
          ? overview.reserve_after_goals
          : Math.max(0, reserve - reserveUsedInGoals)
      );
      
      // Calculer le montant total déjà épargné dans les objectifs actifs
      const activeGoals = (goals || []).filter(g => g.status === 'active');
      const totalCurrentAmountSaved = activeGoals.reduce((sum, goal) => {
        return sum + Number(goal.current_amount || 0);
      }, 0);
      
      // Solde réel après objectifs = (Revenus - Dépenses) - Montants déjà épargnés
      const realBalanceAfterGoals = Math.max(0, (totalIncome - totalExpenses) - totalCurrentAmountSaved);
      
      // Budget restant = Solde réel après objectifs + Réserve (synchronisé avec page Goals)
      const balance = realBalanceAfterGoals + reserveAfterGoals;
      const savings = realBalanceAfterGoals; // garder l'épargne après objectifs

      console.log('🔍 Calcul des revenus et dépenses (SYNCHRONISÉ):', {
        baseIncome,
        supplementaryIncome,
        reserve,
        reserveAfterGoals,
        totalIncome,
        totalExpenses,
        totalCurrentAmountSaved,
        realBalanceAfterGoals,
        balance: balance,
        activeGoalsCount: activeGoals.length,
        recentTransactions
      });

      console.log('🎯 DASHBOARD: Objectifs reçus:', goals);
      console.log('🎯 DASHBOARD: Structure du premier objectif:', goals.length > 0 ? goals[0] : 'Aucun objectif');
      console.log('🎯 DASHBOARD: monthly_savings du premier objectif:', goals.length > 0 ? goals[0].monthly_savings : 'N/A');
      
      setFinancialData({
        balance,
        income: totalIncome,
        baseIncome: baseIncome,
        additionalIncome: supplementaryIncome, // Utiliser les revenus supplémentaires du questionnaire
        reserve: reserve,
        reserveAfterGoals: reserveAfterGoals,
        expenses: totalExpenses,
        savings,
        goals: goals,
        recentTransactions: recentTransactions,
        // Revenus individuels du questionnaire
        questionnaireMonthlyIncome: questionnaireMonthlyIncome,
        questionnaireExtraIncome: questionnaireExtraIncome
      });

      if (overview) {
        console.log('🔍 Données overview reçues:', overview);
        console.log('🔍 Transactions par catégorie:', transactionsByCategory);
        
        // Fonction de normalisation pour la comparaison des noms de catégories (accessible partout)
        const normalize = (s) => String(s || '')
          .normalize('NFD')
          .replace(/\p{Diacritic}/gu, '')
          .toLowerCase()
          .trim();
        
        // Recalcul client des dépenses par catégorie depuis toutes les transactions (insensible à la casse)
        const filteredCategories = [];
        const clientAgg = new Map();
        if (Array.isArray(allTransactions) && allTransactions.length > 0) {
          allTransactions.forEach(tx => {
            const type = String(tx.type || tx.transaction_type || '').toLowerCase();
            if (type !== 'expense' && type !== 'depense' && type !== 'dépense') return;
            const raw = tx.category || tx.categorie || tx.category_name || 'Autre';
            const key = String(raw).trim().toLowerCase();
            const amt = Number(tx.amount || tx.montant || 0) || 0;
            if (amt <= 0) return;
            const prev = clientAgg.get(key) || { name: raw, value: 0 };
            clientAgg.set(key, { name: prev.name, value: prev.value + amt });
          });
        }

        // Agrégat du serveur par catégorie (normalisé)
        const serverAgg = new Map();
        if (transactionsByCategory && transactionsByCategory.length > 0) {
          transactionsByCategory.forEach((transaction) => {
            const rawName = transaction.category || transaction.categorie || transaction.name || 'Autre';
            const key = String(rawName).trim().toLowerCase();
            const val = Number(transaction.total_expenses ?? transaction.total ?? transaction.montant ?? 0) || 0;
            if (val <= 0) return;
            const prev = serverAgg.get(key) || { name: rawName, value: 0 };
            serverAgg.set(key, { name: prev.name, value: prev.value + val });
          });
        }

        // Fusionner les agrégats serveur et client pour s'assurer d'inclure toutes les catégories
        // Les agrégats serveur peuvent être limités par période (month), donc on les combine avec clientAgg
        // qui contient toutes les transactions, pour capturer toutes les catégories
        const mergedAgg = new Map();
        
        // D'abord, ajouter toutes les catégories du client (toutes les transactions)
        clientAgg.forEach((value, key) => {
          mergedAgg.set(key, value);
        });
        
        // Ensuite, mettre à jour avec les valeurs du serveur si elles sont plus récentes/complètes
        // (pour la période courante)
        serverAgg.forEach((value, key) => {
          const existing = mergedAgg.get(key);
          if (!existing || value.value > existing.value) {
            mergedAgg.set(key, value);
          }
        });
        
        const merged = Array.from(mergedAgg.values()).sort((a, b) => b.value - a.value);
        filteredCategories.push(...merged);

        // Inclure TOUTES les catégories :
        // 1. Les catégories des transactions (dépenses réelles)
        // 2. Les catégories du questionnaire (budgets définis)
        // 3. Les catégories personnalisées du questionnaire
        
        // Créer une map finale avec TOUTES les catégories
        // PRIORITÉ: Utiliser les valeurs des transactions (dépenses réelles) comme source principale
        const allCategoriesMap = new Map();
        
        // ÉTAPE 1: Ajouter toutes les catégories des transactions (dépenses réelles)
        // C'est la source principale car elle représente les dépenses réellement effectuées
        filteredCategories.forEach(c => {
          const catName = c.name || c.label || '';
          const normalizedName = normalize(catName);
          const catValue = Number(c.value || 0);
          if (catValue > 0) {
            allCategoriesMap.set(normalizedName, {
              name: catName,
              value: catValue
            });
          }
        });
        
        // ÉTAPE 2: Ajouter les catégories prédéfinies du questionnaire
        // Seulement si elles n'existent pas déjà dans les transactions
        // Utiliser les noms exacts des transactions si disponibles
        const predefinedMapping = [
          { keys: ['loyer', 'logement'], name: 'Loyer / Crédit logement', value: Number(overview.loyer) || 0 },
          { keys: ['electricite', 'électricité', 'electricité'], name: 'Électricité', value: Number(overview.electricite) || 0 },
          { keys: ['eau'], name: 'Eau', value: Number(overview.eau) || 0 },
          { keys: ['internet'], name: 'Internet', value: Number(overview.internet) || 0 },
          { keys: ['nourriture'], name: 'Nourriture / Courses', value: Number(overview.nourriture) || 0 },
          { keys: ['transport'], name: 'Transport', value: Number(overview.transport) || 0 },
          { keys: ['loisirs'], name: 'Loisirs', value: Number(overview.loisirs) || 0 },
          { keys: ['sante', 'santé'], name: 'Santé', value: Number(overview.sante) || 0 }
        ];
        
        predefinedMapping.forEach(({ keys, name, value }) => {
          if (value > 0) {
            // Vérifier si cette catégorie existe déjà dans les transactions (par clé normalisée)
            const existsInTransactions = keys.some(key => {
              const normalizedKey = normalize(key);
              return allCategoriesMap.has(normalizedKey) || 
                     Array.from(allCategoriesMap.values()).some(cat => 
                       normalize(cat.name) === normalizedKey
                     );
            });
            
            // Si elle n'existe pas dans les transactions, l'ajouter avec le nom du questionnaire
            if (!existsInTransactions) {
              const primaryKey = normalize(keys[0]);
              allCategoriesMap.set(primaryKey, { name, value });
            }
          }
        });
        
        // ÉTAPE 3: Ajouter les catégories personnalisées du questionnaire
        // Seulement si elles n'existent pas déjà dans les transactions
        if (overview.categories_personnalisees && typeof overview.categories_personnalisees === 'object') {
          Object.entries(overview.categories_personnalisees).forEach(([catName, catValue]) => {
            const normalizedName = normalize(catName);
            const numValue = Number(catValue) || 0;
            if (numValue > 0) {
              // Si la catégorie existe déjà dans les transactions, NE PAS écraser (garder valeur transactions)
              // Sinon, ajouter avec la valeur du questionnaire
              const existsInTransactions = allCategoriesMap.has(normalizedName) ||
                Array.from(allCategoriesMap.values()).some(cat => 
                  normalize(cat.name) === normalizedName || cat.name === catName
                );
              
              if (!existsInTransactions) {
                allCategoriesMap.set(normalizedName, { name: catName, value: numValue });
              }
            }
          });
        }
        
        // Convertir en tableau et trier par montant décroissant
        const finalCategories = Array.from(allCategoriesMap.values())
          .filter(c => Number(c.value || 0) > 0)
          .sort((a, b) => Number(b.value || 0) - Number(a.value || 0));
        
        filteredCategories.length = 0;
        filteredCategories.push(...finalCategories);
        
        console.log('🔍 Catégories finales pour le graphique (toutes sources incluses):', finalCategories);

        // Calcul du RESTE par catégorie = budget questionnaire - dépenses réelles (négatif si dépassement)
        const budgetMap = new Map();
        const pushBudget = (key, label, value) => {
          const v = Number(value) || 0;
          if (v >= 0) budgetMap.set(normalize(key), { name: label, budget: v });
        };
        pushBudget('loyer', 'Logement', overview.loyer);
        pushBudget('electricite', 'Électricité', overview.electricite);
        pushBudget('eau', 'Eau', overview.eau);
        pushBudget('internet', 'Internet', overview.internet);
        pushBudget('nourriture', 'Nourriture', overview.nourriture);
        pushBudget('transport', 'Transport', overview.transport);
        pushBudget('loisirs', 'Loisirs', overview.loisirs);
        pushBudget('sante', 'Santé', overview.sante);
        if (overview.categories_personnalisees && typeof overview.categories_personnalisees === 'object') {
          Object.entries(overview.categories_personnalisees).forEach(([k, v]) => pushBudget(k, String(k), v));
        }
        const spendMap = new Map();
        // Utiliser mergedAgg au lieu de sourceAgg car on a fusionné les deux sources
        (Array.from(mergedAgg.entries())).forEach(([k, obj]) => {
          spendMap.set(normalize(k), Number(obj?.value || 0));
        });
        const remaining = filteredCategories.map((c) => {
          const key = normalize(c.name || c.label);
          const budgetInfo = budgetMap.get(key);
          const spent = Number(c.value || 0);
          const rest = budgetInfo ? (budgetInfo.budget - spent) : spent; // si non dans questionnaire, afficher la dépense
          return { name: c.name, value: rest };
        });
        setRemainingByCategory(remaining);

        // Ne pas compléter avec des budgets questionnaire dans le donut (on affiche uniquement les dépenses réelles)
        
        // Si aucune transaction, utiliser les budgets du questionnaire comme fallback
        if (filteredCategories.length === 0) {
          const categories = [
            { name: 'questionnaire.rentLabel', value: Number(overview.loyer) || 0 },
            { name: 'category.electricite', value: Number(overview.electricite) || 0 },
            { name: 'category.eau', value: Number(overview.eau) || 0 },
            { name: 'category.internet', value: Number(overview.internet) || 0 },
            { name: 'questionnaire.foodLabel', value: Number(overview.nourriture) || 0 },
            { name: 'category.transport', value: Number(overview.transport) || 0 },
            { name: 'category.loisirs', value: Number(overview.loisirs) || 0 },
            { name: 'category.sante', value: Number(overview.sante) || 0 }
          ];

          // Filtrer les catégories avec des valeurs > 0 pour le graphique
          filteredCategories.push(...categories.filter(cat => cat.value > 0));
          
          // Ajouter les catégories personnalisées
          if (overview.categories_personnalisees && typeof overview.categories_personnalisees === 'object') {
            Object.entries(overview.categories_personnalisees).forEach(([key, value]) => {
              const numericValue = Number(value) || 0;
              if (numericValue > 0) {
                filteredCategories.push({
                  name: key, // Utiliser directement le nom de la catégorie personnalisée
                  value: numericValue
                });
              }
            });
          }
        }
        
        console.log('🔍 Catégories finales pour le graphique (basées sur transactions réelles, fusionnées):', filteredCategories);
        setByCategory(filteredCategories);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    try {
      const userStr = localStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : null;
    if (!user || !localStorage.getItem('token')) {
      navigate('/login');
      return;
    }

      // Vérifier si l'utilisateur a rempli le questionnaire
      if (!user.questionnaire_rempli) {
        console.log('⚠️ Utilisateur n\'a pas encore rempli le questionnaire, redirection...');
        navigate('/questionnaire');
        return;
      }

      // Charger les données du dashboard
      fetchData();

      // Vérifier si les dépenses ont été modifiées depuis la dernière visite
      const expensesUpdated = sessionStorage.getItem('expensesUpdated');
      if (expensesUpdated === 'true') {
        console.log('🔄 Dépenses modifiées détectées au chargement, rechargement des données...');
        // Attendre un peu pour s'assurer que fetchData() est terminé
        setTimeout(() => {
          fetchData();
          sessionStorage.removeItem('expensesUpdated');
          sessionStorage.removeItem('lastExpenseUpdate');
        }, 1000);
      }

      // Logique des popups : WelcomePopup pour nouveaux utilisateurs
      const hasSeenWelcome = localStorage.getItem('welcomePopupShown');
      const isFromRegistration = sessionStorage.getItem('isFromRegistration');
      
      if (!hasSeenWelcome && isFromRegistration === 'true') {
        // Nouveau utilisateur après inscription : afficher WelcomePopup seulement
        console.log('🔍 Affichage WelcomePopup (nouveau utilisateur après inscription)');
        setShowWelcomePopup(true);
        localStorage.setItem('welcomePopupShown', 'true');
        sessionStorage.removeItem('isFromRegistration');
        
        // Le popup quotidien sera affiché par le useEffect ci-dessus si pas déjà affiché dans cette session
        console.log('🔍 WelcomePopup affiché, DailyExpensePopup géré par session');
      }
    } catch (error) {
      console.error('❌ Erreur lors du parsing des données utilisateur:', error);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      navigate('/login');
      return;
    }

  }, [navigate]);

  // Rafraîchir les données quand l'utilisateur revient sur la page
  useEffect(() => {
    const handleFocus = () => {
      console.log('🔄 Rafraîchissement automatique des données...');
      fetchData();
    };

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        console.log('🔄 Page redevenue visible, rafraîchissement des données...');
        fetchData();
      }
    };

    // Vérifier si les dépenses ont été modifiées depuis la dernière visite
    const checkForExpenseUpdates = () => {
      const expensesUpdated = sessionStorage.getItem('expensesUpdated');
      const lastExpenseUpdate = sessionStorage.getItem('lastExpenseUpdate');
      
      if (expensesUpdated === 'true' && lastExpenseUpdate) {
        console.log('🔄 Dépenses modifiées détectées, rechargement des données...');
        fetchData();
        // Nettoyer le flag pour éviter les rechargements inutiles
        sessionStorage.removeItem('expensesUpdated');
        sessionStorage.removeItem('lastExpenseUpdate');
      }
    };

    // Vérifier si on doit rafraîchir à cause d'un paramètre dans l'URL
    const urlParams = new URLSearchParams(location.search);
    if (urlParams.get('refresh') === 'true') {
      console.log('🔄 Rafraîchissement forcé détecté dans l\'URL');
      fetchData();
      // Nettoyer l'URL
      navigate(location.pathname, { replace: true });
    }

    // Vérifier si les dépenses ont été modifiées
    checkForExpenseUpdates();

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Mettre à jour/compléter les notifications quand les données financières changent
  useEffect(() => {
    if (financialData && overviewData) {
      const financialAdvice = generateFinancialAdvice(financialData, overviewData);
      setNotifications(prev => mergeNotificationsUnique(prev, financialAdvice));
      computeUnreadCount(mergeNotificationsUnique([], financialAdvice));
    }
  }, [financialData, overviewData]);

  // Détecter le paramètre refresh dans l'URL
  useEffect(() => {
    const urlParams = new URLSearchParams(location.search);
    if (urlParams.get('refresh') === 'true') {
      console.log('🔄 Rafraîchissement automatique après ajout de dépense...');
      console.log('📍 URL actuelle:', location.search);
      fetchData();
      // Nettoyer l'URL
      navigate('/dashboard', { replace: true });
    }
  }, [location.search, navigate]);

  // Écouter les mises à jour du profil utilisateur
  useEffect(() => {
    const handleUserProfileUpdate = (event) => {
      console.log('🔄 Mise à jour du profil détectée:', event.detail);
      // Forcer le re-rendu du sidebar en changeant la clé
      setSidebarKey(prev => prev + 1);
    };

    window.addEventListener('userProfileUpdated', handleUserProfileUpdate);
    
    return () => {
      window.removeEventListener('userProfileUpdated', handleUserProfileUpdate);
    };
  }, []);

  // Fonction pour récupérer les informations utilisateur
  const getUserInfo = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return { name: '', email: '', photo_profil: null };
      
      const user = JSON.parse(userStr);
      if (!user || typeof user !== 'object') return { name: '', email: '', photo_profil: null };
      
      const prenom = user.prenom ? user.prenom.trim() : '';
      const nom = user.nom ? user.nom.trim() : '';
      const email = user.email ? user.email.trim() : '';
      const photo_profil = user.photo_profil || null;
      
      let name = '';
      if (prenom && nom) {
        name = `${prenom} ${nom}`;
      } else if (prenom) {
        name = prenom;
      } else if (nom) {
        name = nom;
      }
      
      console.log('🔍 Données utilisateur récupérées:', { prenom, nom, email, name, photo_profil });
      
      return { name, email, photo_profil };
    } catch (error) {
      console.error('❌ Erreur lors de la récupération des informations utilisateur:', error);
      return { name: '', email: '', photo_profil: null };
    }
  };

  // Fonction pour récupérer le nom d'utilisateur (pour compatibilité)
  const getUserName = () => {
    return getUserInfo().name;
  };

  // Fonction de déconnexion
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Ne pas supprimer hasLoggedInBefore pour qu'il persiste entre les sessions
    sessionStorage.clear();
    navigate('/login');
  };

  // Fonction pour ajouter un Budget supplémentaire
  const handleAddSalary = async (e) => {
    e.preventDefault();
    
    // Validation et nettoyage du montant
    const montantSaisi = salaryAmount.toString().replace(',', '.').trim();
    const montantNumerique = Number(montantSaisi);
    
    console.log('🔍 Validation du montant:', {
      montantSaisi,
      montantNumerique,
      estValide: !isNaN(montantNumerique) && montantNumerique > 0
    });
    
    if (!montantSaisi || isNaN(montantNumerique) || montantNumerique <= 0) {
      setSuccessMessage(t('dashboard.validation.salaryAmountRequired', 'Le montant du salaire doit être un nombre supérieur à 0'));
      setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      return;
    }
    
    // Validation du montant maximum (1 million)
    if (montantNumerique > 1000000) {
      setSuccessMessage(t('dashboard.validation.salaryAmountTooHigh', 'Le montant du salaire ne peut pas dépasser 1.000.000'));
      setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
      return;
    }

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSuccessMessage(t('dashboard.validation.tokenMissing', 'Token d\'authentification manquant'));
        setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
        return;
      }

      const salaryData = {
        amount: montantNumerique,
        description: salaryDescription.trim() || t('dashboard.additionalSalary', 'Budget supplémentaire'),
        type: 'income',
        category: 'salary',
        date: new Date().toISOString()
      };

      console.log('📝 Données du salaire à envoyer:', salaryData);

      // Envoyer le salaire au serveur
      // Essayer d'abord l'endpoint des transactions, sinon utiliser l'endpoint des dépenses
      let response;
      try {
        response = await axios.post('http://localhost:5000/api/transactions', salaryData, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        console.log('✅ Salaire ajouté via /api/transactions');
      } catch (transactionError) {
        console.log('⚠️ Endpoint /api/transactions non disponible, essai avec /api/expenses');
        // Si l'endpoint des transactions n'existe pas, essayer avec les dépenses
        response = await axios.post('http://localhost:5000/api/expenses', {
          ...salaryData,
          type: 'income' // S'assurer que c'est marqué comme revenu
        }, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        console.log('✅ Salaire ajouté via /api/expenses');
      }

      // Mettre à jour le revenu supplémentaire dans le questionnaire
      try {
        await axios.put('http://localhost:5000/api/questionnaire/update-income', {
          income: montantNumerique
        }, {
          headers: { 
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
        console.log('✅ Revenu supplémentaire mis à jour dans le questionnaire');
      } catch (questionnaireError) {
        console.warn('⚠️ Erreur lors de la mise à jour du questionnaire:', questionnaireError);
        // Ne pas bloquer le processus si cette mise à jour échoue
      }

      console.log('✅ Réponse du serveur pour le salaire:', response.data);

      // Fermer le modal et réinitialiser
      setShowSalaryModal(false);
      setSalaryAmount('');
      setSalaryDescription('');
      // Nettoyer le localStorage
      localStorage.removeItem('showSalaryModal');
      
      // Afficher une popup de succès stylée au lieu d'une alert
      setSuccessMessage(t('dashboard.success.salaryAdded', 'Budget supplémentaire ajouté avec succès !'));
      setTimeout(() => setSuccessMessage(''), 3000); // Masquer après 3 secondes
      
      // Mettre à jour les données locales immédiatement pour une réponse instantanée
      const nouveauSalaire = montantNumerique;
      const ancienRevenu = financialData.income;
      const ancienSolde = financialData.balance;
      
      console.log('🔄 Mise à jour immédiate des données:', {
        nouveauSalaire,
        ancienRevenu,
        nouveauRevenu: ancienRevenu + nouveauSalaire,
        ancienSolde,
        nouveauSolde: ancienSolde + nouveauSalaire
      });
      
      setFinancialData(prev => ({
        ...prev,
        income: prev.income + nouveauSalaire,
        balance: prev.balance + nouveauSalaire
      }));
      
      // Rafraîchir les données du serveur en arrière-plan
      setTimeout(async () => {
        try {
          await fetchData();
          console.log('✅ Données serveur rafraîchies en arrière-plan');
        } catch (error) {
          console.error('⚠️ Erreur lors du rafraîchissement des données:', error);
        }
      }, 1000); // Attendre 1 seconde pour laisser le temps à l'API de traiter
      
    } catch (error) {
      console.error('❌ Erreur lors de l\'ajout du salaire:', error);
      
      if (error.response) {
        console.error('📊 Détails de l\'erreur:', error.response.data);
        setSuccessMessage(`${t('dashboard.error.prefix', 'Erreur')}: ${error.response.data.message || t('dashboard.error.salaryAddFailed', 'Erreur lors de l\'ajout du salaire')}`);
      } else if (error.request) {
        setSuccessMessage(t('dashboard.error.serverConnection', 'Erreur de connexion au serveur. Vérifiez que le serveur est démarré.'));
      } else {
        setSuccessMessage(t('dashboard.error.salaryAddFailed', 'Erreur lors de l\'ajout du salaire'));
      }
      setTimeout(() => setSuccessMessage(''), 4000); // Masquer après 4 secondes
    }
  };



  // Fonction pour récupérer les revenus supplémentaires
  const getAdditionalIncomes = () => {
    return financialData.recentTransactions
      .filter(t => t.type === 'income' && t.category === 'salary')
      .map(t => ({
        id: t.id,
        description: t.description || t('dashboard.defaultIncomeDescription', 'Revenu supplémentaire'),
        amount: Number(t.amount),
        date: t.date
      }));
  };

  // Fonction pour sauvegarder les modifications des revenus du questionnaire
  const handleSaveQuestionnaireIncome = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSuccessMessage('Token d\'authentification manquant');
        setTimeout(() => setSuccessMessage(''), 4000);
        return;
      }

      const monthlyIncome = Number(financialData.questionnaireMonthlyIncome) || 0;
      const extraIncome = Number(financialData.questionnaireExtraIncome) || 0;

      // Mettre à jour le questionnaire avec les nouvelles valeurs
      const response = await axios.put('http://localhost:5000/api/questionnaire/update-questionnaire-income', {
        revenus_mensuels: monthlyIncome,
        revenu_supplementaire: extraIncome
      }, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('✅ Revenus du questionnaire mis à jour:', response.data);

      // Rafraîchir les données
      await fetchData();

      setSuccessMessage('Revenus mis à jour avec succès !');
      setTimeout(() => setSuccessMessage(''), 3000);

    } catch (error) {
      console.error('❌ Erreur lors de la mise à jour des revenus:', error);
      setSuccessMessage('Erreur lors de la mise à jour des revenus');
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  // Fonction pour ouvrir le popup de confirmation de suppression
  const openDeleteConfirmation = (income) => {
    setIncomeToDelete(income);
    setShowDeleteConfirmation(true);
  };

  // Fonction pour ouvrir le modal de modification
  const openEditIncomeModal = (income) => {
    setIncomeToEdit(income);
    setShowEditIncomeModal(true);
  };

  // Fonction pour modifier un revenu supplémentaire
  const handleEditIncome = async (editedIncome) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setSuccessMessage(t('dashboard.validation.tokenMissing', 'Token d\'authentification manquant'));
        setTimeout(() => setSuccessMessage(''), 4000);
        return;
      }

      console.log('✏️ Tentative de modification du revenu:', editedIncome);

      // Mettre à jour la transaction sur le serveur
      const response = await axios.put(`http://localhost:5000/api/transactions/${editedIncome.id}`, {
        description: editedIncome.description,
        amount: editedIncome.amount
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('✅ Réponse du serveur pour la modification:', response.data);

      // Mettre à jour les données locales immédiatement
      setFinancialData(prev => {
        const oldAmount = incomeToEdit.amount;
        const newAmount = Number(editedIncome.amount);
        const amountDifference = newAmount - oldAmount;

        return {
          ...prev,
          income: prev.income + amountDifference,
          additionalIncome: prev.additionalIncome + amountDifference,
          balance: prev.balance + amountDifference,
          recentTransactions: prev.recentTransactions.map(t => 
            t.id === editedIncome.id 
              ? { ...t, description: editedIncome.description, amount: newAmount }
              : t
          )
        };
      });

      // Fermer le modal de modification
      setShowEditIncomeModal(false);
      setIncomeToEdit(null);

      // Afficher le message de succès
      setSuccessMessage(t('dashboard.success.incomeUpdated', 'Revenu supplémentaire modifié avec succès !'));
      setTimeout(() => setSuccessMessage(''), 3000);

      // Rafraîchir les données du serveur en arrière-plan
      setTimeout(async () => {
        try {
          await fetchData();
          console.log('✅ Données serveur rafraîchies en arrière-plan après modification');
        } catch (error) {
          console.error('⚠️ Erreur lors du rafraîchissement des données:', error);
        }
      }, 1000);
      
    } catch (error) {
      console.error('❌ Erreur lors de la modification du revenu:', error);
      console.error('❌ Détails de l\'erreur:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText
      });
      
      let errorMessage = t('dashboard.error.incomeUpdateFailed', 'Erreur lors de la modification du revenu');
      
      if (error.response?.data?.error) {
        errorMessage += `: ${error.response.data.error}`;
      } else if (error.message) {
        errorMessage += `: ${error.message}`;
      }
      
      setSuccessMessage(errorMessage);
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  // Fonction pour supprimer un revenu supplémentaire spécifique
  const handleDeleteSpecificIncome = async () => {
    if (!incomeToDelete) return;
    
    try {
      const { id: incomeId, amount } = incomeToDelete;
      console.log('🗑️ Tentative de suppression du revenu:', { incomeId, amount, type: typeof incomeId });
      
      const token = localStorage.getItem('token');
      if (!token) {
        console.log('❌ Token manquant');
        setSuccessMessage(t('dashboard.validation.tokenMissing', 'Token d\'authentification manquant'));
        setTimeout(() => setSuccessMessage(''), 4000);
        return;
      }

      console.log('🔑 Token trouvé, tentative de suppression sur:', `http://localhost:5000/api/transactions/${incomeId}`);

      // Supprimer la transaction du serveur
      const response = await axios.delete(`http://localhost:5000/api/transactions/${incomeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      console.log('✅ Réponse du serveur:', response.data);

      // Mettre à jour le revenu supplémentaire dans le questionnaire (soustraction)
      try {
        const questionnaireResponse = await axios.get('http://localhost:5000/api/questionnaire-overview/overview', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (questionnaireResponse.data) {
          const currentSupplementaryIncome = Number(questionnaireResponse.data.revenu_supplementaire) || 0;
          const newSupplementaryIncome = Math.max(0, currentSupplementaryIncome - amount); // S'assurer que ce n'est pas négatif
          
          console.log('💰 Mise à jour du revenu supplémentaire:', {
            ancien: currentSupplementaryIncome,
            montantSupprime: amount,
            nouveau: newSupplementaryIncome
          });

          // Mettre à jour le questionnaire avec le nouveau revenu supplémentaire
          await axios.put('http://localhost:5000/api/questionnaire/update-questionnaire-income', {
            revenus_mensuels: Number(questionnaireResponse.data.revenus_mensuels) || 0,
            revenu_supplementaire: newSupplementaryIncome
          }, {
            headers: { 
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            }
          });

          console.log('✅ Revenu supplémentaire mis à jour dans le questionnaire après suppression');
        }
      } catch (questionnaireError) {
        console.warn('⚠️ Erreur lors de la mise à jour du questionnaire après suppression:', questionnaireError);
        // Ne pas bloquer le processus si cette mise à jour échoue
      }

      // Mettre à jour les données locales immédiatement
      setFinancialData(prev => ({
        ...prev,
        income: prev.income - amount,
        additionalIncome: prev.additionalIncome - amount,
        balance: prev.balance - amount,
        questionnaireExtraIncome: Math.max(0, prev.questionnaireExtraIncome - amount), // Mettre à jour aussi localement
        recentTransactions: prev.recentTransactions.filter(t => t.id !== incomeId)
      }));

      // Fermer le popup de confirmation
      setShowDeleteConfirmation(false);
      setIncomeToDelete(null);

      // Afficher le message de succès
      setSuccessMessage(t('dashboard.success.incomeDeleted', 'Revenu supplémentaire supprimé avec succès !'));
      setTimeout(() => setSuccessMessage(''), 3000);

      // Rafraîchir les données du serveur en arrière-plan
      setTimeout(async () => {
        try {
          await fetchData();
          console.log('✅ Données serveur rafraîchies en arrière-plan après suppression');
        } catch (error) {
          console.error('⚠️ Erreur lors du rafraîchissement des données:', error);
        }
      }, 1000);
      
    } catch (error) {
      console.error('❌ Erreur lors de la suppression du revenu:', error);
      console.error('❌ Détails de l\'erreur:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText
      });
      
      let errorMessage = t('dashboard.error.incomeDeleteFailed', 'Erreur lors de la suppression du revenu');
      
      if (error.response?.data?.error) {
        errorMessage += `: ${error.response.data.error}`;
      } else if (error.message) {
        errorMessage += `: ${error.message}`;
      }
      
      setSuccessMessage(errorMessage);
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  // Fonction de callback pour rafraîchir les données après ajout d'une dépense
  const handleExpenseAdded = () => {
    // Recharger les données du dashboard
    fetchData();
  };



  const getSavingsRate = () => {
    const income = Number(financialData.income) || 0;
    if (income <= 0) return 0;
    const expenses = Math.max(0, Number(financialData.expenses) || 0);
    const residualSavings = income - expenses; // définition stricte pour somme = 100%
    const rate = (residualSavings / income) * 100;
    const clamped = Math.max(-100, Math.min(100, rate));
    return Number(clamped.toFixed(1));
  };

  const getExpenseRatio = () => {
    const income = Number(financialData.income) || 0;
    if (income <= 0) return 0;
    const expenses = Math.max(0, Number(financialData.expenses) || 0);
    const ratio = (expenses / income) * 100;
    const clamped = Math.max(0, Math.min(100, ratio));
    return Number(clamped.toFixed(1));
  };

  const getFinancialHealth = () => {
    const savingsRate = getSavingsRate();
    if (savingsRate >= 20) return { status: t('dashboard.excellent', 'Excellent'), color: 'text-green-600', bg: 'bg-green-100' };
    if (savingsRate >= 10) return { status: t('dashboard.bon', 'Bon'), color: 'text-blue-600', bg: 'bg-blue-100' };
    if (savingsRate >= 5) return { status: t('dashboard.moyen', 'Moyen'), color: 'text-yellow-600', bg: 'bg-yellow-100' };
    return { status: t('dashboard.aAmeliorer', 'À améliorer'), color: 'text-red-600', bg: 'bg-red-100' };
  };

  // Fonction pour calculer le montant total épargné dans les objectifs actifs
  const getTotalAmountSaved = () => {
    const activeGoals = (financialData.goals || []).filter(g => g.status === 'active');
    return activeGoals.reduce((sum, goal) => {
      return sum + Number(goal.current_amount || 0);
    }, 0);
  };

  const getBaseMonthlyIncome = () => {
    return financialData.questionnaireMonthlyIncome || financialData.baseIncome || 0;
  };

  const getBaseExtraIncome = () => {
    return financialData.questionnaireExtraIncome || 0;
  };

  // Fonction pour calculer le salaire mensuel après déduction des objectifs
  const getAdjustedMonthlyIncome = () => {
    const baseSalary = getBaseMonthlyIncome();
    const totalSaved = getTotalAmountSaved();
    return Math.max(0, baseSalary - totalSaved);
  };

  // Fonction pour calculer le budget supplémentaire après déduction des objectifs
  const getAdjustedExtraIncome = () => {
    const baseSalary = getBaseMonthlyIncome();
    const baseExtraIncome = getBaseExtraIncome();
    const totalSaved = getTotalAmountSaved();
    
    // Si le salaire mensuel est épuisé, déduire du budget supplémentaire
    if (totalSaved > baseSalary) {
      const remainingToDeduct = totalSaved - baseSalary;
      return Math.max(0, baseExtraIncome - remainingToDeduct);
    }
    
    return baseExtraIncome;
  };

  // Fonction pour calculer le solde réel APRÈS objectifs (synchronisé avec la page Goals)
  const getRealBalance = () => {
    // Calculer le solde de base : Revenus ce mois - Dépenses ce mois
    const baseBalance = financialData.income - financialData.expenses;
    
    // Calculer le montant total déjà épargné dans les objectifs actifs
    const activeGoals = (financialData.goals || []).filter(g => g.status === 'active');
    const totalCurrentAmountSaved = activeGoals.reduce((sum, goal) => {
      return sum + Number(goal.current_amount || 0);
    }, 0);
    
    // Solde réel après objectifs = (Revenus - Dépenses) - Montants déjà épargnés
    const realBalanceAfterGoals = Math.max(0, baseBalance - totalCurrentAmountSaved);
    
    console.log('💰 Calcul du solde réel APRÈS objectifs (SYNCHRONISÉ):', {
      revenusCeMois: financialData.income,
      depensesCeMois: financialData.expenses,
      soldeBase: baseBalance,
      totalCurrentAmountSaved: totalCurrentAmountSaved,
      soldeReelApresObjectifs: realBalanceAfterGoals,
      activeGoalsCount: activeGoals.length,
      formula: '(Revenus - Dépenses) - Montants déjà épargnés'
    });
    
    return realBalanceAfterGoals;
  };

  // Fonction pour calculer le montant total des objectifs déduits (épargne mensuelle)
  const getGoalsDeductedAmount = () => {
    console.log('🚀 DASHBOARD: getGoalsDeductedAmount appelée - VERSION CORRIGÉE');
    
    if (!financialData.goals || financialData.goals.length === 0) {
      console.log('🎯 Aucun objectif trouvé');
      return 0;
    }
    
    console.log('🎯 Objectifs analysés pour l\'épargne mensuelle:', financialData.goals);
    
    return financialData.goals.reduce((sum, goal) => {
      console.log('🎯 Analyse de l\'objectif:', {
        id: goal.id,
        title: goal.title,
        monthly_savings: goal.monthly_savings,
        'Toutes les propriétés': Object.keys(goal)
      });
      
      // Priorité 1: Utiliser l'épargne mensuelle définie par l'utilisateur si elle existe
      const userDefinedMonthlySavings = Number(goal.monthly_savings || 0);
      if (userDefinedMonthlySavings > 0) {
        console.log('💰 Épargne mensuelle définie trouvée:', userDefinedMonthlySavings);
        return sum + userDefinedMonthlySavings;
      }
      
      // Priorité 2: Calculer automatiquement si aucune épargne mensuelle définie
      const targetAmount = Number(goal.targetAmount || goal.target_amount || goal.amount || 0);
      const currentAmount = Number(goal.currentAmount || goal.current_amount || goal.progress || 0);
      const remainingAmount = targetAmount - currentAmount;
      
      if (remainingAmount <= 0) {
        return sum; // Objectif déjà atteint
      }
      
      const today = new Date();
      const dueDate = goal.dueDate || goal.due_date ? new Date(goal.dueDate || goal.due_date) : new Date(today.getFullYear() + 1, today.getMonth(), today.getDate());
      const monthsRemaining = Math.max(1, (dueDate.getFullYear() - today.getFullYear()) * 12 + (dueDate.getMonth() - today.getMonth()));
      
      const monthlySavingsNeeded = remainingAmount / monthsRemaining;
      console.log('💰 Calcul automatique de l\'épargne mensuelle:', monthlySavingsNeeded);
      
      return sum + monthlySavingsNeeded;
    }, 0);
  };

  // Fonction pour calculer le montant total des objectifs (pour information)
  const getTotalGoalsAmount = () => {
    if (!financialData.goals || financialData.goals.length === 0) {
      return 0;
    }
    
    return financialData.goals.reduce((sum, goal) => {
      // Essayer différents noms de propriétés possibles
      const targetAmount = Number(goal.targetAmount || goal.target_amount || goal.amount || 0);
      const currentAmount = Number(goal.currentAmount || goal.current_amount || goal.progress || 0);
      const remainingAmount = targetAmount - currentAmount;
      return sum + Math.max(0, remainingAmount);
    }, 0);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 text-green-500 mx-auto mb-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
      </svg>
          <p className="text-gray-600">{t('dashboard.chargement', 'Chargement du tableau de bord...')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 via-blue-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Header fixe - Style original */}
      <div className="fixed top-0 left-0 right-0 z-40 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-800 dark:to-gray-900 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-gradient-to-r from-green-500 to-blue-500 rounded-xl flex items-center justify-center shadow-lg transition-all duration-300">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <span className="text-2xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent transition-all duration-300">
                  TASYIR
                </span>
              </div>
            </div>
            
            <div className="flex items-center space-x-4 nav-actions">
              <DarkModeToggle />
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      </div>

      {/* Layout principal avec sidebar dynamique */}
      <div className="flex">
        {/* Sidebar dynamique */}
        <DynamicSidebar
          key={sidebarKey}
          setShowSalaryModal={setShowSalaryModal}
          setShowNotifications={setShowNotifications}
          setShowChatbot={setShowChatbot}
          handleManageExpenses={handleManageExpenses}
          handleLogout={handleLogout}
          notifications={notifications}
          getUserInfo={getUserInfo}
          openProfile={() => navigate('/profile')}
          unreadCount={unreadCount}
          generateProfessionalReport={openReportMonthModal}
        />
        
        {/* Modal sélection du mois pour le rapport financier */}
        {reportMonthModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md p-6">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-4">{t('dashboard.report', 'Rapport financier')}</h3>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('report.month', 'Mois')}
                </label>
                {/* Liste déroulante des mois réellement disponibles côté serveur */}
                <select
                  value={reportSelectedMonth}
                  onChange={(e) => setReportSelectedMonth(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500"
                >
                  {loadingReportMonths && <option value="">{t('dashboard.loading', 'Chargement...')}</option>}
                  {!loadingReportMonths && availableReportMonths.length === 0 && (
                    <option value="">{t('dashboard.reportNoData', 'Aucun mois disponible')}</option>
                  )}
                  {availableReportMonths.map(m => (
                    <option key={m} value={m}>{new Date(m + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-gray-500">{t('dashboard.selectReportMonthHint', 'Sélectionnez un mois précédemment enregistré pour générer le rapport.')}</p>
                {reportMonthError && (
                  <p className="mt-2 text-sm text-red-600">{reportMonthError}</p>
                )}
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReportMonthModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  {t('dashboard.cancel', 'Annuler')}
                </button>
                <button
                  type="button"
                  onClick={confirmReportMonth}
                  disabled={!reportSelectedMonth || !availableReportMonths.includes(reportSelectedMonth)}
                  className={`px-4 py-2 rounded-lg text-white ${(!reportSelectedMonth || !availableReportMonths.includes(reportSelectedMonth)) 
                    ? 'bg-gray-400 cursor-not-allowed' 
                    : 'bg-gradient-to-r from-emerald-600 to-blue-700 hover:from-emerald-700 hover:to-blue-800'}`}
                >
                  {t('report.generate', 'Générer')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Contenu principal avec marge pour la sidebar dynamique */}
        <div className="flex-1 ml-0 md:ml-20 dashboard-main-content">
          {/* Contenu principal */}
          <div className="flex-1 pt-16 pb-20 md:pb-0">
            <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-4">
            {/* Titre et sous-titre */}
            <div className="mb-8 text-center">
              {/* Version claire: texte en dégradé */}
              <h2 className="block dark:hidden text-3xl sm:text-4xl font-bold bg-gradient-to-r from-green-600 to-blue-600 bg-clip-text text-transparent mb-4">
                {t('dashboard.overview', "Vue d'ensemble")}
              </h2>
              {/* Version sombre: texte plein */}
              <h2 className="hidden dark:block text-3xl sm:text-4xl font-bold text-white mb-4">
                {t('dashboard.overview', "Vue d'ensemble")}
              </h2>
              <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">{t('dashboard.followFinances', 'Suivez vos finances en temps réel')}</p>
            </div>

            {/* Cartes principales */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-6">
              {/* Revenus */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{t('dashboard.monthlyIncome', 'Revenus ce mois')}</p>
                    <p className="text-lg sm:text-2xl font-bold text-green-600">{formatCurrency(getBaseMonthlyIncome() + getBaseExtraIncome())}</p>
                    
                    {/* Affichage détaillé des revenus du questionnaire */}
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">{t('dashboard.baseIncome', 'Salaire mensuel')}</span>
                        <span className="text-xs font-medium text-gray-700">{formatCurrency(getBaseMonthlyIncome())}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-gray-500">{t('dashboard.additionalIncome', 'Budget supplémentaire')}</span>
                        <span className="text-xs font-medium text-green-600">+{formatCurrency(getBaseExtraIncome())}</span>
                      </div>
                      {/* Bouton pour voir la liste détaillée */}
                      <button
                        onClick={() => setShowAdditionalIncomeList(true)}
                        className="w-full mt-2 text-xs text-green-600 hover:text-green-700 font-medium hover:underline transition-colors duration-200"
                      >
                        {t('dashboard.viewFullDetails', 'Voir le détail complet')} <span className="inline-block ml-1">→</span>
                      </button>
                    </div>
                  </div>
                  <div className="w-12 h-12 bg-gradient-to-r from-green-100 to-green-200 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 ml-4">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Dépenses */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{t('dashboard.monthlyExpenses', 'Dépenses ce mois')}</p>
                    {/* Calculer le total des dépenses depuis byCategory avec la même logique que CategoryDonut */}
                    {(() => {
                      // Fonction pour obtenir le budget du questionnaire (identique à CategoryDonut)
                      const getQuestionnaireBudget = (categoryKey) => {
                        if (!overviewData) return 0;
                        const categoryKeyLower = String(categoryKey || '').toLowerCase().trim();
                        
                        // Mapping des clés de catégories vers les clés du questionnaire
                        const categoryMapping = {
                          'loyer': 'loyer',
                          'logement': 'loyer',
                          'électricité': 'electricite',
                          'electricité': 'electricite',
                          'electricite': 'electricite',
                          'eau': 'eau',
                          'internet': 'internet',
                          'nourriture': 'nourriture',
                          'transport': 'transport',
                          'loisirs': 'loisirs',
                          'santé': 'sante',
                          'sante': 'sante',
                          'vêtement': 'vetement',
                          'vetement': 'vetement'
                        };
                        
                        const questionnaireKey = categoryMapping[categoryKeyLower] || categoryKeyLower;
                        
                        // Vérifier d'abord les catégories personnalisées
                        if (overviewData.categories_personnalisees && typeof overviewData.categories_personnalisees === 'object') {
                          if (overviewData.categories_personnalisees[questionnaireKey] !== undefined) {
                            return Number(overviewData.categories_personnalisees[questionnaireKey] || 0);
                          }
                        }
                        
                        // Ensuite les catégories prédéfinies
                        return Number(overviewData[questionnaireKey] || 0);
                      };
                      
                      // Calculer le total avec la même logique que CategoryDonut (displayValue)
                      const totalFromCategories = (byCategory || []).reduce((sum, cat) => {
                        const catName = cat.label || cat.name || '';
                        const questionnaireBudget = cat.questionnaireBudget !== undefined 
                          ? Number(cat.questionnaireBudget) 
                          : getQuestionnaireBudget(catName);
                        const realValue = Number(cat.value || 0);
                        
                        // Priorité: budgets du questionnaire > dépenses réelles du mois (même logique que CategoryDonut)
                        const displayValue = (questionnaireBudget > 0) ? questionnaireBudget : realValue;
                        
                        return sum + displayValue;
                      }, 0);
                      
                      // Utiliser le total des catégories si disponible, sinon fallback vers financialData.expenses
                      const displayExpenses = totalFromCategories > 0 ? totalFromCategories : financialData.expenses;
                      return <p className="text-lg sm:text-2xl font-bold text-red-600">{formatCurrency(displayExpenses)}</p>;
                    })()}
                  </div>
                  <div className="w-12 h-12 bg-gradient-to-r from-red-100 to-red-200 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 ml-2 mt-1">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Budget restant */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{t('dashboard.remainingBudget', 'Budget restant')}</p>
                    <p className="text-lg sm:text-2xl font-bold text-blue-600">{formatCurrency(financialData.balance)}</p>
                  </div>
                  <div className="w-12 h-12 bg-gradient-to-r from-blue-100 to-blue-200 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 ml-4">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                    </svg>
                  </div>
                </div>
                
                {/* Solde réel après objectifs */}
                <div className="border-t border-gray-200 dark:border-gray-600 pt-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <svg className="w-4 h-4 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-xs text-gray-500 dark:text-gray-400">{t('dashboard.realBalanceAfterGoals', 'Solde réel après objectifs')}</span>
                    </div>
                    <span className={`text-sm font-semibold ${
                      getRealBalance() >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                    }`}>
                      {formatCurrency(getRealBalance())}
                    </span>
                  </div>
                  
                  {/* Affichage de la réserve si elle existe */}
                  {financialData.reserve > 0 && (
                    <div className="flex items-center justify-between mt-1">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                        </svg>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{t('dashboard.reserve', 'Réserve')}</span>
                      </div>
                      <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                        +{formatCurrency(financialData.reserve)}
                      </span>
                    </div>
                  )}
                  {financialData.reserveAfterGoals !== undefined && (
                    <div className="flex items-center justify-between mt-1">
                      <div className="flex items-center space-x-2">
                        <svg className="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span className="text-xs text-gray-500 dark:text-gray-400">{t('dashboard.reserveAfterGoals', 'Réserve après objectifs')}</span>
                      </div>
                      <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                        {formatCurrency(financialData.reserveAfterGoals)}
                      </span>
                    </div>
                  )}
                  
                  {/* (Détails déplacés vers la carte Objectifs actifs) */}
                </div>
              </div>

              {/* Objectifs actifs */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <p className="text-xs sm:text-sm font-medium text-gray-600">{t('dashboard.activeGoals', 'Objectifs actifs')}</p>
                    <p className="text-lg sm:text-2xl font-bold text-purple-600">{financialData.goals.length}</p>
                    {financialData.goals.length > 0 && (
                      <div className="space-y-1 mt-2">
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          {t('dashboard.monthlySavingsNeeded', 'Épargne mensuelle définie')}: {formatCurrency(getGoalsDeductedAmount())}
                        </div>
                        <div className="text-xs text-gray-400 dark:text-gray-500">
                          {t('dashboard.totalGoalsRemaining', 'Total objectifs restants')}: {formatCurrency(getTotalGoalsAmount())}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="w-12 h-12 bg-gradient-to-r from-purple-100 to-purple-200 rounded-2xl flex items-center justify-center shadow-lg flex-shrink-0 ml-4">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                
                {/* Bouton "Voir les détails" - Même style que la carte des revenus */}
                <button
                  onClick={() => navigate('/goals')}
                  className="w-full mt-2 text-xs text-purple-600 hover:text-purple-700 font-medium hover:underline transition-colors duration-200"
                  title={t('dashboard.viewGoalsDetails', 'Voir tous les objectifs')}
                >
                  {t('dashboard.viewDetails', 'Voir les détails')} <span className="inline-block ml-1">→</span>
                </button>
              </div>
            </div>


            {/* Statistiques avancées */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
              {/* Santé financière */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">{t('dashboard.financialHealth', 'Santé financière')}</h3>
                <div className="space-y-3 sm:space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">{t('dashboard.savingsRate', 'Taux d\'épargne')}</span>
                    <span className="text-xs sm:text-sm font-medium text-green-600 dark:text-green-400">{getSavingsRate()}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">{t('dashboard.expenseRatio', 'Ratio dépenses')}</span>
                    <span className="text-xs sm:text-sm font-medium text-red-600 dark:text-red-400">{getExpenseRatio()}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm text-gray-600 dark:text-gray-300">{t('dashboard.status', 'Statut')}</span>
                    <span className={`text-xs sm:text-sm font-medium px-2 py-1 rounded-full ${getFinancialHealth().bg} ${getFinancialHealth().color}`}>
                      {getFinancialHealth().status}
                    </span>
                  </div>
                </div>
              </div>


              {/* Dépenses par catégorie - Conteneur responsive */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6 lg:col-span-3">
                <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">{t('dashboard.expensesByCategory', 'Dépenses par catégorie')}</h3>
                <div className="min-h-60 sm:min-h-80 flex flex-col lg:flex-row items-center justify-center space-y-4 lg:space-y-0 lg:space-x-4 overflow-hidden">
                  {byCategory && byCategory.length > 0 ? (
                    <>
                      {/* Graphique - Centré en haut sur mobile, à gauche sur desktop */}
                      <div className="flex-shrink-0 flex items-center justify-center w-full lg:w-auto">
                        <div className="w-72 h-72 sm:w-96 sm:h-96 lg:w-[420px] lg:h-[420px] flex items-center justify-center">
                          <CategoryDonut 
                            data={byCategory} 
                            size={320} 
                            thickness={45} 
                            questionnaireBudgets={{
                              loyer: Number(overviewData?.loyer || 0),
                              electricite: Number(overviewData?.electricite || 0),
                              eau: Number(overviewData?.eau || 0),
                              internet: Number(overviewData?.internet || 0),
                              nourriture: Number(overviewData?.nourriture || 0),
                              transport: Number(overviewData?.transport || 0),
                              loisirs: Number(overviewData?.loisirs || 0),
                              sante: Number(overviewData?.sante || 0),
                              ...(overviewData?.categories_personnalisees && typeof overviewData.categories_personnalisees === 'object' 
                                ? overviewData.categories_personnalisees 
                                : {})
                            }}
                          />
                        </div>
                      </div>
                      
                      {/* Légende - En dessous sur mobile, à droite sur desktop */}
                      <div className="flex-1 w-full lg:w-auto">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm max-h-60 lg:max-h-72 overflow-y-auto pr-1">
                          {byCategory.map((category, index) => (
                            <div key={index} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-100 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors">
                              <div className="flex items-center space-x-2 min-w-0 flex-1">
                                <div 
                                  className="w-3 h-3 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: distinctColorFor(category.name, byCategory) }}
                                ></div>
                                <span className="font-medium truncate text-gray-900 dark:text-white">{getCategoryDisplayName(category.name)}</span>
                              </div>
                              <div className="text-right flex-shrink-0 ml-2">
                                <div className="font-semibold text-xs sm:text-sm text-gray-900 dark:text-white">
                                  {formatCurrency((() => {
                                    const r = remainingByCategory.find(rc => (String(rc.name||'').toLowerCase().trim()) === (String(category.name||'').toLowerCase().trim()));
                                    return r ? r.value : category.value;
                                  })())}
                                </div>
                                <div className="text-gray-500 dark:text-gray-400 text-xs">
                                  {((category.value / byCategory.reduce((sum, cat) => sum + cat.value, 0)) * 100).toFixed(1)}%
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="text-center text-gray-500 dark:text-gray-400">
                      <svg className="w-12 h-12 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      <p className="text-sm">{t('dashboard.noDataAvailable', 'Aucune donnée disponible')}</p>
                      <p className="text-xs mt-1">{t('dashboard.useDailyPopupHint', 'Utilisez le popup quotidien pour ajouter vos dépenses')}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Progression du budget */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-xl transition-all duration-300 transform hover:-translate-y-1 border border-gray-100 dark:border-gray-700 p-6">
              <h3 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4">{t('dashboard.budgetProgress', 'Progression du budget')}</h3>
              <div className="space-y-3 sm:space-y-4">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('dashboard.expenses', 'Dépenses')}{' + '}{t('dashboard.goalsSavings', 'Épargne objectifs')}: {formatCurrency((financialData.expenses || 0) + getGoalsDeductedAmount())}</span>
                  <span className="text-gray-600 dark:text-gray-300">{t('dashboard.remaining', 'Restant')}: {formatCurrency(Math.max(0, (financialData.income || 0) - ((financialData.expenses || 0) + getGoalsDeductedAmount())))}</span>
                </div>
                <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-2 sm:h-3">
                  <div 
                    className={`h-2 sm:h-3 rounded-full transition-all duration-500 ${
                      (((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100 >= 90 
                        ? 'bg-gradient-to-r from-red-400 via-red-500 to-red-600' 
                        : (((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100 >= 75 
                        ? 'bg-gradient-to-r from-orange-400 via-orange-500 to-red-500' 
                        : (((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100 >= 60 
                        ? 'bg-gradient-to-r from-yellow-400 via-yellow-500 to-orange-500' 
                        : (((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100 >= 40 
                        ? 'bg-gradient-to-r from-green-400 via-green-500 to-yellow-500' 
                        : 'bg-gradient-to-r from-blue-400 via-blue-500 to-green-500'
                    }`}
                    style={{ width: `${Math.min((((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100, 100)}%` }}
                  ></div>
                </div>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-gray-600 dark:text-gray-300">{t('dashboard.budget', 'Budget')}: {formatCurrency(financialData.income)}</span>
                  <span className="text-gray-600 dark:text-gray-300">{Math.min((((financialData.expenses || 0) + getGoalsDeductedAmount()) / Math.max(financialData.income || 1, 1)) * 100, 100).toFixed(1)}% {t('dashboard.used', 'utilisé')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
       </div>

        {/* Assistant IA */}
        {/* <AIAssistant 
          isOpen={showAIAssistant} 
          onClose={() => setShowAIAssistant(false)} 
        /> */}

        {/* Popup de suivi quotidien */}
        <DailyExpensePopup 
          isOpen={showDailyPopup} 
          onClose={() => setShowDailyPopup(false)} 
          onExpenseAdded={handleExpenseAdded}
        />

        {/* Welcome Popup */}
        <WelcomePopup 
          isOpen={showWelcomePopup} 
          onClose={() => setShowWelcomePopup(false)} 
          userName={getUserName()}
        />

        {/* Chatbot */}
        <Chatbot 
          isOpen={showChatbot} 
          onClose={() => setShowChatbot(false)} 
        />

        {/* Notifications */}
        <Notification
          isOpen={showNotifications}
          onClose={() => setShowNotifications(false)}
          notifications={notifications}
          onNotificationRead={(notificationId) => {
            // Cette fonction peut être utilisée pour des actions supplémentaires si nécessaire
            console.log('Notification marquée comme lue:', notificationId);
          }}
        />

        {/* Modal d'ajout de Budget supplémentaire */}
        {showSalaryModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full mx-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {t('dashboard.addSalaryTitle', 'Ajouter un Budget supplémentaire')}
                  </h2>
                  <button
                    onClick={() => {
                      setShowSalaryModal(false);
                      setSalaryAmount('');
                      setSalaryDescription('');
                      localStorage.removeItem('showSalaryModal');
                    }}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleAddSalary}>
                  <div className="space-y-6">
                    <div>
                      <label htmlFor="salaryAmount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                        {t('dashboard.salaryAmount', 'Montant du salaire')}
                      </label>
                      <input
                        type="number"
                        id="salaryAmount"
                        value={salaryAmount}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Supprimer automatiquement le signe moins si présent
                          const cleanValue = value.replace('-', '');
                          setSalaryAmount(cleanValue);
                        }}
                        className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="0.00"
                        min="0"
                        step="0.01"
                        required
                      />
                    </div>

                    <div>
                      <label htmlFor="salaryDescription" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">
                        {t('dashboard.salaryDescription', 'Description')} ({t('dashboard.optional', 'optionnel')})
                      </label>
                      <input
                        type="text"
                        id="salaryDescription"
                        value={salaryDescription}
                        onChange={(e) => setSalaryDescription(e.target.value)}
                        className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder={t('dashboard.salaryDescriptionPlaceholder', 'Ex: Bonus, Heures supplémentaires, Freelance...')}
                      />
                    </div>

                    {/* Boutons d'action */}
                    <div className="flex space-x-4 pt-6 border-t border-gray-200 dark:border-gray-600">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSalaryModal(false);
                          setSalaryAmount('');
                          setSalaryDescription('');
                          localStorage.removeItem('showSalaryModal');
                        }}
                        className="flex-1 px-4 py-2 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 font-semibold transition-all duration-200"
                      >
                        {t('dashboard.cancel', 'Annuler')}
                      </button>
                      <button
                        type="submit"
                        className="flex-1 px-4 py-2 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                      >
                        {t('dashboard.addSalary', 'Ajouter budget')}
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Modal de liste des revenus supplémentaires */}
        {showAdditionalIncomeList && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-4xl w-full mx-auto max-h-[90vh] overflow-hidden flex flex-col">
              <div className="p-6 flex-1 overflow-y-auto">
                {/* En-tête du modal */}
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                        {t('dashboard.additionalIncomeListTitle', 'Revenus Supplémentaires')}
                      </h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        {t('dashboard.additionalIncomeListSubtitle', 'Gérez vos revenus additionnels')}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowAdditionalIncomeList(false)}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                {/* Section de modification des revenus du questionnaire */}
                <div className="mb-8 p-6 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                    <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    {t('dashboard.editQuestionnaireIncome', 'Modifier les revenus du questionnaire')}
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Salaire mensuel */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        {t('dashboard.baseIncome', 'Salaire mensuel')}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={financialData.questionnaireMonthlyIncome || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            const cleanValue = value.replace(/[^0-9.]/g, '');
                            setFinancialData(prev => ({
                              ...prev,
                              questionnaireMonthlyIncome: cleanValue
                            }));
                          }}
                          className="w-full px-4 py-3 pr-24 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-12 pointer-events-none">
                          <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
                        </div>
                      </div>
                    </div>

                    {/* Budget supplémentaire */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        {t('dashboard.additionalIncome', 'Budget supplémentaire')}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={financialData.questionnaireExtraIncome || ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            const cleanValue = value.replace(/[^0-9.]/g, '');
                            setFinancialData(prev => ({
                              ...prev,
                              questionnaireExtraIncome: cleanValue
                            }));
                          }}
                          className="w-full px-4 py-3 pr-24 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-12 pointer-events-none">
                          <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bouton de sauvegarde */}
                  <div className="mt-4 flex justify-end">
                    <button
                      onClick={handleSaveQuestionnaireIncome}
                      className="px-6 py-2 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-lg hover:from-green-700 hover:to-blue-800 transition-colors duration-200 flex items-center space-x-2"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span>{t('common.save', 'Sauvegarder')}</span>
                    </button>
                  </div>
                </div>

                {/* Liste des revenus */}
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {getAdditionalIncomes().length > 0 ? (
                    getAdditionalIncomes().map((income, index) => (
                      <div key={income.id} className="bg-white dark:bg-gray-700 rounded-xl border border-gray-200 dark:border-gray-600 p-4 hover:shadow-lg transition-all duration-200">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
                                <span className="text-sm font-semibold text-green-600 dark:text-green-400">
                                  {index + 1}
                                </span>
                              </div>
                              <div className="flex-1">
                                <h3 className="font-semibold text-gray-900 dark:text-white">
                                  {income.description}
                                </h3>
                                <div className="flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400 mt-1">
                                  <span className="flex items-center space-x-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2-2v16a2 2 0 002 2z" />
                                    </svg>
                                    <span>{new Date(income.date).toLocaleDateString('fr-FR')}</span>
                                  </span>
                                  <span className="flex items-center space-x-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" />
                                    </svg>
                                    <span>{formatCurrency(income.amount)}</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Barre d'outils des actions */}
                          <div className="ml-4 flex items-center space-x-2">
                            {/* Bouton de modification du nom */}
                            <button
                              onClick={() => openEditIncomeModal(income)}
                              className="p-2 text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-full transition-all duration-200 group"
                              title={t('dashboard.editIncome', 'Modifier ce revenu')}
                            >
                              <svg className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>

                            {/* Bouton de suppression */}
                            <button
                              onClick={() => openDeleteConfirmation(income)}
                              className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full transition-all duration-200 group"
                              title={t('dashboard.deleteIncome', 'Supprimer ce revenu')}
                            >
                              <svg className="w-5 h-5 group-hover:scale-110 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-6">
                      <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-3">
                        <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                        </svg>
                      </div>
                      <p className="text-gray-500 dark:text-gray-400 text-sm">
                        {t('dashboard.noAdditionalIncome', 'Aucun revenu supplémentaire pour le moment')}
                      </p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        {t('dashboard.addFirstIncome', 'Ajoutez votre premier revenu supplémentaire')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Boutons d'action */}
                <div className="flex justify-between items-center pt-6 border-t border-gray-200 dark:border-gray-600 mt-6 flex-shrink-0">
                  <button
                    onClick={() => setShowAdditionalIncomeList(false)}
                    className="px-6 py-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 font-semibold transition-all duration-200"
                  >
                    {t('dashboard.close', 'Fermer')}
                  </button>
                  
                  <button
                    onClick={() => {
                      setShowAdditionalIncomeList(false);
                      setShowSalaryModal(true);
                    }}
                    className="px-6 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-xl hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                  >
                    <svg className="w-5 h-5 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    {t('dashboard.addNewIncome', 'Ajouter un revenu')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de modification des revenus supplémentaires */}
        {showEditIncomeModal && incomeToEdit && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full mx-auto transform transition-all duration-300 scale-100">
              <div className="p-6">
                {/* En-tête avec icône de modification */}
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    {t('dashboard.editIncomeTitle', 'Modifier le revenu')}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('dashboard.editIncomeSubtitle', 'Modifiez le nom et le montant de ce revenu')}
                  </p>
                </div>

                {/* Formulaire de modification */}
                <form onSubmit={(e) => {
                  e.preventDefault();
                  const formData = new FormData(e.target);
                  handleEditIncome({
                    id: incomeToEdit.id,
                    description: formData.get('description'),
                    amount: formData.get('amount')
                  });
                }}>
                  <div className="space-y-4 mb-6">
                    {/* Nom/Description */}
                    <div>
                      <label htmlFor="editDescription" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        {t('dashboard.incomeName', 'Nom du revenu')}
                      </label>
                      <input
                        type="text"
                        id="editDescription"
                        name="description"
                        defaultValue={incomeToEdit.description}
                        className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder={t('dashboard.incomeNamePlaceholder', 'Ex: Bonus, Heures supplémentaires...')}
                        required
                      />
                    </div>

                    {/* Montant */}
                    <div>
                      <label htmlFor="editAmount" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                        {t('dashboard.incomeAmount', 'Montant')}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          id="editAmount"
                          name="amount"
                          defaultValue={incomeToEdit.amount}
                          className="w-full px-4 py-3 pr-24 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                          placeholder="0.00"
                          min="0"
                          step="0.01"
                          required
                        />
                        <div className="absolute inset-y-0 right-0 flex items-center pr-12 pointer-events-none">
                          <span className="text-gray-500 dark:text-gray-400 text-sm font-medium">MAD</span>
                        </div>
                      </div>
                    </div>

                    {/* Informations actuelles */}
                    <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        <div className="flex items-center justify-between mb-1">
                          <span>{t('dashboard.currentDate', 'Date d\'ajout')}:</span>
                          <span>{new Date(incomeToEdit.date).toLocaleDateString('fr-FR')}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>{t('dashboard.currentAmount', 'Montant actuel')}:</span>
                          <span className="font-medium text-green-600 dark:text-green-400">
                            +{formatCurrency(incomeToEdit.amount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Boutons d'action */}
                  <div className="flex space-x-4">
                    <button
                      type="button"
                      onClick={() => {
                        setShowEditIncomeModal(false);
                        setIncomeToEdit(null);
                      }}
                      className="flex-1 px-6 py-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 font-semibold transition-all duration-200"
                    >
                      {t('dashboard.cancel', 'Annuler')}
                    </button>
                    
                    <button
                      type="submit"
                      className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-blue-700 text-white rounded-xl hover:from-green-700 hover:to-blue-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                    >
                      <svg className="w-5 h-5 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      {t('dashboard.saveChanges', 'Enregistrer')}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Popup de confirmation de suppression */}
        {showDeleteConfirmation && incomeToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-md w-full mx-auto transform transition-all duration-300 scale-100">
              <div className="p-6">
                {/* En-tête avec icône d'avertissement */}
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                    </svg>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
                    {t('dashboard.confirmDeleteTitle', 'Confirmer la suppression')}
                  </h3>
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('dashboard.confirmDeleteMessage', 'Êtes-vous sûr de vouloir supprimer ce revenu ?')}
                  </p>
                </div>

                {/* Détails du revenu à supprimer */}
                <div className="bg-gray-50 dark:bg-gray-700 rounded-xl p-4 mb-6 border border-gray-200 dark:border-gray-600">
                  <div className="flex items-center space-x-3 mb-3">
                    <div className="w-10 h-10 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center">
                      <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                      </svg>
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 dark:text-white">
                        {incomeToDelete.description}
                      </h4>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {new Date(incomeToDelete.date).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-gray-600">
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                      {t('dashboard.amount', 'Montant')}:
                    </span>
                    <span className="text-lg font-bold text-green-600 dark:text-green-400">
                      +{formatCurrency(incomeToDelete.amount)}
                    </span>
                  </div>
                  
                  <div className="mt-2 text-xs text-gray-500 dark:text-gray-400 bg-yellow-50 dark:bg-yellow-900/10 rounded-lg p-2 border border-yellow-200 dark:border-yellow-700">
                    <div className="flex items-center space-x-1">
                      <svg className="w-4 h-4 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <span>
                        {t('dashboard.deleteWarning', 'Cette action est irréversible et affectera votre solde total.')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Boutons d'action */}
                <div className="flex space-x-4">
                  <button
                    onClick={() => {
                      setShowDeleteConfirmation(false);
                      setIncomeToDelete(null);
                    }}
                    className="flex-1 px-6 py-3 border-2 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 hover:border-gray-400 dark:hover:border-gray-500 font-semibold transition-all duration-200"
                  >
                    {t('dashboard.cancel', 'Annuler')}
                  </button>
                  
                  <button
                    onClick={handleDeleteSpecificIncome}
                    className="flex-1 px-6 py-3 bg-gradient-to-r from-red-600 to-red-700 text-white rounded-xl hover:from-red-700 hover:to-red-800 font-semibold shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-105"
                  >
                    <svg className="w-5 h-5 inline mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    {t('dashboard.confirmDelete', 'Supprimer')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        

        {/* Popup de succès/erreur */}
        {successMessage && (
          <div className="fixed top-4 right-4 z-50 animate-slide-in">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-green-200 dark:border-green-700 p-4 max-w-sm">
              <div className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-green-100 dark:bg-green-900 rounded-full flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {successMessage}
                  </p>
                </div>
                <div className="flex-shrink-0">
                  <button
                    onClick={() => setSuccessMessage('')}
                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
    );
  };

  export default Dashboard;