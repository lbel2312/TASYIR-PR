const express = require('express');
const router = express.Router();
const db = require('../models/database');
const auth = require('../middleware/auth');
const { jsPDF } = require('jspdf');
const fs = require('fs');
const path = require('path');


// Middleware d'authentification pour toutes les routes
router.use(auth);

// i18n utilitaires minimaux pour le rapport (FR/AR)
const trMap = {
  fr: {
    reportTitle: 'Rapport Financier Complet',
    reportSimplifiedTitle: 'Rapport Financier',
    period: 'Période',
    user: 'Utilisateur',
    email: 'Email',
    generatedAt: 'Date de génération',
    incomeThisMonth: 'Revenus ce mois',
    expensesThisMonth: 'Dépenses ce mois',
    dashboardSummary: 'Résumé du tableau de bord',
    remainingBudget: 'Budget restant',
    activeGoals: 'Objectifs actifs',
    financialHealth: 'Santé financière',
    savingsRate: "Taux d'épargne",
    expenseRatio: 'Ratio dépenses',
    status: 'Statut',
    excellent: 'Excellent',
    good: 'Bon',
    improve: 'À améliorer',
    dailyExpensesTitle: 'Dépenses quotidiennes du mois',
    goalsTitle: 'Objectifs',
    none: 'Aucun',
    totalIncome: 'Total des revenus',
    totalExpenses: 'Total des dépenses',
    netBalance: 'Solde net',
    page: 'Page',
    of: 'sur',
    footer: 'Généré par TASYIR - Gestionnaire financier personnel',
    axisX: 'Jours',
    axisY: 'MAD',
  },
  ar: {
    reportTitle: 'التقرير المالي الشامل',
    reportSimplifiedTitle: 'تقرير مالي',
    period: 'الفترة',
    user: 'المستخدم',
    email: 'البريد الإلكتروني',
    generatedAt: 'تاريخ الإنشاء',
    incomeThisMonth: 'الدخل هذا الشهر',
    expensesThisMonth: 'النفقات هذا الشهر',
    dashboardSummary: 'ملخص لوحة المعلومات',
    remainingBudget: 'الميزانية المتبقية',
    activeGoals: 'الأهداف النشطة',
    financialHealth: 'الصحة المالية',
    savingsRate: 'معدل الادخار',
    expenseRatio: 'نسبة النفقات',
    status: 'الحالة',
    excellent: 'ممتاز',
    good: 'جيد',
    improve: 'بحاجة للتحسين',
    dailyExpensesTitle: 'النفقات اليومية للشهر',
    goalsTitle: 'الأهداف',
    none: 'لا يوجد',
    totalIncome: 'إجمالي الدخل',
    totalExpenses: 'إجمالي النفقات',
    netBalance: 'الرصيد الصافي',
    page: 'صفحة',
    of: 'من',
    footer: 'تم الإنشاء بواسطة تسيير - نظام إدارة مالية شخصية',
    axisX: 'الأيام',
    axisY: 'درهم',
  }
};

const translate = (lang, key, fallback) => {
  const l = (lang === 'ar' ? 'ar' : 'fr');
  return trMap[l][key] || fallback || key;
};

// Fonction pour traduire les catégories (FR uniquement par défaut)
const translateCategory = (category, lang = 'fr') => {
  if (!category) return lang === 'ar' ? 'أخرى' : 'Autres';
  const translations = {
    food: { fr: 'Nourriture', ar: 'طعام' },
    transport: { fr: 'Transport', ar: 'نقل' },
    entertainment: { fr: 'Loisirs', ar: 'ترفيه' },
    health: { fr: 'Santé', ar: 'صحة' },
    education: { fr: 'Éducation', ar: 'تعليم' },
    shopping: { fr: 'Shopping', ar: 'تسوق' },
    bills: { fr: 'Factures', ar: 'فواتير' },
    other: { fr: 'Autres', ar: 'أخرى' },
    rent: { fr: 'Loyer', ar: 'إيجار' },
    utilities: { fr: 'Services publics', ar: 'مرافق' },
    insurance: { fr: 'Assurance', ar: 'تأمين' },
    savings: { fr: 'Épargne', ar: 'ادخار' },
    investment: { fr: 'Investissement', ar: 'استثمار' },
    income: { fr: 'Revenus', ar: 'دخل' },
    salary: { fr: 'Salaire', ar: 'راتب' },
    freelance: { fr: 'Freelance', ar: 'عمل حر' },
    business: { fr: 'Business', ar: 'أعمال' },
  };
  const key = String(category || '').toLowerCase();
  const found = translations[key];
  if (!found) return category;
  return found[lang === 'ar' ? 'ar' : 'fr'] || category;
};

// Fonction pour formater les montants
const formatCurrency = (amount) => {
  const numAmount = Number(amount) || 0;
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD'
  }).format(numAmount);
};

// Formateur MAD uniforme: 2 décimales, locale dépendante (force chiffres LTR en AR via \u200E)
const formatExactMAD = (amount, lang = 'fr') => {
  const n = Number(amount) || 0;
  const locale = lang === 'ar' ? 'ar-MA' : 'fr-MA';
  const out = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return lang === 'ar' ? `\u200E${out}\u200E` : out;
};

// (Support arabe supprimé)

// Dessine l'entête sur la page courante
const drawHeader = (doc, { title, period, lang = 'fr' }) => {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginLeft = 20;
  const marginRight = 20;
  if (lang !== 'ar') doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 41, 59); // slate-800
  if (lang === 'ar') {
    doc.text(title || 'تقرير مالي', pageWidth - marginRight, 18, { align: 'right' });
  } else {
    doc.text(title || 'Rapport Financier', marginLeft, 18);
  }
  if (lang !== 'ar') doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  if (period) {
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(period, pageWidth - marginRight, 18, { align: 'right' });
  }
  // Ligne séparatrice
  doc.setDrawColor(203, 213, 225); // slate-300
  doc.setLineWidth(0.5);
  doc.line(marginLeft, 22, pageWidth - marginRight, 22);
};

// Route pour générer un rapport financier complet
router.get('/financial', async (req, res) => {
  const utilisateur_id = req.user.id;
  const selectedMonth = (req.query.month || '').toString().slice(0,7); // YYYY-MM
  const lang = 'fr';
  const locale = lang === 'ar' ? 'ar-MA' : 'fr-FR';
  
  try {
    console.log('📄 Génération du rapport financier complet pour l\'utilisateur:', utilisateur_id);
    
    // Préparer bornes de mois si fournie: [monthStart, nextMonthStart)
    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const monthStartStr = selectedMonth ? `${selectedMonth}-01` : null;
    const nextMonthStr = selectedMonth ? (() => { const d = new Date(`${selectedMonth}-01T00:00:00`); d.setMonth(d.getMonth()+1); return toIso(d); })() : null;
    
    // Récupérer toutes les données nécessaires
    const [transactions, userInfo, goals, overview, monthlyData, questionnaire, openingBalance] = await Promise.all([
      // Transactions (filtrées par mois si sélectionné)
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `
          SELECT id, description, amount, type, category, date, created_at
          FROM transactions 
          WHERE utilisateur_id = ?`;
        if (selectedMonth) {
          sql += ` AND date >= ? AND date < ?`;
          params.push(monthStartStr, nextMonthStr);
        }
        sql += ` ORDER BY date ASC, created_at ASC`;
        db.query(sql, params, (err, results) => {
          if (err) reject(err);
          else resolve(results);
        });
      }),
      // Informations utilisateur
      new Promise((resolve, reject) => {
        db.query('SELECT prenom, nom, email FROM utilisateurs WHERE id = ?', [utilisateur_id], (err, results) => {
          if (err) reject(err);
          else resolve(results[0] || {});
        });
      }),
      // Objectifs actifs (carte "Objectifs actifs"), depuis financial_goals
      new Promise((resolve) => {
        const sql = `SELECT id, title, target_amount, current_amount, due_date, status, monthly_savings
                     FROM financial_goals
                     WHERE utilisateur_id = ? AND status = 'active'
                     ORDER BY COALESCE(updated_at, created_at) DESC`;
        db.query(sql, [utilisateur_id], (err, rows) => {
          if (err) { console.warn('⚠️ Impossible de charger financial_goals:', err.code || err.message); return resolve([]); }
          resolve(rows || []);
        });
      }),
      // Vue d'ensemble financière (filtrée par mois si sélectionné)
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `
          SELECT 
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expenses,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0) as balance,
            COUNT(CASE WHEN type = 'income' THEN 1 END) as income_count,
            COUNT(CASE WHEN type = 'expense' THEN 1 END) as expense_count
          FROM transactions 
          WHERE utilisateur_id = ?`;
        if (selectedMonth) {
          sql += ` AND date >= ? AND date < ?`;
          params.push(monthStartStr, nextMonthStr);
        }
        db.query(sql, params, (err, results) => {
          if (err) reject(err);
          else resolve(results[0] || {});
        });
      }),
      // Données mensuelles (si un mois est sélectionné, cibler uniquement ce mois)
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `
          SELECT 
            DATE_FORMAT(date, '%Y-%m') as month,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as monthly_income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as monthly_expenses,
            COUNT(*) as tx_count
          FROM transactions 
          WHERE utilisateur_id = ? `;
        if (selectedMonth) {
          sql += ` AND date >= ? AND date < ?`;
          params.push(monthStartStr, nextMonthStr);
        }
        sql += ` GROUP BY DATE_FORMAT(date, '%Y-%m')
                 ORDER BY month DESC`;
        db.query(sql, params, (err, results) => {
          if (err) reject(err);
          else resolve(results || []);
        });
      }),
      // Dernier questionnaire (pour Budget)
      new Promise((resolve) => {
        db.query('SELECT * FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1', [utilisateur_id], (err, rows) => {
          if (err || !rows || rows.length === 0) return resolve(null);
          const r = rows[0];
          let custom = {};
          try { custom = r.categories_personnalisees ? JSON.parse(r.categories_personnalisees) : {}; } catch {}
          resolve({
            total_revenus: Number(r.total_revenus) || 0,
            total_depenses: Number(r.total_depenses) || 0,
            capacite_epargne: Number(r.capacite_epargne) || 0,
            revenus_mensuels: Number(r.revenus_mensuels) || 0,
            revenu_supplementaire: Number(r.revenu_supplementaire) || 0,
            reserve: Number(r.reserve) || 0,
            categories_personnalisees: custom
          });
        });
      }),
      // Solde d'ouverture (avant le 1er du mois sélectionné)
      new Promise((resolve, reject) => {
        if (!selectedMonth) return resolve(null);
        const sql = `SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0) AS opening
                     FROM transactions WHERE utilisateur_id = ? AND date < ?`;
        db.query(sql, [utilisateur_id, monthStartStr], (err, rows) => {
          if (err) reject(err); else resolve(Number(rows[0]?.opening || 0));
        });
      })
    ]);

    console.log('📊 Données récupérées:');
    console.log('  - Transactions:', transactions?.length || 0);
    console.log('  - UserInfo:', userInfo ? 'OK' : 'NULL');
    console.log('  - Goals:', goals?.length || 0);
    console.log('  - Overview:', overview ? 'OK' : 'NULL');
    console.log('  - MonthlyData:', monthlyData?.length || 0);
    console.log('  - Questionnaire:', questionnaire ? 'OK' : 'NULL');
    // Ensemble des catégories personnalisées actives (du tableau de bord)
    const activeCustomCats = new Set(
      Object.keys(questionnaire?.categories_personnalisees || {})
        .map(k => k?.toString().trim().toLowerCase())
    );

    // Règle: si un mois est sélectionné mais aucune donnée n'existe pour ce mois, bloquer le téléchargement
    if (selectedMonth) {
      const hasMonthRow = Array.isArray(monthlyData) && monthlyData.some(m => m.month === selectedMonth);
      const hasTx = Array.isArray(transactions) && transactions.length > 0;
      if (!hasMonthRow && !hasTx) {
        return res.status(404).json({
          error: `Aucune donnée trouvée pour le mois ${selectedMonth}.` ,
          code: 'MONTH_NOT_FOUND'
        });
      }
    }

    // Créer le PDF
    const doc = new jsPDF();
    // Mise en page de base
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const marginLeft = 20;
    const marginRight = 20;
    const contentWidth = pageWidth - marginLeft - marginRight;
    
    // Configuration des polices et couleurs
    if (lang !== 'ar') doc.setFont('helvetica');
    doc.setTextColor(30, 41, 59); // slate-800
    // Arabic font setup removed
    
    // Entête global (titre + période)
    const periodText = (selectedMonth
      ? new Date(selectedMonth + '-01').toLocaleDateString(locale, { month: 'long', year: 'numeric' })
      : new Date().toLocaleDateString(locale, { month: 'long', year: 'numeric' })
    );
    drawHeader(doc, { title: translate(lang, 'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
    
    // Informations utilisateur
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139); // slate-500
    const userName = `${userInfo.prenom || ''} ${userInfo.nom || ''}`.trim() || (lang==='ar'?'مستخدم':'Utilisateur');
    if (lang === 'ar') {
      doc.text(`${translate(lang,'user')}: ${userName}`, pageWidth - marginRight, 35, { align: 'right' });
      if (userInfo.email) {
        doc.text(`${translate(lang,'email')}: ${userInfo.email}`, pageWidth - marginRight, 43, { align: 'right' });
      }
      doc.text(`${translate(lang,'generatedAt')}: ${new Date().toLocaleDateString(locale)}`, pageWidth - marginRight, 51, { align: 'right' });
    } else {
      doc.text(`${translate(lang,'user')}: ${userName}`, marginLeft, 35);
      if (userInfo.email) {
        doc.text(`${translate(lang,'email')}: ${userInfo.email}`, marginLeft, 43);
      }
      doc.text(`${translate(lang,'generatedAt')}: ${new Date().toLocaleDateString(locale)}`, marginLeft, 51);
    }
    
    let yPosition = 70;

    // ===== Rapport simplifié: Revenus ce mois, Dépenses ce mois, puis Objectifs =====
    // Calcule 'Revenus ce mois' comme sur le tableau de bord: salaire + revenus supplémentaires
    const isSalaryCat = (c) => {
      const s = String(c || '').toLowerCase();
      return ['salary', 'salaire', 'base_salary', 'revenu_fixe'].includes(s);
    };
    const salaryFromQuestionnaire = questionnaire ? Number(questionnaire.revenus_mensuels || 0) : 0;
    const salaryFromTx = (transactions || [])
      .filter(t => t.type === 'income' && isSalaryCat(t.category))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const salaryMonthly = salaryFromQuestionnaire > 0 ? salaryFromQuestionnaire : salaryFromTx;
    const extraFromQuestionnaire = questionnaire ? Number(questionnaire.revenu_supplementaire || 0) : 0;
    const extraFromTx = (transactions || [])
      .filter(t => t.type === 'income' && !isSalaryCat(t.category))
      .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const extraIncomeMonthly = extraFromQuestionnaire > 0 ? extraFromQuestionnaire : extraFromTx;
    const totalIncomeDisplayed = salaryMonthly + extraIncomeMonthly;

    // Ligne: Revenus ce mois
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(30, 41, 59);
    doc.text(translate(lang,'incomeThisMonth'), marginLeft, yPosition);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    const incomeMAD_simple = new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' })
      .format(Number(totalIncomeDisplayed) || 0);
    doc.setTextColor(51, 102, 85); // neutral green-ish dark
    doc.text(incomeMAD_simple, pageWidth - marginRight, yPosition, { align: 'right' });
    doc.setTextColor(30, 41, 59); // reset
    // Période affichée pour Revenus
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`${translate(lang,'period')}: ${periodText}`, pageWidth - marginRight, yPosition + 6, { align: 'right' });
    yPosition += 14;

    // Déterminer les dépenses exactes du mois sélectionné (comme la carte 'Dépenses ce mois')
    const selectedRowForMonth = selectedMonth && Array.isArray(monthlyData)
      ? monthlyData.find(m => m.month === selectedMonth)
      : null;
    // Dépenses du mois (alignées avec la carte du tableau de bord)
    // 1) Si le questionnaire expose un total_depenses (>0), on le privilégie
    // 2) Sinon, fallback sur l'agrégat mensuel calculé comme avant
    const qMonthlyExpenses = Number(questionnaire?.total_depenses || 0);
    const exactMonthlyExpenses = qMonthlyExpenses > 0
      ? qMonthlyExpenses
      : (selectedRowForMonth ? Number(selectedRowForMonth.monthly_expenses) || 0 : (Number(overview.total_expenses) || 0));

    // Ligne: Dépenses ce mois
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(translate(lang,'expensesThisMonth'), marginLeft, yPosition);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13);
    const expensesMAD_simple = new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' })
      .format(exactMonthlyExpenses);
    doc.setTextColor(136, 19, 19); // neutral dark red
    doc.text(expensesMAD_simple, pageWidth - marginRight, yPosition, { align: 'right' });
    doc.setTextColor(30, 41, 59); // reset
    // Période affichée pour Dépenses
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`${translate(lang,'period')}: ${periodText}`, pageWidth - marginRight, yPosition + 6, { align: 'right' });
    yPosition += 20;

    // Résumé du tableau de bord (cartes)
    (function renderDashboardCards(){
      const contentWidth = pageWidth - marginLeft - marginRight;
      const gap = 10;
      const cols = 3;
      const cardW = (contentWidth - gap * (cols - 1)) / cols;
      const cardH = 26;

      // Valeurs
      const revenus = Number(totalIncomeDisplayed) || 0;
      const depenses = Number(exactMonthlyExpenses) || 0;
      // Épargne mensuelle définie: somme des monthly_savings des objectifs actifs
      const totalMonthlySavings = Array.isArray(goals)
        ? goals.reduce((sum, g) => sum + (Number(g.monthly_savings) || 0), 0)
        : 0;
      // Budget restant = Revenus ce mois - Dépenses ce mois - Épargne mensuelle définie
      const budgetRestant = revenus - depenses - totalMonthlySavings;
      const activeGoalsCount = Array.isArray(goals) ? goals.length : 0;
      const savingRate = revenus > 0 ? ((revenus - depenses) / revenus) * 100 : 0;
      const spendRatio = revenus > 0 ? (depenses / revenus) * 100 : 0;
      const healthLabel = savingRate >= 20 ? 'Excellent' : (savingRate >= 10 ? 'Bon' : 'À améliorer');

      // Titre
      doc.setFont('helvetica','bold');
      doc.setFontSize(12);
      doc.setTextColor(30,41,59);
      doc.text(translate(lang,'dashboardSummary'), marginLeft, yPosition);
      yPosition += 8;

      // Row 1: Revenus | Dépenses | Budget restant
      const row1Y = yPosition;
      const cards1 = [
        { label: translate(lang,'incomeThisMonth'), value: new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }).format(revenus), color: [71,85,105] },
        { label: translate(lang,'expensesThisMonth'), value: new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }).format(depenses), color: [100,116,139] },
        { label: translate(lang,'remainingBudget'), value: new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }).format(budgetRestant), color: [51,65,85] },
      ];
      cards1.forEach((c, i) => {
        const x = marginLeft + i * (cardW + gap);
        doc.setFillColor(248,250,252);
        doc.rect(x, row1Y, cardW, cardH, 'F');
        doc.setDrawColor(226,232,240);
        doc.rect(x, row1Y, cardW, cardH, 'S');
        // Accent bar
        doc.setFillColor(c.color[0], c.color[1], c.color[2]);
        doc.rect(x, row1Y, 4, cardH, 'F');
        // Texts
        doc.setFont('helvetica','normal');
        doc.setFontSize(9);
        doc.setTextColor(100,116,139);
        doc.text(c.label, x + 8, row1Y + 9);
        doc.setFont('helvetica','bold');
        doc.setTextColor(30,41,59);
        doc.setFontSize(11);
        doc.text(c.value, x + 8, row1Y + 19);
      });
      yPosition = row1Y + cardH + 10;
      doc.setFont('helvetica','normal');
      doc.setFontSize(9);
      doc.setTextColor(71,85,105);
      doc.text(`Épargne mensuelle définie totale: ${formatExactMAD(totalMonthlySavings)}`, marginLeft, yPosition);
      yPosition += 8;

      // Row 2: Objectifs actifs | Santé financière (Taux d'épargne, Ratio dépenses, Statut)
      const row2Y = yPosition;
      // Objectifs actifs card
      const xGoals = marginLeft;
      doc.setFillColor(248,250,252);
      doc.rect(xGoals, row2Y, cardW, cardH, 'F');
      doc.setDrawColor(226,232,240);
      doc.rect(xGoals, row2Y, cardW, cardH, 'S');
      doc.setFillColor(139,92,246); // purple accent
      doc.rect(xGoals, row2Y, 4, cardH, 'F');
      doc.setFont('helvetica','normal');
      doc.setFontSize(9);
      doc.setTextColor(100,116,139);
      doc.text(translate(lang,'activeGoals'), xGoals + 8, row2Y + 9);
      doc.setFont('helvetica','bold');
      doc.setTextColor(30,41,59);
      doc.setFontSize(11);
      doc.text(String(activeGoalsCount), xGoals + 8, row2Y + 19);

      // Santé financière card spans 2 columns (2*cardW + gap)
      const healthW = cardW * 2 + gap;
      const xHealth = marginLeft + cardW + gap;
      doc.setFillColor(248,250,252);
      doc.rect(xHealth, row2Y, healthW, cardH, 'F');
      doc.setDrawColor(226,232,240);
      doc.rect(xHealth, row2Y, healthW, cardH, 'S');
      doc.setFillColor(16,185,129); // teal accent
      doc.rect(xHealth, row2Y, 4, cardH, 'F');
      doc.setFont('helvetica','bold');
      doc.setFontSize(9);
      doc.setTextColor(100,116,139);
      doc.text(translate(lang,'financialHealth'), xHealth + 8, row2Y + 9);
      doc.setFont('helvetica','normal');
      doc.setTextColor(71,85,105);
      doc.setFontSize(9);
      const sr = `${savingRate.toFixed(1)}%`;
      const rr = `${spendRatio.toFixed(1)}%`;
      const hLabel = savingRate >= 20 ? translate(lang,'excellent') : (savingRate >= 10 ? translate(lang,'good') : translate(lang,'improve'));
      doc.text(`${translate(lang,'savingsRate')}: ${sr}`, xHealth + 8, row2Y + 18);
      doc.text(`${translate(lang,'expenseRatio')}: ${rr}  |  ${translate(lang,'status')}: ${hLabel}`, xHealth + healthW - 6, row2Y + 18, { align: 'right' });

      yPosition = row2Y + cardH + 16;
    })();

    // Diagramme: Dépenses quotidiennes du mois sélectionné (barres)
    if (selectedMonth) {
      console.log('📊 Génération du graphique des dépenses quotidiennes pour le mois:', selectedMonth);
      
      // 1. Préparer les données
      const monthDate = new Date(selectedMonth + '-01T00:00:00');
      const year = monthDate.getFullYear();
      const month = monthDate.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      
      // Initialiser un tableau pour stocker les dépenses par jour
      const dailyExpenses = new Array(daysInMonth).fill(0);
      let hasData = false;

      console.log(`📅 Mois: ${month+1}/${year}, Jours dans le mois: ${daysInMonth}`);

      // 2. Traiter les transactions
      (transactions || []).forEach(transaction => {
        try {
          // Vérifier si c'est une dépense
          if (transaction.type !== 'expense') return;

          // Convertir la date en objet Date
          const txDate = new Date(transaction.date);
          if (isNaN(txDate.getTime())) {
            console.warn('Date invalide pour la transaction:', transaction);
            return;
          }

          // Vérifier si la transaction est dans le mois sélectionné
          if (txDate.getFullYear() === year && txDate.getMonth() === month) {
            const day = txDate.getDate() - 1; // index 0-based
            if (day >= 0 && day < daysInMonth) {
              const amount = Math.abs(parseFloat(transaction.amount) || 0);
              if (amount > 0) {
                dailyExpenses[day] += amount;
                hasData = true;
              }
            }
          }
        } catch (error) {
          console.error('Erreur lors du traitement de la transaction:', error, transaction);
        }
      });

      console.log('📊 Dépenses quotidiennes calculées:', dailyExpenses);

      // 3. Préparer l'affichage du graphique
      const contentWidth = pageWidth - marginLeft - marginRight;
      const chartH = 80; // Hauteur augmentée pour une meilleure lisibilité
      const chartX = marginLeft;
      const chartY = yPosition;

      // Titre section
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(30, 40, 59);
      doc.text(translate(lang, 'dailyExpensesTitle'), chartX, chartY);
      yPosition += 10;

      // Saut de page si nécessaire
      if (yPosition + chartH + 30 > 285) {
        doc.addPage();
        drawHeader(doc, { 
          title: translate(lang, 'reportTitle'), 
          period: `${translate(lang, 'period')}: ${periodText}`,
          lang
        });
        yPosition = 30;
      }

      const chartTop = yPosition + 6;
      const chartW = contentWidth;
      
      // Filtrer les jours avec des dépenses
      const nonZeroDays = dailyExpenses
        .map((val, day) => ({ day: day + 1, val }))
        .filter(d => d.val > 0);
      
      const maxVal = Math.max(1, ...dailyExpenses);
      const scaleY = chartH / maxVal;
      const gap = 2;
      const barW = Math.max(1, Math.floor((chartW - gap * (daysInMonth + 1)) / daysInMonth));

      // Axes
      doc.setDrawColor(180, 180, 180);
      doc.setLineWidth(0.3);
      // Axe Y
      doc.line(chartX, chartTop, chartX, chartTop + chartH);
      // Axe X
      doc.line(chartX, chartTop + chartH, chartX + chartW, chartTop + chartH);

      // Légende axe Y
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(translate(lang, 'axisY'), chartX - 8, chartTop - 2, { angle: 0 });
      
      // Légende axe X
      doc.text(translate(lang, 'axisX'), chartX + chartW - 10, chartTop + chartH + 12);

      // Échelles sur l'axe Y
      [0, 0.25, 0.5, 0.75, 1].forEach(p => {
        const y = chartTop + chartH - (chartH * p);
        doc.setDrawColor(230, 230, 230);
        doc.line(chartX, y, chartX + chartW, y);
        const val = Math.round(maxVal * p * 10) / 10; // Arrondir à 1 décimale
        doc.text(formatCurrency(val), chartX - 4, y - 1, { align: 'right' });
      });

      if (!hasData) {
        // Aucune donnée: afficher un message explicite
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text(
          'Aucune dépense enregistrée pour ce mois.', 
          chartX + chartW / 2, 
          chartTop + chartH / 2, 
          { align: 'center' }
        );
        console.log('⚠️ Aucune donnée de dépense trouvée pour le mois sélectionné');
      } else {
        // Dessiner les barres pour chaque jour du mois
        for (let day = 0; day < daysInMonth; day++) {
          const amount = dailyExpenses[day];
          if (amount > 0) {
            const h = Math.round(amount * scaleY);
            const x = chartX + gap + day * (barW + gap);
            const y = chartTop + chartH - h;
            
            // Couleur différente selon le montant
            const colorIntensity = Math.min(200, 100 + Math.floor(amount / maxVal * 100));
            doc.setFillColor(59, 130, 246, 0.8); // Bleu avec transparence
            
            // Dessiner la barre
            doc.rect(x, y, barW, h, 'F');
            
            // Ajouter une bordure subtile
            doc.setDrawColor(29, 78, 216, 0.5);
            doc.rect(x, y, barW, h, 'S');
          }
          
          // Afficher le numéro du jour (tous les 5 jours ou premier/dernier)
          if ((day + 1) % 5 === 0 || day === 0 || day === daysInMonth - 1) {
            doc.setFontSize(7);
            doc.setTextColor(100);
            doc.text(
              String(day + 1), 
              chartX + gap + day * (barW + gap) + barW / 2, 
              chartTop + chartH + 8, 
              { align: 'center' }
            );
          }
        }
        
        console.log('✅ Graphique des dépenses quotidiennes généré avec succès');
      }

      yPosition = chartTop + chartH + 20;
    }

    // Objectifs actifs (récents)
    // Ensure the section header stays with at least the first row on the same page
    const sectionHeaderHeight = 10;
    const goalsRowHeight = 14;
    if (yPosition + sectionHeaderHeight + goalsRowHeight > 270) {
      doc.addPage();
      drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
      yPosition = 30;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(translate(lang,'goalsTitle'), marginLeft, yPosition);
    doc.setDrawColor(220, 220, 220);
    doc.line(marginLeft, yPosition + 2, pageWidth - marginRight, yPosition + 2);
    yPosition += 10;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    if (goals && goals.length > 0) {
      goals.slice(0, 8).forEach((g, i) => {
        // If the next row won't fit, add a page before drawing it
        if (yPosition + goalsRowHeight > 270) {
          doc.addPage();
          drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
          yPosition = 30;
        }
        const progress = Number(g.current_amount) && Number(g.target_amount) ? ((Number(g.current_amount) / Number(g.target_amount)) * 100) : 0;
        // Zebra background row
        const rowW = pageWidth - marginLeft - marginRight;
        const rowH = 10;
        const isEven = i % 2 === 0;
        doc.setFillColor(isEven ? 248 : 255, isEven ? 250 : 255, isEven ? 252 : 255);
        doc.setDrawColor(235, 235, 235);
        doc.rect(marginLeft, yPosition - 6, rowW, rowH, 'F');
        doc.rect(marginLeft, yPosition - 6, rowW, rowH, 'S');
        // Texts
        doc.setTextColor(70, 70, 70);
        doc.text(`${i + 1}. ${g.title || 'Objectif'}`, marginLeft + 2, yPosition);
        const right = `${new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }).format(Number(g.target_amount)||0)}  |  ${progress.toFixed(1)}%`;
        doc.text(right, pageWidth - marginRight - 2, yPosition, { align: 'right' });
        // Afficher l'échéance si disponible
        if (g.due_date) {
          const due = new Date(g.due_date).toLocaleDateString(locale);
          doc.setFontSize(8);
          doc.setTextColor(100, 116, 139);
          doc.text(`Échéance: ${due}`, pageWidth - marginRight - 2, yPosition + 6, { align: 'right' });
          doc.setFontSize(10);
          doc.setTextColor(71, 85, 105);
        }
        yPosition += 14;
      });
    } else {
      doc.setFont('helvetica','normal');
      doc.setFontSize(9);
      doc.setTextColor(100,116,139);
      doc.text(translate(lang,'none'), marginLeft, yPosition);
      yPosition += 12;
    }

    // Transactions du mois (déjà filtrées en SQL si selectedMonth), mais on garde monthTx pour clarté
    const monthTx = Array.isArray(transactions) ? transactions : [];
    const txRows = monthTx
      ? monthTx.filter(t => {
          const rawCat = String(t.category || '').toLowerCase();
          const isOther = ['other','others','autre','autres'].includes(rawCat);
          if (!isOther) return true; // catégories standards conservées
          const rawDesc = (t.description || '').toString();
          const normalizedDesc = rawDesc.replace(/\u00A0/g, ' ').trim();
          const parts = normalizedDesc.split(/\s*[-—–:]\s*/);
          let customName = null;
          if (parts.length > 1) {
            const last = parts[parts.length - 1];
            const cleanedPart = (last || '')
              .replace(/\u00A0/g, ' ')
              .normalize('NFKD')
              .replace(/[\u0000-\u001F\u007F]/g, '')
              .replace(/[^\p{L}\p{N}\s\-._]/gu, '')
              .replace(/\s+/g, ' ')
              .trim();
            if (cleanedPart) customName = cleanedPart.toLowerCase();
          }
          return !!(customName && activeCustomCats.has(customName));
        })
      : [];
    if (txRows.length > 0) {
      // Saut de page si proche du bas
      if (yPosition + 20 > 270) {
        doc.addPage();
        drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
        yPosition = 30;
      }
      // Titre
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(30, 41, 59);
      doc.text('Transactions', marginLeft, yPosition);
      doc.setDrawColor(220, 220, 220);
      doc.line(marginLeft, yPosition + 2, pageWidth - marginRight, yPosition + 2);
      yPosition += 10;

      const headerH = 8;
      // Ajustement des positions des colonnes avec plus d'espacement
      const colDateX = marginLeft + 10;      // Colonne Date
      const colDescX = colDateX + 70;        // +70px d'espace après la date
      const colCatX = colDescX + 120;        // +120px d'espace après la description
      const colTypeX = colCatX + 80;         // +80px d'espace après la catégorie
      const colAmtX = pageWidth - marginRight - 20;  // 20px de marge à droite

      const drawTxHeader = () => {
        doc.setFillColor(240, 240, 240);
        doc.rect(marginLeft, yPosition - 4, contentWidth, headerH, 'F');
        doc.setDrawColor(200, 200, 200);
        doc.rect(marginLeft, yPosition - 4, contentWidth, headerH, 'S');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(71, 85, 105);
        // En-têtes avec largeurs maximales cohérentes
        doc.text('Date', colDateX, yPosition, { maxWidth: 60 });
        doc.text('Description', colDescX, yPosition, { maxWidth: 110 });
        doc.text('Catégorie', colCatX, yPosition, { maxWidth: 70 });
        doc.text('Type', colTypeX, yPosition, { maxWidth: 60 });
        doc.text('Montant', colAmtX, yPosition, { align: 'right' });
        yPosition += 10;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(70, 70, 70);
      };

      drawTxHeader();

      const rowH = 10;
      txRows.forEach((t, idx) => {
        // Saut de page si nécessaire
        if (yPosition + rowH > 270) {
          doc.addPage();
          drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
          yPosition = 30;
          drawTxHeader();
        }
        const isEven = idx % 2 === 0;
        doc.setFillColor(isEven ? 248 : 255, isEven ? 250 : 255, isEven ? 252 : 255);
        doc.setDrawColor(235, 235, 235);
        doc.rect(marginLeft, yPosition - 6, contentWidth, rowH, 'F');
        doc.rect(marginLeft, yPosition - 6, contentWidth, rowH, 'S');

        const dateTxt = t.date ? new Date(t.date).toLocaleDateString(locale) : '—';
        const rawDesc = (t.description || '').toString();
        // Helper nettoyage: supprimer caractères indésirables et normaliser
        const clean = (s) => (s || '')
          .replace(/\u00A0/g, ' ') // NBSP -> espace
          .normalize('NFKD')
          .replace(/[\u0000-\u001F\u007F]/g, '') // contrôles
          .replace(/[^\p{L}\p{N}\s\-._]/gu, '') // garder lettres/chiffres/espaces/-. _
          .replace(/\s+/g, ' ')
          .trim();
        // Détection 'other' élargie
        const rawCat = String(t.category || '').toLowerCase();
        const isOther = ['other','others','autre','autres'].includes(rawCat);
        // Extraire systématiquement le libellé après un séparateur ( -, —, –, : ) pour la Description
        let customName = null;
        const normalizedDesc = rawDesc.replace(/\u00A0/g, ' ').trim();
        const parts = normalizedDesc.split(/\s*[-—–:]\s*/);
        if (parts.length > 1) {
          const last = parts[parts.length - 1];
          const cleanedPart = clean(last);
          if (cleanedPart) customName = cleanedPart;
        }
        // Description/Catégorie affichées
        let descBase = customName ? customName : clean(rawDesc);
        // N'afficher un nom custom (other) que s'il est actif sur le tableau de bord
        let catKeyRaw = (t.category || 'other').toString();
        let catKey = catKeyRaw.toLowerCase();
        let catDisplayKey = catKey;
        if (isOther) {
          const customLower = (customName || '').toLowerCase();
          if (customLower && activeCustomCats.has(customLower)) {
            catDisplayKey = customLower; // custom actif
          } else {
            catDisplayKey = 'other'; // fallback générique
          }
        }
        let cat = catDisplayKey === 'other'
          ? translateCategory('other', 'fr')
          : (isOther && catDisplayKey ? catDisplayKey : translateCategory(catKeyRaw, 'fr'));
        // Si catégorie 'other', forcer les deux à n'afficher que le nom extrait
        if (isOther) {
          let fallbackExtract = customName;
          if (!fallbackExtract) {
            // Essayer de prendre la dernière partie significative (mots lettres/chiffres)
            const tokens = clean(rawDesc).split(' ').filter(Boolean);
            if (tokens.length > 0) fallbackExtract = tokens[tokens.length - 1];
          }
          if (fallbackExtract) {
            descBase = fallbackExtract;
            // Vérifier l'activité avant d'afficher comme catégorie
            const fbLower = fallbackExtract.toLowerCase();
            if (activeCustomCats.has(fbLower)) {
              cat = fallbackExtract;
            } else {
              cat = translateCategory('other','fr');
            }
          }
        }
        const desc = descBase.length > 30 ? descBase.slice(0, 27) + '…' : (descBase || '—');
        const typeTxt = t.type === 'income' ? 'Revenu' : 'Dépense';
        const amtTxt = new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }).format(Number(t.amount)||0);
        // Affichage avec largeurs maximales pour éviter les chevauchements
        doc.text(dateTxt, colDateX, yPosition, { maxWidth: 60 });
        doc.text(desc, colDescX, yPosition, { maxWidth: 110, ellipsis: true });
        doc.text(cat, colCatX, yPosition, { maxWidth: 70, ellipsis: true });
        doc.text(typeTxt, colTypeX, yPosition, { maxWidth: 60 });
        doc.text((t.type === 'income' ? '+' : '-') + amtTxt, colAmtX, yPosition, { align: 'right' });
        yPosition += 12;
      });
    }

    // === Section Top catégories (Top 5 dépenses) ===
    try {
      // Agréger les dépenses par catégorie (en respectant les catégories actives)
      const expenseRows = (Array.isArray(monthTx) ? monthTx : [])
        .filter(t => String(t.type) === 'expense')
        // Exclure les dépenses liées aux catégories personnalisées supprimées
        .filter(t => {
          const rawCat = String(t.category || '').toLowerCase();
          const isOther = ['other','others','autre','autres'].includes(rawCat);
          if (!isOther) return true;
          const rawDesc = (t.description || '').toString();
          const normalizedDesc = rawDesc.replace(/\u00A0/g, ' ').trim();
          const parts = normalizedDesc.split(/\s*[-—–:]\s*/);
          let customName = null;
          if (parts.length > 1) {
            const last = parts[parts.length - 1];
            const cleanedPart = (last || '')
              .replace(/\u00A0/g, ' ')
              .normalize('NFKD')
              .replace(/[\u0000-\u001F\u007F]/g, '')
              .replace(/[^\p{L}\p{N}\s\-._]/gu, '')
              .replace(/\s+/g, ' ')
              .trim();
            if (cleanedPart) customName = cleanedPart.toLowerCase();
          }
          return !!(customName && activeCustomCats.has(customName));
        });
      // Toujours rendre la section avec un message si aucune dépense
      if (expenseRows.length === 0) {
        if (yPosition + 28 > 270) {
          doc.addPage();
          drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
          yPosition = 30;
        }
        doc.setFont('helvetica','bold');
        doc.setFontSize(12);
        doc.setTextColor(30,41,59);
        doc.text('Top catégories (dépenses)', marginLeft, yPosition);
        doc.setDrawColor(220,220,220);
        doc.line(marginLeft, yPosition + 2, pageWidth - marginRight, yPosition + 2);
        yPosition += 10;
        doc.setFont('helvetica','normal');
        doc.setFontSize(9);
        doc.setTextColor(100,116,139);
        doc.text('Aucune dépense enregistrée pour ce mois.', marginLeft, yPosition);
        yPosition += 14;
      } else {
      const totalExpensesForTop = expenseRows.reduce((s, t) => s + (Number(t.amount) || 0), 0);
      const byCat = {};
      const clean = (s) => (s || '')
        .replace(/\u00A0/g, ' ')
        .normalize('NFKD')
        .replace(/[\u0000-\u001F\u007F]/g, '')
        .replace(/[^\p{L}\p{N}\s\-._]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
      for (const t of expenseRows) {
        const rawCat = String(t.category || '').toLowerCase();
        const isOther = ['other','others','autre','autres'].includes(rawCat);
        let key = rawCat || 'other';
        if (isOther) {
          const rawDesc = (t.description || '').toString();
          const normalizedDesc = rawDesc.replace(/\u00A0/g, ' ').trim();
          const parts = normalizedDesc.split(/\s*[-—–:]\s*/);
          let customName = null;
          if (parts.length > 1) {
            const last = parts[parts.length - 1];
            const cleanedPart = clean(last);
            if (cleanedPart) customName = cleanedPart.toLowerCase();
          }
          // Utiliser la custom uniquement si active, sinon regrouper sous 'other'
          if (customName && activeCustomCats.has(customName)) {
            key = customName;
          } else {
            key = 'other';
          }
        } else {
          key = (t.category || 'other').toString();
        }
        const amt = Number(t.amount) || 0;
        byCat[key] = (byCat[key] || 0) + amt;
      }
      // Comptage par catégorie
      const countByCat = {};
      for (const t of expenseRows) {
        const rawCat = String(t.category || '').toLowerCase();
        const isOther = ['other','others','autre','autres'].includes(rawCat);
        let key = isOther ? (() => {
          const rawDesc = (t.description || '').toString();
          const normalizedDesc = rawDesc.replace(/\u00A0/g, ' ').trim();
          const parts = normalizedDesc.split(/\s*[-—–:]\s*/);
          let customName = null;
          if (parts.length > 1) {
            const last = parts[parts.length - 1];
            const cleanedPart = (last || '')
              .replace(/\u00A0/g, ' ')
              .normalize('NFKD')
              .replace(/[\u0000-\u001F\u007F]/g, '')
              .replace(/[^\p{L}\p{N}\s\-._]/gu, '')
              .replace(/\s+/g, ' ')
              .trim();
            if (cleanedPart) customName = cleanedPart.toLowerCase();
          }
          return (customName && activeCustomCats.has(customName)) ? customName : 'other';
        })() : (t.category || 'other').toString();
        countByCat[key] = (countByCat[key] || 0) + 1;
      }

      const topList = Object.entries(byCat)
        .map(([cat, amt]) => ({ cat, amt: Number(amt) || 0, pct: totalExpensesForTop > 0 ? (Number(amt) / totalExpensesForTop) * 100 : 0, cnt: countByCat[cat] || 0 }))
        .sort((a, b) => b.amt - a.amt)
        .slice(0, 5);

      if (topList.length > 0) {
        // Saut de page si proche du bas
        if (yPosition + 28 > 270) {
          doc.addPage();
          drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
          yPosition = 30;
        }

        // Titre
        doc.setFont('helvetica','bold');
        doc.setFontSize(12);
        doc.setTextColor(30,41,59);
        doc.text('Top catégories (dépenses)', marginLeft, yPosition);
        doc.setDrawColor(220,220,220);
        doc.line(marginLeft, yPosition + 2, pageWidth - marginRight, yPosition + 2);
        yPosition += 10;

        // En-tête du tableau
        const headerH2 = 8;
        const colCat2X = marginLeft + 2;
        const colAmt2X = pageWidth - marginRight - 60;
        const colCnt2X = pageWidth - marginRight - 32;
        const colPct2X = pageWidth - marginRight - 2;
        doc.setFillColor(240,240,240);
        doc.rect(marginLeft, yPosition - 4, contentWidth, headerH2, 'F');
        doc.setDrawColor(200,200,200);
        doc.rect(marginLeft, yPosition - 4, contentWidth, headerH2, 'S');
        doc.setFont('helvetica','bold');
        doc.setFontSize(9);
        doc.setTextColor(71,85,105);
        doc.text('Catégorie', colCat2X, yPosition);
        doc.text('Montant', colAmt2X, yPosition);
        doc.text('Tx', colCnt2X, yPosition);
        doc.text('%', colPct2X, yPosition, { align: 'right' });
        yPosition += 10;

        // Lignes
        const rowH2 = 10;
        topList.forEach((row, idx) => {
          if (yPosition + rowH2 > 270) {
            doc.addPage();
            drawHeader(doc, { title: translate(lang,'reportTitle'), period: `${translate(lang,'period')}: ${periodText}`, lang });
            yPosition = 30;
            // réimprimer l'en-tête
            doc.setFillColor(240,240,240);
            doc.rect(marginLeft, yPosition, contentWidth, headerH2, 'F');
            doc.setDrawColor(200,200,200);
            doc.rect(marginLeft, yPosition, contentWidth, headerH2, 'S');
            doc.setFont('helvetica','bold');
            doc.setFontSize(9);
            doc.setTextColor(71,85,105);
            doc.text('Catégorie', colCat2X, yPosition + 5);
            doc.text('Montant', colAmt2X, yPosition + 5);
            doc.text('Tx', colCnt2X, yPosition + 5);
            doc.text('%', colPct2X, yPosition + 5, { align: 'right' });
            yPosition += 12;
          }

          const isEven = idx % 2 === 0;
          doc.setFillColor(isEven ? 248 : 255, isEven ? 250 : 255, isEven ? 252 : 255);
          doc.setDrawColor(235,235,235);
          doc.rect(marginLeft, yPosition - 6, contentWidth, rowH2, 'F');
          doc.rect(marginLeft, yPosition - 6, contentWidth, rowH2, 'S');

          const catLabel = (['other','others','autre','autres'].includes(String(row.cat).toLowerCase()))
            ? translateCategory('other','fr')
            : row.cat;
          const amtTxt = formatExactMAD(row.amt);
          const cntTxt = String(row.cnt || 0);
          const pctTxt = `${row.pct.toFixed(1)}%`;
          doc.setFont('helvetica','normal');
          doc.setFontSize(10);
          doc.setTextColor(70,70,70);
          doc.text(catLabel, colCat2X, yPosition);
          doc.text(amtTxt, colAmt2X, yPosition);
          doc.text(cntTxt, colCnt2X, yPosition);
          doc.text(pctTxt, colPct2X, yPosition, { align: 'right' });
          yPosition += 12;
        });
      }
      }
    } catch (e) {
      console.warn('Top catégories non généré:', e.message);
    }

    // Pied de page minimal
    const pageCount_simple = doc.internal.getNumberOfPages();
    for (let i = 1; i <= pageCount_simple; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184); // slate-400
      const pageStr = `${translate(lang,'page')} ${i} ${translate(lang,'of')} ${pageCount_simple}`;
      doc.text(pageStr, 105, 290, { align: 'center' });
      doc.text(translate(lang,'footer'), 105, 295, { align: 'center' });
    }

    // Générer et envoyer seulement le rapport simplifié
    const pdfBuffer_simple = Buffer.from(doc.output('arraybuffer'));
    const suffix_simple = selectedMonth ? selectedMonth : new Date().toISOString().split('T')[0];
    const baseName = (userName || (lang === 'ar' ? 'مستخدم' : 'utilisateur')).replace(/\s+/g, '_');
    const fileName_simple = `rapport_financier_${baseName}_${suffix_simple}_${lang}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName_simple}"`);
    res.setHeader('Content-Length', pdfBuffer_simple.length);
    res.send(pdfBuffer_simple);
    console.log('✅ Rapport financier (simplifié) généré et envoyé avec succès');
    return;

    // Détails du mois sélectionné (valeurs exactes depuis transactions filtrées)
    if (selectedMonth) {
      const selectedRow = Array.isArray(monthlyData)
        ? monthlyData.find(m => m.month === selectedMonth)
        : null;
      if (selectedRow) {
        doc.setFontSize(14);
        doc.setTextColor(40, 40, 40);
        doc.setFont('helvetica', 'bold');
        doc.text('Détails du mois sélectionné', pageWidth / 2, yPosition, { align: 'center' });
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.5);
        doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
        yPosition += 14;

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(70, 70, 70);
        const labelX = marginLeft;
        const valueX = pageWidth - marginRight;
        const exactExpenses = Number(overview.total_expenses) || 0;
        // Helpers
        const isSalaryCat = (c) => {
          const s = String(c || '').toLowerCase();
          return ['salary', 'salaire', 'base_salary', 'revenu_fixe'].includes(s);
        };
        // Salaire mensuel (questionnaire prioritaire, sinon transactions)
        const salaryFromQuestionnaire = questionnaire ? Number(questionnaire.revenus_mensuels || 0) : 0;
        const salaryFromTx = (transactions || [])
          .filter(t => t.type === 'income' && isSalaryCat(t.category))
          .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
        const salaryMonthly = salaryFromQuestionnaire > 0 ? salaryFromQuestionnaire : salaryFromTx;
        // Budgets supplémentaires (questionnaire prioritaire, sinon transactions hors salaire)
        const extraFromQuestionnaire = questionnaire ? Number(questionnaire.revenu_supplementaire || 0) : 0;
        const extraFromTx = (transactions || [])
          .filter(t => t.type === 'income' && !isSalaryCat(t.category))
          .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
        const extraIncomeMonthly = extraFromQuestionnaire > 0 ? extraFromQuestionnaire : extraFromTx;
        const totalIncomeDisplayed = salaryMonthly + extraIncomeMonthly;

        // Affichage des lignes demandées
        doc.text('Salaire mensuel', labelX, yPosition);
        doc.text(formatExactMAD(salaryMonthly), valueX, yPosition, { align: 'right' });
        yPosition += 8;
        doc.text('Budgets supplémentaires (mois)', labelX, yPosition);
        doc.text(formatExactMAD(extraIncomeMonthly), valueX, yPosition, { align: 'right' });
        yPosition += 8;
        doc.text('Revenus', labelX, yPosition);
        doc.text(formatExactMAD(totalIncomeDisplayed), valueX, yPosition, { align: 'right' });
        yPosition += 8;
        doc.text('Dépenses ce mois', labelX, yPosition);
        doc.text(formatExactMAD(exactExpenses), valueX, yPosition, { align: 'right' });
        yPosition += 8;
        // Solde réel après objectifs (basé sur le net du mois + solde d'ouverture si disponible)
        const monthNet = Number(overview.balance) || 0; // somme signée du mois
        const opening = Number(openingBalance || 0);
        const closing = opening + monthNet;
        doc.text('Solde réel après objectifs', labelX, yPosition);
        doc.text(formatExactMAD(closing), valueX, yPosition, { align: 'right' });
        yPosition += 8;
        // Validation: recompute from in-memory transactions and flag divergence
        const recomputed = (transactions || []).reduce((acc, t) => {
          if (t.type === 'income') acc.inc += Number(t.amount)||0; else acc.exp += Number(t.amount)||0; return acc;
        }, { inc:0, exp:0 });
        const diffInc = Math.abs(recomputed.inc - totalIncomeDisplayed);
        const diffExp = Math.abs(recomputed.exp - exactExpenses);
        const epsilon = 0.01;
        doc.setFontSize(8);
        doc.setTextColor(120);
        let note = "Source: calculé à partir des transactions du mois sélectionné.";
        if (diffInc > epsilon || diffExp > epsilon) {
          note += " ⚠️ Divergence détectée avec les widgets. Vérifiez les filtres/date.";
        }
        doc.text(note, labelX, yPosition + 6);
        yPosition += 14;
      }
    }
    // (Section 'Budget (questionnaire) vs Réel (transactions)' supprimée sur demande)

    // Résumé financier principal
    doc.setFontSize(18);
    doc.setTextColor(40, 40, 40);
    doc.text('Résumé Financier', pageWidth / 2, yPosition, { align: 'center' });
    // Divider
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.5);
    doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
    yPosition += 20;
    
    // Métriques principales
    const totalIncome = Number(overview.total_income) || 0;
    const totalExpenses = Number(overview.total_expenses) || 0;
    const balance = Number(overview.balance) || 0;
    const savingsRate = totalIncome > 0 ? ((totalIncome - totalExpenses) / totalIncome * 100) : 0;
    const expenseRatio = totalIncome > 0 ? (totalExpenses / totalIncome * 100) : 0;
    
    // Tableau des métriques (alignement gauche/droite)
    doc.setFontSize(12);
    const labelX = marginLeft;
    const valueX = pageWidth - marginRight;
    const rowGap = 10;
    doc.text('Total des revenus', labelX, yPosition);
    doc.text(formatCurrency(totalIncome), valueX, yPosition, { align: 'right' });
    yPosition += rowGap;
    doc.text('Total des dépenses', labelX, yPosition);
    doc.text(formatCurrency(totalExpenses), valueX, yPosition, { align: 'right' });
    yPosition += rowGap;
    doc.text('Solde net', labelX, yPosition);
    doc.text(formatCurrency(balance), valueX, yPosition, { align: 'right' });
    yPosition += rowGap;
    doc.text("Taux d'épargne", labelX, yPosition);
    doc.text(`${savingsRate.toFixed(1)}%`, valueX, yPosition, { align: 'right' });
    yPosition += rowGap;
    doc.text('Ratio des dépenses', labelX, yPosition);
    doc.text(`${expenseRatio.toFixed(1)}%`, valueX, yPosition, { align: 'right' });
    yPosition += rowGap;
    const txCount = (overview.income_count || 0) + (overview.expense_count || 0);
    if (txCount > 0) {
      doc.text(`Nombre de transactions: ${txCount}`, 20, yPosition);
      yPosition += 25;
    } else {
      yPosition += 10;
    }
    
    // Santé financière (afficher seulement si données disponibles)
    if (totalIncome > 0 || totalExpenses > 0) {
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('Santé Financière', pageWidth / 2, yPosition, { align: 'center' });
      doc.setDrawColor(220,220,220);
      doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
      yPosition += 16;

      let healthStatus = 'Excellente';
      let healthColor = [0, 150, 0];

      if (savingsRate < 10) {
        healthStatus = 'Attention requise';
        healthColor = [255, 165, 0];
      } else if (savingsRate < 20) {
        healthStatus = 'Bonne';
        healthColor = [0, 200, 0];
      }

      doc.setFontSize(12);
      doc.setTextColor(healthColor[0], healthColor[1], healthColor[2]);
      doc.text(`Statut: ${healthStatus}`, 20, yPosition);
      doc.setTextColor(0, 0, 0);
      yPosition += 15;

      if (savingsRate >= 20) {
        doc.text('Excellent taux d\'épargne.', 20, yPosition);
      } else if (savingsRate >= 10) {
        doc.text('Bon taux d\'épargne, amélioration possible.', 20, yPosition);
      } else {
        doc.text('Taux d\'épargne faible, révision nécessaire.', 20, yPosition);
      }
      yPosition += 25;
    }
    
    // Objectifs financiers
    if (goals && goals.length > 0) {
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('Objectifs Financiers', pageWidth / 2, yPosition, { align: 'center' });
      doc.setDrawColor(220,220,220);
      doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
      yPosition += 16;
      
      goals.slice(0, 8).forEach((goal, index) => {
        if (yPosition > 250) {
          doc.addPage();
          drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
          yPosition = 30;
        }
        
        doc.setFontSize(10);
        const progress = goal.current_amount ? (goal.current_amount / goal.amount * 100) : 0;
        doc.text(`${index + 1}. ${goal.name || 'Objectif'}`, 20, yPosition);
        doc.text(`Montant cible: ${formatCurrency(goal.amount || 0)}`, 120, yPosition);
        doc.text(`Progression: ${progress.toFixed(1)}%`, 180, yPosition);
        
        if (goal.target_date) {
          doc.text(`Date: ${new Date(goal.target_date).toLocaleDateString('fr-FR')}`, 20, yPosition + 10);
        }
        yPosition += 20;
      });
      yPosition += 10;
    }
    
    // Analyse des dépenses par catégorie
    
    // Analyse des revenus par catégorie (liste complète + comptage + %)
    const incomeByCategory = {};
    const incomeCountByCategory = {};
    monthTx.forEach(tr => {
      if (tr.type === 'income') {
        const category = tr.category || 'income';
        incomeByCategory[category] = (incomeByCategory[category] || 0) + Number(tr.amount);
        incomeCountByCategory[category] = (incomeCountByCategory[category] || 0) + 1;
      }
    });
    const totalIncomeForCats = Object.values(incomeByCategory).reduce((s, v) => s + (Number(v) || 0), 0);
    const sortedIncomeCats = Object.entries(incomeByCategory).sort(([,a],[,b])=>b-a);
    if (sortedIncomeCats.length > 0) {
      if (yPosition > 250) { doc.addPage(); drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` }); yPosition = 30; }
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('Revenus par Catégorie', pageWidth / 2, yPosition, { align: 'center' });
      doc.setDrawColor(220,220,220);
      doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
      yPosition += 16;
      // Header
      const headerHeight2 = 11;
      doc.setFillColor(70, 90, 120);
      doc.setTextColor(255,255,255);
      doc.setFontSize(9);
      const tableX2 = marginLeft;
      const tableW2 = contentWidth;
      doc.rect(tableX2, yPosition - 6, tableW2, headerHeight2, 'F');
      const colRankX2 = tableX2 + 2;
      const colCatX2 = tableX2 + 14;
      const colCountX2 = pageWidth - marginRight - 60;
      const colPctX2 = pageWidth - marginRight - 32;
      const colAmtX2 = pageWidth - marginRight - 2;
      doc.text('#', colRankX2, yPosition);
      doc.text('Catégorie', colCatX2, yPosition);
      doc.text('Tx', colCountX2, yPosition, { align: 'right' });
      doc.text('%', colPctX2, yPosition, { align: 'right' });
      doc.text('Montant', colAmtX2, yPosition, { align: 'right' });
      yPosition += 13;
      doc.setFontSize(9);
      sortedIncomeCats.forEach(([cat, amt], idx) => {
        if (yPosition > 270) {
          doc.addPage();
          drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
          // redraw header row
          doc.setFillColor(70, 90, 120);
          doc.setTextColor(255,255,255);
          doc.rect(tableX2, 24, tableW2, headerHeight2, 'F');
          doc.text('#', colRankX2, 30 - 6 + 6);
          doc.text('Catégorie', colCatX2, 30 - 6 + 6);
          doc.text('Tx', colCountX2, 30 - 6 + 6, { align: 'right' });
          doc.text('%', colPctX2, 30 - 6 + 6, { align: 'right' });
          doc.text('Montant', colAmtX2, 30 - 6 + 6, { align: 'right' });
          yPosition = 30 + 7;
        }
        const rowH2 = 10;
        doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
        doc.rect(tableX2, yPosition - 7, tableW2, rowH2, 'F');
        doc.setDrawColor(235,235,235);
        doc.rect(tableX2, yPosition - 7, tableW2, rowH2, 'S');
        doc.setTextColor(70,70,70);
        doc.text(String(idx + 1), colRankX2, yPosition);
        const lab = translateCategory(cat);
        const trunc = lab.length > 32 ? lab.slice(0,32) + '…' : lab;
        doc.text(trunc, colCatX2, yPosition);
        const count = incomeCountByCategory[cat] || 0;
        const pct = totalIncomeForCats > 0 ? (Number(amt) / totalIncomeForCats) * 100 : 0;
        doc.text(String(count), colCountX2, yPosition, { align: 'right' });
        doc.text(`${pct.toFixed(1)}%`, colPctX2, yPosition, { align: 'right' });
        doc.text(formatCurrency(amt), colAmtX2, yPosition, { align: 'right' });
        yPosition += 12;
      });
      yPosition += 8;
    }

    // Transactions récentes
    if (monthTx && monthTx.length > 0) {
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('Transactions Récentes', pageWidth / 2, yPosition, { align: 'center' });
      doc.setDrawColor(220,220,220);
      doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
      yPosition += 16;
      
      // En-têtes du tableau
      doc.setFontSize(9);
      doc.setTextColor(255, 255, 255);
      // En-tête avec fond
      const headY = yPosition - 4;
      doc.setFillColor(70, 90, 120);
      doc.rect(marginLeft, headY, contentWidth, 12, 'F');
      // Titres
      doc.text('Date', marginLeft + 2, yPosition);
      doc.text('Description', marginLeft + 32, yPosition);
      doc.text('Type', marginLeft + 102, yPosition);
      doc.text('Catégorie', marginLeft + 132, yPosition);
      doc.text('Montant', pageWidth - marginRight - 2, yPosition, { align: 'right' });
      yPosition += 15;
      
      // Ligne de séparation
      doc.setDrawColor(220, 220, 220);
      doc.setLineWidth(0.5);
      doc.line(marginLeft, yPosition - 5, pageWidth - marginRight, yPosition - 5);
      
      // Transactions: si un mois est sélectionné, inclure toutes les transactions du mois; sinon un échantillon
      const recentTransactions = selectedMonth ? (monthTx || []) : (transactions || []).slice(0, 50);
      recentTransactions.forEach((transaction, index) => {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 30;
        }
        
        const transactionDate = new Date(transaction.date || transaction.created_at || new Date()).toLocaleDateString('fr-FR');
        const description = transaction.description || 'Transaction';
        const type = transaction.type === 'income' ? 'Revenu' : 'Dépense';
        const category = translateCategory(transaction.category || 'other');
        const amount = Number(transaction.amount) || 0;
        const amountText = `${transaction.type === 'income' ? '+' : '-'}${formatCurrency(Math.abs(amount))}`;
        
        // Zebra striping background
        const rowHeight = 10;
        doc.setFillColor(index % 2 === 0 ? 248 : 255, index % 2 === 0 ? 250 : 255, index % 2 === 0 ? 252 : 255);
        doc.rect(marginLeft, yPosition - 6, contentWidth, rowHeight, 'F');
        doc.setDrawColor(235, 235, 235);
        doc.rect(marginLeft, yPosition - 6, contentWidth, rowHeight, 'S');

        doc.setFontSize(8);
        doc.setTextColor(70, 70, 70);
        doc.text(transactionDate, marginLeft + 2, yPosition);
        doc.text(description.length > 20 ? description.substring(0, 20) + '...' : description, marginLeft + 32, yPosition);
        doc.text(type, marginLeft + 102, yPosition);
        doc.text(category.length > 12 ? category.substring(0, 12) : category, marginLeft + 132, yPosition);
        
        // Couleur selon le type
        if (transaction.type === 'income') {
          doc.setTextColor(0, 150, 0);
        } else {
          doc.setTextColor(200, 0, 0);
        }
        doc.text(amountText, pageWidth - marginRight - 2, yPosition, { align: 'right' });
        doc.setTextColor(0, 0, 0); // Reset color
        
        yPosition += 12;
      });
    }
    
    // Évolution mensuelle (afficher uniquement les mois avec au moins une transaction)
    let nonEmptyMonthly = (monthlyData || []).filter(m => Number(m.tx_count) > 0);
    // Si un mois est sélectionné mais aucune donnée, renvoyer 404
    if (selectedMonth && (!nonEmptyMonthly || nonEmptyMonthly.length === 0)) {
      return res.status(404).json({
        message: `Aucune donnée disponible pour le mois ${selectedMonth}.`
      });
    }
    if (nonEmptyMonthly.length > 0) {
      doc.setFontSize(16);
      doc.setTextColor(40, 40, 40);
      doc.text('Évolution Mensuelle', pageWidth / 2, yPosition, { align: 'center' });
      doc.setDrawColor(220,220,220);
      doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
      yPosition += 12;

      if (selectedMonth) {
        // Diagramme à barres: dépenses par jour du mois sélectionné
        const tx = Array.isArray(transactions) ? transactions : [];
        const monthDate = new Date(selectedMonth + '-01');
        const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
        const daily = new Array(daysInMonth).fill(0);
        tx.forEach(tr => {
          if (tr.type !== 'income' && tr.date) {
            const dateStr = String(tr.date);
            const ym = dateStr.slice(0,7);
            if (ym === selectedMonth) {
              let dayNum = NaN;
              const m = dateStr.match(/\d{4}-\d{2}-(\d{2})/);
              if (m) dayNum = Number(m[1]);
              if (!Number.isFinite(dayNum)) {
                const d = new Date(tr.date);
                dayNum = d.getDate();
              }
              if (dayNum >= 1) daily[dayNum - 1] += Number(tr.amount) || 0;
            }
          }
        });
        // S'assurer qu'il y a suffisamment d'espace pour le diagramme; sinon, nouvelle page
        const requiredHeightDaily = 8 + 80 + 20; // marge haut + hauteur chart + marge bas
        if (yPosition + requiredHeightDaily > pageHeight - 30) {
          doc.addPage();
          drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
          yPosition = 30;
        }
        const chartX = marginLeft;
        const chartY = yPosition + 8;
        const chartW = contentWidth;
        const chartH = 80;
        const maxVal = Math.max(1, ...daily);
        const scaleY = chartH / maxVal;
        const gap = 2;
        const barW = Math.max(1, Math.floor((chartW - gap * (daysInMonth + 1)) / daysInMonth));
        // Axes + grille
        doc.setDrawColor(180,180,180);
        // Axe Y
        doc.line(chartX, chartY, chartX, chartY + chartH);
        // Axe X
        doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);
        // Ticks et labels Y (0%,25%,50%,75%,100%)
        doc.setFontSize(7);
        doc.setTextColor(120);
        for (let p of [0, 0.25, 0.5, 0.75, 1]) {
          const yTick = chartY + chartH - Math.round(chartH * p);
          doc.setDrawColor(230,230,230);
          doc.line(chartX, yTick, chartX + chartW, yTick); // ligne horizontale
          const val = Math.round(maxVal * p);
          const label = formatCurrency(val);
          doc.text(label, chartX - 2, yTick - 1, { align: 'right' });
        }
        for (let i = 0; i < daysInMonth; i++) {
          const val = daily[i];
          const h = Math.round(val * scaleY);
          const x = chartX + gap + i * (barW + gap);
          const y = chartY + chartH - h;
          doc.setFillColor(245, 158, 11);
          doc.rect(x, y, barW, h, 'F');
          // Label de jour toutes les 5 positions
          if ((i + 1) % 5 === 0 || i === 0 || i === daysInMonth - 1) {
            doc.setFontSize(7);
            doc.setTextColor(100);
            doc.text(String(i + 1), x + barW / 2, chartY + chartH + 8, { align: 'center' });
          }
        }
        yPosition = chartY + chartH + 16;
      } else {
        // Bar chart (dépenses par mois)
        const months = nonEmptyMonthly.slice(0, 8).reverse(); // montrer anciens -> récents
        // S'assurer qu'il y a suffisamment d'espace pour le diagramme; sinon, nouvelle page
        const requiredHeightMonthly = 8 + 70 + 20; // marge haut + hauteur chart + marge bas
        if (yPosition + requiredHeightMonthly > pageHeight - 30) {
          doc.addPage();
          drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
          yPosition = 30;
        }
        const chartX = marginLeft;
        const chartY = yPosition + 8;
        const chartW = contentWidth;
        const chartH = 70;
        const maxVal = Math.max(1, ...months.map(m => Number(m.monthly_expenses) || 0));
        const scaleY = chartH / maxVal;
        const gap = 10;
        const barW = Math.max(10, Math.floor((chartW - gap * (months.length + 1)) / months.length));
        // Axes + grille
        doc.setDrawColor(180,180,180);
        // Axe Y
        doc.line(chartX, chartY, chartX, chartY + chartH);
        // Axe X
        doc.line(chartX, chartY + chartH, chartX + chartW, chartY + chartH);
        // Ticks et labels Y
        doc.setFontSize(7);
        doc.setTextColor(120);
        for (let p of [0, 0.25, 0.5, 0.75, 1]) {
          const yTick = chartY + chartH - Math.round(chartH * p);
          doc.setDrawColor(230,230,230);
          doc.line(chartX, yTick, chartX + chartW, yTick);
          const val = Math.round(maxVal * p);
          const label = formatCurrency(val);
          doc.text(label, chartX - 2, yTick - 1, { align: 'right' });
        }
        // Bars
        months.forEach((m, i) => {
          const exp = Number(m.monthly_expenses) || 0;
          const h = Math.round(exp * scaleY);
          const x = chartX + gap + i * (barW + gap);
          const y = chartY + chartH - h;
          doc.setFillColor(245, 158, 11); // orange
          doc.rect(x, y, barW, h, 'F');
          // label mois
          const mName = new Date(m.month + '-01').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
          doc.setFontSize(8);
          doc.setTextColor(100);
          doc.text(mName, x + barW / 2, chartY + chartH + 10, { align: 'center' });
        });
        yPosition = chartY + chartH + 18;

        // Monthly summary table (Mois | Revenus | Dépenses) — montants exacts
        doc.setFontSize(10);
        doc.setTextColor(255,255,255);
        const mHeadY = yPosition - 6;
        doc.setFillColor(70, 90, 120);
        doc.rect(marginLeft, mHeadY, contentWidth, 11, 'F');
        doc.text('Mois', marginLeft + 2, yPosition);
        doc.text('Revenus', marginLeft + 90, yPosition);
        doc.text('Dépenses', pageWidth - marginRight - 2, yPosition, { align: 'right' });
        yPosition += 13;
        months.slice().reverse().forEach((m, idx) => {
          if (yPosition > 270) {
            doc.addPage();
            drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
            yPosition = 30;
          }
          const rowH = 10;
          doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
          doc.rect(marginLeft, yPosition - 7, contentWidth, rowH, 'F');
          doc.setDrawColor(235,235,235);
          doc.rect(marginLeft, yPosition - 7, contentWidth, rowH, 'S');

          const mLabel = new Date(m.month + '-01').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
          doc.setFontSize(9);
          doc.setTextColor(70,70,70);
          doc.text(mLabel, marginLeft + 2, yPosition);
          doc.text(formatExactMAD(m.monthly_income), marginLeft + 90, yPosition);
          doc.text(formatExactMAD(m.monthly_expenses), pageWidth - marginRight - 2, yPosition, { align: 'right' });
          yPosition += 12;
        });
      }
    }
    
    // Page de résumé visuel (si un mois est sélectionné et qu'il y a des données)
    if (selectedMonth) {
      const selectedRow = Array.isArray(monthlyData)
        ? monthlyData.find(m => m.month === selectedMonth)
        : null;
      if (selectedRow) {
        doc.addPage();
        drawHeader(doc, { title: 'Rapport Financier Complet', period: `Période: ${periodText}` });
        yPosition = 30;

        // Titre
        doc.setFontSize(16);
        doc.setTextColor(40, 40, 40);
        doc.setFont('helvetica', 'bold');
        doc.text('Résumé visuel', pageWidth / 2, yPosition, { align: 'center' });
        doc.setDrawColor(220,220,220);
        doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
        yPosition += 16;

        // Cartes récapitulatives (Revenus / Dépenses / Solde) — exact
        const cardW = (contentWidth - 20) / 3; // 2*10px gaps
        const cardH = 26;
        const cardY = yPosition;
        const cards = [
          { label: 'Revenus (exact)', value: formatExactMAD(selectedRow.monthly_income), color: [34,197,94] },
          { label: 'Dépenses (exact)', value: formatExactMAD(selectedRow.monthly_expenses), color: [239,68,68] },
          { label: 'Solde (exact)', value: formatExactMAD((Number(selectedRow.monthly_income)||0) - (Number(selectedRow.monthly_expenses)||0)), color: [59,130,246] }
        ];
        cards.forEach((c, i) => {
          const x = marginLeft + i * (cardW + 10);
          doc.setFillColor(248,250,252);
          doc.rect(x, cardY, cardW, cardH, 'F');
          doc.setDrawColor(226,232,240);
          doc.rect(x, cardY, cardW, cardH, 'S');
          // Accent bar
          doc.setFillColor(c.color[0], c.color[1], c.color[2]);
          doc.rect(x, cardY, 4, cardH, 'F');
          // Text
          doc.setFontSize(9);
          doc.setTextColor(100,100,100);
          doc.setFont('helvetica', 'normal');
          doc.text(c.label, x + 8, cardY + 9);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(40,40,40);
          doc.setFontSize(11);
          doc.text(c.value, x + 8, cardY + 19);
        });
        yPosition = cardY + cardH + 18;

        // Mini bar chart: Revenus vs Dépenses (exact)
        const chartX = marginLeft;
        const chartY = yPosition;
        const chartW = contentWidth * 0.5 - 8;
        const chartH = 60;
        const rev = Number(selectedRow.monthly_income) || 0;
        const exp = Number(selectedRow.monthly_expenses) || 0;
        const maxVE = Math.max(1, rev, exp);
        const scaleY = chartH / maxVE;
        // Frame
        doc.setDrawColor(230,230,230);
        doc.rect(chartX, chartY, chartW, chartH, 'S');
        // Bars
        const barW = 24;
        const gap = 18;
        const bx1 = chartX + (chartW - (barW*2 + gap)) / 2;
        const bh1 = Math.round(rev * scaleY);
        const by1 = chartY + chartH - bh1;
        doc.setFillColor(34,197,94);
        doc.rect(bx1, by1, barW, bh1, 'F');
        const bx2 = bx1 + barW + gap;
        const bh2 = Math.round(exp * scaleY);
        const by2 = chartY + chartH - bh2;
        doc.setFillColor(239,68,68);
        doc.rect(bx2, by2, barW, bh2, 'F');
        // Labels
        doc.setFontSize(9);
        doc.setTextColor(70,70,70);
        doc.text('Revenus', bx1 + barW/2, chartY + chartH + 6, { align: 'center' });
        doc.text('Dépenses', bx2 + barW/2, chartY + chartH + 6, { align: 'center' });
        doc.setFont('helvetica','bold');
        doc.text(formatExactMAD(rev), bx1 + barW/2, by1 - 3, { align: 'center' });
        doc.text(formatExactMAD(exp), bx2 + barW/2, by2 - 3, { align: 'center' });

        // Top catégories côté droit (compact)
        const rightX = marginLeft + contentWidth * 0.5 + 8;
        const rightY = chartY;
        doc.setFont('helvetica','bold');
        doc.setFontSize(12);
        doc.setTextColor(40,40,40);
        doc.text('Top catégories', rightX, rightY);
        const catY0 = rightY + 10;
        const cats = (() => {
          const acc = {};
          (transactions || []).forEach(tr => {
            if (tr.type !== 'income') {
              const ym = tr.date ? `${new Date(tr.date).getFullYear()}-${String(new Date(tr.date).getMonth()+1).padStart(2,'0')}` : null;
              if (!selectedMonth || ym === selectedMonth) {
                const key = tr.category || 'other';
                acc[key] = (acc[key] || 0) + Number(tr.amount || 0);
              }
            }
          });
          return Object.entries(acc).sort((a,b)=>b[1]-a[1]).slice(0,5);
        })();
        let yy = catY0;
        cats.forEach(([k,v], idx) => {
          // Row background
          doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
          doc.rect(rightX - 2, yy - 6, contentWidth * 0.5 - 6, 10, 'F');
          doc.setDrawColor(235,235,235);
          doc.rect(rightX - 2, yy - 6, contentWidth * 0.5 - 6, 10, 'S');
          // Texts
          doc.setFont('helvetica','normal');
          doc.setFontSize(9);
          doc.setTextColor(70,70,70);
          const label = translateCategory(k);
          doc.text(label.length > 20 ? label.slice(0,20)+'…' : label, rightX, yy);
          doc.setFont('helvetica','bold');
          doc.setTextColor(15,23,42);
          doc.text(formatExactMAD(v), rightX + contentWidth*0.5 - 16, yy, { align: 'right' });
          yy += 12;
        });

        yPosition = chartY + chartH + 24;
      }
    }
    
    // Recommandations
    doc.setFontSize(16);
    doc.setTextColor(40, 40, 40);
    doc.text('Recommandations', pageWidth / 2, yPosition, { align: 'center' });
    doc.setDrawColor(220,220,220);
    doc.line(marginLeft, yPosition + 4, pageWidth - marginRight, yPosition + 4);
    yPosition += 20;
    
    doc.setFontSize(10);
    if (savingsRate < 10) {
      doc.text('- Augmentez votre taux d\'épargne en réduisant les dépenses non essentielles', 20, yPosition);
      yPosition += 12;
    }
    if (expenseRatio > 80) {
      doc.text('- Votre ratio de dépenses est élevé, envisagez d\'augmenter vos revenus', 20, yPosition);
      yPosition += 12;
    }
    if (goals.length === 0) {
      doc.text('- Définissez des objectifs financiers pour mieux planifier votre avenir', 20, yPosition);
      yPosition += 12;
    }
    if (balance < 0) {
      doc.text('- Votre solde est négatif, réévaluez votre budget mensuel', 20, yPosition);
      yPosition += 12;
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
    
    // Générer le PDF en buffer
    const pdfBuffer = Buffer.from(doc.output('arraybuffer'));
    
    // Définir les en-têtes de réponse
    const suffix = selectedMonth ? selectedMonth : new Date().toISOString().split('T')[0];
    const fileName = `rapport_financier_complet_${userName.replace(/\s+/g, '_')}_${suffix}.pdf`;
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    
    // Envoyer le PDF
    res.send(pdfBuffer);
    
    console.log('✅ Rapport financier complet généré et envoyé avec succès');
    
  } catch (error) {
    console.error('❌ Erreur lors de la génération du rapport financier complet:', error);
    res.status(500).json({ 
      error: 'Erreur lors de la génération du rapport',
      message: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

// HTML preview endpoint: minimalist professional layout with print CSS and smooth line chart
router.get('/financial/html', async (req, res) => {
  const utilisateur_id = req.user.id;
  const selectedMonth = (req.query.month || '').toString().slice(0,7); // YYYY-MM
  const lang = ((req.query.lang || req.headers['x-lang'] || 'fr') + '').toLowerCase() === 'ar' ? 'ar' : 'fr';
  const locale = lang === 'ar' ? 'ar-MA' : 'fr-FR';

  try {
    // Prepare month bounds
    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const monthStartStr = selectedMonth ? `${selectedMonth}-01` : null;
    const nextMonthStr = selectedMonth ? (() => { const d = new Date(`${selectedMonth}-01T00:00:00`); d.setMonth(d.getMonth()+1); return toIso(d); })() : null;

    // Fetch data in parallel (same sources as PDF)
    const [transactions, userInfo, goals, overview, monthlyData, questionnaire] = await Promise.all([
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `SELECT id, description, amount, type, category, date, created_at FROM transactions WHERE utilisateur_id = ?`;
        if (selectedMonth) { sql += ` AND date >= ? AND date < ?`; params.push(monthStartStr, nextMonthStr); }
        sql += ` ORDER BY date ASC, created_at ASC`;
        db.query(sql, params, (err, results) => err ? reject(err) : resolve(results || []));
      }),
      new Promise((resolve, reject) => {
        db.query('SELECT prenom, nom, email FROM utilisateurs WHERE id = ?', [utilisateur_id], (err, rows) => err ? reject(err) : resolve(rows?.[0] || {}));
      }),
      new Promise((resolve) => {
        const sql = `SELECT id, title, target_amount, current_amount, due_date, status FROM financial_goals WHERE utilisateur_id = ? AND status = 'active' ORDER BY COALESCE(updated_at, created_at) DESC`;
        db.query(sql, [utilisateur_id], (err, rows) => resolve(rows || []));
      }),
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `SELECT 
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expenses,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0) as balance
          FROM transactions WHERE utilisateur_id = ?`;
        if (selectedMonth) { sql += ` AND date >= ? AND date < ?`; params.push(monthStartStr, nextMonthStr); }
        db.query(sql, params, (err, rows) => err ? reject(err) : resolve(rows?.[0] || {}));
      }),
      new Promise((resolve, reject) => {
        const params = [utilisateur_id];
        let sql = `SELECT DATE_FORMAT(date, '%Y-%m') as month,
            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as monthly_income,
            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as monthly_expenses,
            COUNT(*) as tx_count
          FROM transactions WHERE utilisateur_id = ?`;
        if (selectedMonth) { sql += ` AND date >= ? AND date < ?`; params.push(monthStartStr, nextMonthStr); }
        sql += ` GROUP BY DATE_FORMAT(date, '%Y-%m') ORDER BY month DESC`;
        db.query(sql, params, (err, rows) => err ? reject(err) : resolve(rows || []));
      }),
      new Promise((resolve) => {
        db.query('SELECT * FROM questionnaire WHERE utilisateur_id = ? ORDER BY id DESC LIMIT 1', [utilisateur_id], (err, rows) => {
          if (err || !rows || rows.length === 0) return resolve(null);
          const r = rows[0];
          resolve({ revenus_mensuels: Number(r.revenus_mensuels)||0, revenu_supplementaire: Number(r.revenu_supplementaire)||0 });
        });
      })
    ]);

    // Guard: if month selected but no data
    if (selectedMonth) {
      const hasRow = Array.isArray(monthlyData) && monthlyData.some(m => m.month === selectedMonth);
      const hasTx = Array.isArray(transactions) && transactions.length > 0;
      if (!hasRow && !hasTx) {
        return res.status(404).json({ message: `Aucune donnée disponible pour le mois ${selectedMonth}.` });
      }
    }

    // Compute summary numbers synced with PDF logic
    const isSalaryCat = (c) => ['salary','salaire','base_salary','revenu_fixe'].includes(String(c||'').toLowerCase());
    const salaryFromQuestionnaire = questionnaire ? Number(questionnaire.revenus_mensuels||0) : 0;
    const salaryFromTx = (transactions||[]).filter(t => t.type==='income' && isSalaryCat(t.category)).reduce((s,t)=>s+(Number(t.amount)||0),0);
    const salaryMonthly = salaryFromQuestionnaire > 0 ? salaryFromQuestionnaire : salaryFromTx;
    const extraFromQuestionnaire = questionnaire ? Number(questionnaire.revenu_supplementaire||0) : 0;
    const extraFromTx = (transactions||[]).filter(t=>t.type==='income' && !isSalaryCat(t.category)).reduce((s,t)=>s+(Number(t.amount)||0),0);
    const extraIncomeMonthly = extraFromQuestionnaire > 0 ? extraFromQuestionnaire : extraFromTx;
    const revenus = salaryMonthly + extraIncomeMonthly;
    const selectedRowForMonth = selectedMonth && Array.isArray(monthlyData) ? monthlyData.find(m => m.month === selectedMonth) : null;
    const depenses = selectedRowForMonth ? Number(selectedRowForMonth.monthly_expenses)||0 : (Number(overview.total_expenses)||0);
    const budgetRestant = revenus - depenses;
    const periodText = (selectedMonth ? new Date(selectedMonth + '-01') : new Date()).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
    const userName = `${userInfo.prenom || ''} ${userInfo.nom || ''}`.trim() || (lang==='ar'?'مستخدم':'Utilisateur');

    // Daily data for selected month (line chart)
    let days = 30; let daily = [];
    if (selectedMonth) {
      const mDate = new Date(`${selectedMonth}-01T00:00:00`);
      days = new Date(mDate.getFullYear(), mDate.getMonth()+1, 0).getDate();
      daily = new Array(days).fill(0);
      (transactions||[]).forEach(tr => {
        if (tr.type !== 'income' && tr.date) {
          const d = new Date(tr.date);
          const ym = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
          if (ym === selectedMonth) daily[d.getDate()-1] += Number(tr.amount)||0;
        }
      });
    }

    // Build smooth path for line chart (simple quadratic smoothing)
    const svgW = 800, svgH = 240, pad = 32;
    const plotW = svgW - pad*2, plotH = svgH - pad*2;
    const maxVal = Math.max(1, ...(daily.length?daily:[0]));
    const scaleX = (i) => pad + (daily.length<=1 ? 0 : (i/(daily.length-1))*plotW);
    const scaleY = (v) => pad + plotH - (v/maxVal)*plotH;
    const points = daily.map((v,i)=>({x:scaleX(i), y:scaleY(v)}));
    let path = '';
    if (points.length) {
      path += `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      for (let i=1; i<points.length; i++) {
        const p0 = points[i-1];
        const p1 = points[i];
        const cx = (p0.x + p1.x)/2;
        const cy = (p0.y + p1.y)/2;
        path += ` Q ${p0.x.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${cy.toFixed(1)}`;
      }
      const last = points[points.length-1];
      path += ` T ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    }

    // Helpers
    const fmtMAD = (n) => new Intl.NumberFormat(locale === 'ar-MA' ? 'ar-MA' : 'fr-MA', { style:'currency', currency:'MAD' }).format(Number(n)||0);
    // Build inline @font-face for Arabic using local font files if available
    let fontFaceCss = '';
    if (lang === 'ar') {
      const fontsDir = path.join(__dirname, '..', 'utils', 'fonts');
      const tryFont = (filename, family, weight = 'normal', style = 'normal') => {
        try {
          const p = path.join(fontsDir, filename);
          if (fs.existsSync(p)) {
            const b64 = fs.readFileSync(p).toString('base64');
            fontFaceCss += `@font-face{font-family:'${family}';src:url(data:font/ttf;base64,${b64}) format('truetype');font-weight:${weight};font-style:${style};font-display:swap;}`;
            return true;
          }
        } catch {}
        return false;
      };
      const hasAmiriReg = tryFont('Amiri-Regular.ttf','Amiri','400','normal') || tryFont('Amiri-Italic.ttf','Amiri','400','normal');
      const hasCairoReg = tryFont('Cairo-Regular.ttf','Cairo','400','normal') || tryFont('Cairo-VariableFont_slnt,wght.ttf','Cairo','100 900','normal');
      if (!hasCairoReg) { tryFont('NotoSansArabic-Regular.ttf','Cairo','400','normal'); }
      if (!hasAmiriReg && !hasCairoReg) { tryFont('NotoSansArabic-Regular.ttf','Amiri','400','normal'); }
    }
    const style = `
      <style>
        :root { color-scheme: light dark; }
        ${lang==='ar' ? fontFaceCss : ''}
        html { font-family: ${lang==='ar' ? `'Cairo', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif` : `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, 'Noto Sans', 'Apple Color Emoji', 'Segoe UI Emoji'`}; }
        body { margin: 24px; color: #0f172a; ${lang==='ar' ? 'direction: rtl; text-align: right;' : ''} }
        .container { max-width: 940px; margin: 0 auto; }
        header { border-bottom: 1px solid #cbd5e1; padding-bottom: 8px; margin-bottom: 16px; }
        h1 { font-size: 20px; margin: 0; color: #1e293b; ${lang==='ar' ? `font-family: 'Amiri', Georgia, 'Times New Roman', serif;` : ''} }
        h2, h3 { ${lang==='ar' ? `font-family: 'Amiri', Georgia, 'Times New Roman', serif;` : ''} }
        .muted { color: #64748b; font-size: 13px; }
        .grid { display: grid; grid-template-columns: repeat(3, minmax(0,1fr)); gap: 10px; margin-top: 12px; }
        .card { background: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #475569; padding: 10px 10px; border-radius: 6px; ${lang==='ar' ? 'text-align: right;' : ''} }
        .card h3 { margin: 0 0 6px; font-size: 12px; color: #64748b; font-weight: 600; ${lang==='ar' ? `font-family: 'Amiri', Georgia, 'Times New Roman', serif;` : ''} }
        .card .value { margin: 0; font-size: 15px; color: #1e293b; font-weight: 700; ${lang==='ar' ? 'text-align: right;' : ''} }
        .section-title { font-size: 14px; font-weight: 700; color: #1e293b; margin: 18px 0 8px; ${lang==='ar' ? `font-family: 'Amiri', Georgia, 'Times New Roman', serif;` : ''} }
        .hr { border-bottom: 1px solid #e5e7eb; margin: 8px 0 12px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border-bottom: 1px solid #e5e7eb; padding: 8px 6px; font-size: 13px; text-align: ${lang==='ar'?'right':'left'}; }
        th { color: #64748b; font-weight: 600; }
        /* Keep numbers LTR inside RTL context for readability */
        [dir="rtl"] .value, [dir="rtl"] td, [dir="rtl"] .muted { unicode-bidi: plaintext; }
        .ltr { direction: ltr; unicode-bidi: plaintext; display: inline-block; }
        .footer { text-align: center; color: #94a3b8; font-size: 12px; margin-top: 18px; }
        svg { width: 100%; height: auto; }
        @media print {
          body { margin: 12mm; }
          .no-print { display: none; }
          header { border: 0; }
          a { color: inherit; text-decoration: none; }
        }
      </style>`;

    const html = `<!doctype html>
<html lang="${lang}" dir="${lang==='ar'?'rtl':'ltr'}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${translate(lang,'reportTitle')} • ${periodText}</title>
  ${lang==='ar' ? `<link href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">` : ''}
  ${style}
</head>
<body>
  <div class="container">
    <header>
      <h1>${translate(lang,'reportTitle')}</h1>
      <div class="muted">${translate(lang,'period')}: ${lang==='ar' ? `<span class="ltr">${periodText}</span>` : periodText}</div>
      <div class="muted">${translate(lang,'user')}: ${userName}${userInfo.email ? ` • ${translate(lang,'email')}: ${lang==='ar' ? `<span class="ltr">${userInfo.email}</span>` : userInfo.email}` : ''}</div>
      <div class="muted">${translate(lang,'generatedAt')}: ${lang==='ar' ? `<span class="ltr">${new Date().toLocaleDateString(locale)}</span>` : new Date().toLocaleDateString(locale)}</div>
    </header>

    <div class="grid">
      <div class="card"><h3>${translate(lang,'incomeThisMonth')}</h3><p class="value"><span class="ltr">${fmtMAD(revenus)}</span></p></div>
      <div class="card"><h3>${translate(lang,'expensesThisMonth')}</h3><p class="value"><span class="ltr">${fmtMAD(depenses)}</span></p></div>
      <div class="card"><h3>${translate(lang,'remainingBudget')}</h3><p class="value"><span class="ltr">${fmtMAD(budgetRestant)}</span></p></div>
    </div>

    ${selectedMonth ? `
    <div class="section-title">${translate(lang,'dailyExpensesTitle')}</div>
    <div class="hr"></div>
    <svg viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="chart">
      <defs>
        <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#94a3b8" stop-opacity="0.35"/>
          <stop offset="100%" stop-color="#94a3b8" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <rect x="${pad}" y="${pad}" width="${plotW}" height="${plotH}" fill="url(#g1)" stroke="#cbd5e1" stroke-width="1" />
      <path d="${path}" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" />
    </svg>
    ` : ''}

    <div class="section-title">${translate(lang,'goalsTitle')}</div>
    <div class="hr"></div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>${lang==='ar'?'الهدف':'Objectif'}</th>
          <th>${lang==='ar'?'المبلغ المستهدف':'Montant cible'}</th>
          <th>${lang==='ar'?'التقدم':'Progression'}</th>
          <th>${lang==='ar'?'الأجل':'Échéance'}</th>
        </tr>
      </thead>
      <tbody>
        ${Array.isArray(goals) && goals.length ? goals.slice(0,8).map((g,i)=>{
          const progress = (Number(g.current_amount)||0) && (Number(g.target_amount)||0) ? ((Number(g.current_amount)/Number(g.target_amount))*100) : 0;
          const due = g.due_date ? new Date(g.due_date).toLocaleDateString(locale) : '';
          return `<tr>
            <td>${i+1}</td>
            <td>${(g.title||'')}</td>
            <td><span class="ltr">${fmtMAD(g.target_amount)}</span></td>
            <td><span class="ltr">${progress.toFixed(1)}%</span></td>
            <td>${due}</td>
          </tr>`;
        }).join('') : `<tr><td colspan="5" class="muted">${lang==='ar'?'لا توجد أهداف محددة.':'Aucun objectif défini.'}</td></tr>`}
      </tbody>
    </table>

    <div class="footer">${translate(lang,'footer')}</div>
  </div>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (error) {
    console.error('❌ Erreur génération HTML:', error);
    res.status(500).json({ error: 'Erreur génération HTML', message: error.message });
  }
});

module.exports = router;
 
// Endpoint pour lister les mois disponibles (derniers 12 mois) avec au moins une transaction
router.get('/months', (req, res) => {
  const utilisateur_id = req.user.id;
  db.query(
    `SELECT DATE_FORMAT(date, '%Y-%m') as month,
            COUNT(*) as tx_count
     FROM transactions
     WHERE utilisateur_id = ?
     GROUP BY DATE_FORMAT(date, '%Y-%m')
     HAVING tx_count > 0
     ORDER BY month DESC`,
    [utilisateur_id],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      const months = (rows || []).map(r => r.month);
      res.json({ months });
    }
  );
});
