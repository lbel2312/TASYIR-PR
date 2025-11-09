import React, { useState, useRef, useEffect } from 'react';
import { useI18n } from '../i18n';

const Chatbot = ({ isOpen, onClose }) => {
  const { t, lang } = useI18n();
  const [messages, setMessages] = useState([]);
  // Petit cache en mémoire pour réduire les appels
  const cacheRef = useRef({ overview: null, goals: null, ts: 0 });
  // État de conversation: en attente d'un pourcentage d'épargne
  const [awaitingSavingsPercent, setAwaitingSavingsPercent] = useState(false);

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

  async function getMonthlyBreakdown() {
    try {
      const token = localStorage.getItem('token');
      if (!token) return [];
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      const res = await fetch('http://localhost:5000/api/transactions/by-category?period=month', { headers });
      if (!res.ok) return [];
      const json = await res.json();
      const arr = Array.isArray(json) ? json : (json?.data || json?.categories || json?.items || []);
      return arr.map(r => ({
        category: String(r.category || r.name || ''),
        total_expenses: Number(r.total_expenses ?? r.value ?? r.total ?? r.montant ?? r.amount ?? 0)
      })).filter(x => x.total_expenses > 0);
    } catch { return []; }
  }
      
      return { name, email, photo_profil };
    } catch (error) {
      console.error('Erreur lors de la récupération des informations utilisateur:', error);
      return { name: '', email: '', photo_profil: null };
    }
  };

  // ---------- IA locale légère: classification & réponse chiffrée ----------
  // Normalisation simple: minuscules, suppression des accents
  const norm = (s = '') => {
    try {
      return s
        .toString()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');
    } catch {
      return (s || '').toString().toLowerCase();
    }
  };

  // Petites conversations: bonjour/salut/merci/au revoir/aide
  function smallTalkResponse(text) {
    const n = norm(text);
    const isFr = lang !== 'ar';

    const isHello = /(\bbonjour\b|\bsalut\b|\bbonsoir\b|\bhello\b|\bhi\b)/.test(n) || /\bمرحبا\b|السلام علي|اهلا|صباح الخير|مساء الخير/.test(text);
    if (isHello) {
      const name = getUserInfo().name || (lang === 'ar' ? 'صديقي' : 'cher utilisateur');
      return lang === 'ar'
        ? `مرحباً ${name}! كيف يمكنني مساعدتك اليوم؟`
        : `Bonjour ${name} ! Comment puis-je vous aider aujourd'hui ?`;
    }

    const isThanks = /(\bmerci\b|\bmerci beaucoup\b|\bthanks\b|\bthank you\b)/.test(n) || /شكرا|شكراً|متشكر/.test(text);
    if (isThanks) {
      return lang === 'ar'
        ? 'على الرحب والسعة! هل تحتاج مساعدة إضافية؟ 😊'
        : 'Avec plaisir ! Besoin d’autre chose ? 😊';
    }

    const isBye = /(\bau revoir\b|\ba plus\b|\bbye\b|\bciao\b)/.test(n) || /مع السلامة|الى اللقاء/.test(text);
    if (isBye) {
      return lang === 'ar' ? 'إلى اللقاء! 🌟' : 'À bientôt ! 🌟';
    }

    // Ne pas intercepter les questions d'épargne contenant un % ou mots-clés épargne
    const hasSavingsSignal = /%/.test(text) || /(epargne|epargner|economiser)/.test(n) || /(ادخار|توفير)/.test(text);
    const isHelp = ((/(\baide\b|\bhelp\b|\bcomment\b faire|\bcomment\b)/.test(n) || /مساعدة|كيف/.test(text)) && !hasSavingsSignal);
    if (isHelp) {
      return lang === 'ar'
        ? 'أستطيع مساعدتك في: الميزانية، التوفير، الأهداف، المصاريف، التقارير. ماذا تريد أن تستكشف؟'
        : "Je peux aider sur: budget, épargne, objectifs, dépenses, rapports. Que souhaitez-vous explorer ?";
    }

    return null;
  }

  // Construit un plan d'épargne personnalisé en fonction d'un pourcentage
  async function computeSavingsPlan(pct) {
    const { overview, goals } = await getUserDataIfNeeded();
    let revenus = 0, depenses = 0, reserve = 0; let actifs = 0;
    if (overview) {
      // CORRECTION: Utiliser la même logique que le Dashboard pour calculer les revenus
      const baseIncome = Number(overview.revenus_mensuels || 0);
      const supplementaryIncome = Number(overview.revenu_supplementaire || 0);
      const revenusCalculated = baseIncome + supplementaryIncome;
      revenus = revenusCalculated > 0 ? revenusCalculated : Number(overview.total_revenus || overview.total_income || overview.revenus || 0);
      // IMPORTANT: utiliser les dépenses RÉELLES du mois courant, comme le Dashboard
      depenses = await getMonthlyRealExpenses();
      reserve = Number(overview.reserve || 0);
    }
    if (Array.isArray(goals)) {
      actifs = goals.filter(g => (g.status || 'active') === 'active').length;
    }

    const cibleMensuelle = revenus * (pct / 100);
    const soldeReel = revenus - depenses;
    const budgetRestant = soldeReel + reserve;

    // Heuristique: loisirs ≈ 15% des dépenses si breakdown indisponible
    const loisirsEstime = depenses * 0.15;
    const reductionLoisirs = Math.min(loisirsEstime * 0.25, cibleMensuelle * 0.5);
    const resteAAtteindre = Math.max(0, cibleMensuelle - reductionLoisirs);
    const parObjectif = actifs > 0 ? (resteAAtteindre / actifs) : resteAAtteindre;

    return bullets([
      lang === 'ar'
        ? `الهدف الشهري: ${mad(cibleMensuelle)} (${pct}%)`
        : `Cible d’épargne mensuelle: ${mad(cibleMensuelle)} (${pct}%)`,
      lang === 'ar'
        ? `تقليل الترفيه بحوالي ${mad(reductionLoisirs)}`
        : `Réduisez les loisirs d’environ ${mad(reductionLoisirs)}`,
      actifs > 0
        ? (lang === 'ar'
            ? `وزّع الباقي (${mad(resteAAtteindre)}) على ${actifs} هدف ≈ ${mad(parObjectif)} لكل هدف`
            : `Répartissez le reste (${mad(resteAAtteindre)}) sur ${actifs} objectif(s) ≈ ${mad(parObjectif)}/objectif`)
        : (lang === 'ar'
            ? `حوّل الباقي تلقائياً: ${mad(resteAAtteindre)}`
            : `Virez automatiquement le reste: ${mad(resteAAtteindre)}`),
      budgetRestant < cibleMensuelle
        ? (lang === 'ar' ? 'قد تحتاج إلى تمديد آجال بعض الأهداف أو خفض مبالغها.' : 'Vous devrez peut‑être allonger certaines échéances ou réduire quelques montants d’objectifs.')
        : (lang === 'ar' 
            ? 'إذا كان ممكناً، أضِف دخلاً إضافياً (ساعات إضافية، عمل حر، بيع ممتلكات غير مستخدمة) لتعجيل الوصول إلى الهدف.' 
            : "Si possible, ajoutez un revenu supplémentaire (heures sup, freelance, revente d'objets) pour accélérer l'atteinte de la cible.")
    ]);
  }

  // Fuzzy matching léger (includes + distance d'édition pour petits mots)
  const levenshtein = (a = '', b = '') => {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  };

  const containsFuzzy = (haystack, kw) => {
    const h = norm(haystack);
    const k = norm(kw);
    if (!h || !k) return false;
    if (h.includes(k)) return true;
    // tolérance faible pour petits mots, évite faux positifs
    if (k.length <= 6) {
      return levenshtein(h.slice(0, Math.min(h.length, k.length + 2)), k) <= 2;
    }
    return false;
  };
  function classifyIntent(text) {
    const t = norm(text);
    const dict = {
      budget_overview: ['budget', 'solde', 'balance', 'restant', 'overview', 'solde reel', 'ميزانية', 'رصيد'],
      income: ['revenu', 'salaire', 'income', 'entr\u00e9e', 'paie', 'دخل', 'راتب'],
      expense: ['depense', 'dépense', 'charges', 'expense', 'مصروف', 'مصاريف'],
      savings: ['epargne', 'epargner', 'economiser', 'saving', 'ادخار', 'توفير'],
      savings_target: ['epargner', 'épargner', 'economiser', 'économie', 'saving', 'ادخار', 'توفير', 'par mois', 'par an', 'en'] ,
      optimize_savings: ['%', 'pourcent', 'pour cent', 'percentage', 'epargn', 'economis', 'ادخار', 'توفير'],
      goals: ['objectif', 'objectifs', 'goal', 'goals', 'but', 'هدف', 'أهداف'],
      reserve: ['reserve', 'reservez', 'réserve', 'احتياطي', 'الاحتياطي'],
      report: ['rapport', 'pdf', 'telecharger', 'download', 'تقرير'],
      categories: ['categorie', 'catégorie', 'personalise', 'personnalisee', 'تصنيف', 'فئة'],
      notifications: ['notification', 'email', 'mail', 'اشعار', 'إشعار', 'بريد'],
      language_theme: ['langue', 'arabe', 'francais', 'français', 'dark', 'sombre', 'theme', 'thème', 'لغة', 'داكن']
    };
    let best = null, score = 0;
    for (const [intent, keys] of Object.entries(dict)) {
      const s = keys.reduce((acc, k) => acc + (containsFuzzy(t, k) ? 1 : 0), 0);
      if (s > score) { score = s; best = intent; }
    }
    const inScopeIntents = new Set(Object.keys(dict));
    const inScope = !!best && score >= 1 && inScopeIntents.has(best);
    return { intent: best || 'unknown', inScope, confidence: score };
  }

  // FAQ simple: correspondances exactes/fuzzy avant backend
  function matchFAQ(text) {
    const n = norm(text);
    const faqs = [
      {
        keys: ['comment ajouter un objectif', 'creer objectif', 'nouvel objectif', 'add goal'],
        fr: "Allez dans Objectifs > bouton 'Nouvel objectif', remplissez le titre, montant et échéance, puis Créer.",
        ar: 'من صفحة الأهداف > زر هدف جديد، املأ العنوان والمبلغ والموعد ثم أنشئ الهدف.'
      },
      {
        keys: ['supprimer objectif', 'delete goal', 'retirer objectif'],
        fr: "Ouvrez la carte de l'objectif > bouton Supprimer (icône poubelle), confirmez la suppression.",
        ar: 'من بطاقة الهدف > زر الحذف (سلة المهملات) ثم أكد الحذف.'
      },
      {
        keys: ['export pdf', 'rapport pdf', 'telecharger rapport'],
        fr: "Depuis le tableau de bord, cliquez sur 'Rapport Complet' pour générer le PDF.",
        ar: 'من لوحة التحكم اضغط على تقرير شامل لتوليد ملف PDF.'
      },
      {
        keys: ['changer langue', 'language', 'theme', 'mode sombre'],
        fr: 'Utilisez les boutons langue et mode sombre dans la barre supérieure.',
        ar: 'غيّر اللغة ووضع الداكن من الشريط العلوي.'
      }
    ];
    for (const f of faqs) {
      if (f.keys.some(k => containsFuzzy(n, k))) {
        return lang === 'ar' ? f.ar : f.fr;
      }
    }
    return null;
  }

  async function getUserDataIfNeeded() {
    const now = Date.now();
    if (now - (cacheRef.current.ts || 0) < 60000 && cacheRef.current.overview) {
      return cacheRef.current;
    }
    const token = localStorage.getItem('token');
    if (!token) return cacheRef.current; // pas authentifié: pas de chiffres
    const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
    try {
      const [ovRes, goalsRes] = await Promise.all([
        fetch('http://localhost:5000/api/questionnaire-overview/overview', { headers }),
        fetch('http://localhost:5000/api/goals', { headers })
      ]);
      let overview = null;
      let goals = [];
      try { overview = ovRes.ok ? await ovRes.json() : null; } catch(_) { overview = null; }
      try { goals = goalsRes.ok ? await goalsRes.json() : []; } catch(_) { goals = []; }
      cacheRef.current = { overview, goals, ts: now };
    } catch(_) { /* garder cache actuel */ }
    return cacheRef.current;
  }

  // Helper partagé: total des dépenses (MÊME LOGIQUE QUE DASHBOARD - utilise overview.total_depenses)
  async function getMonthlyRealExpenses() {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        console.warn('⚠️ Chatbot: Pas de token pour getMonthlyRealExpenses');
        return 0;
      }
      const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
      
      // CORRECTION: Utiliser directement overview.total_depenses comme le Dashboard (ligne 3330)
      const overviewRes = await fetch('http://localhost:5000/api/questionnaire-overview/overview', { headers });
      
      if (!overviewRes.ok) {
        console.warn('⚠️ Chatbot: Impossible de récupérer overview');
        return 0;
      }
      
      const overviewData = await overviewRes.json();
      
      // Utiliser total_depenses directement depuis overview (comme Dashboard ligne 3330)
      const totalDepenses = Number(overviewData?.total_depenses || 0);
      
      console.log('💰 Chatbot - Total dépenses (depuis overview.total_depenses):', {
        totalDepenses,
        'overview.total_depenses': overviewData?.total_depenses,
        'overview disponible': !!overviewData
      });
      
      return isFinite(totalDepenses) ? totalDepenses : 0;
    } catch (error) {
      console.error('❌ Erreur lors du calcul des dépenses dans le chatbot:', error);
      return 0;
    }
  }

  function mad(amount) {
    try { return Number(amount || 0).toLocaleString(lang === 'ar' ? 'ar-MA' : 'fr-MA', { style: 'currency', currency: 'MAD' }); }
    catch { return `${amount}`; }
  }

  // Helpers pour réponses concises et extraction de pourcentage
  function bullets(lines) {
    const L = (lines || []).filter(Boolean).slice(0, 4);
    return L.map(l => `- ${l}`).join('\n');
  }
  function extractPercent(text) {
    const m = (text || '').toLowerCase().match(/(\d+(?:[\.,]\d+)?)\s*%/);
    if (!m) return null;
    const v = parseFloat(m[1].replace(',', '.'));
    if (isNaN(v)) return null;
    return Math.max(0, v);
  }

  // Fonction pour classifier le type de question
  function classifyQuestionType(text) {
    const t = norm(text);
    // Règle prioritaire: pourcentage + épargne ⇒ réponse chiffrée
    if (/(%|pourcent|percentage)/i.test(text) && /(epargne|épargn|epargner|economiser|saving|ادخار|توفير)/i.test(text)) {
      return 'data';
    }
    
    // Mots-clés pour les questions de données/chiffres
    const dataKeywords = [
      'depense', 'dépense', 'revenu', 'salaire', 'solde', 'budget', 'moyenne', 'total', 'montant', 'combien', 'catégorie', 'catégorie la plus', 'plus dépensière', 'plus cher', 'coût', 'prix', 'frais', 'charges', 'bilan', 'aperçu', 'résumé', 'statistique', 'données', 'chiffres', 'montants', 'totaux', 'moyennes', 'pourcentages', 'répartition', 'ventilation', 'breakdown', 'détail', 'détails'
    ];
    
    // Mots-clés pour les questions de conseils (inclut les fautes d'orthographe courantes)
    const adviceKeywords = [
      'épargner', 'économiser', 'conseil', 'conseils', 'conseilles', 'conseiller', 'conseillé', 'conseillée', 'comment', 'réduire', 'améliorer', 'optimiser', 'gestion', 'gérer', 'budget', 'plan', 'stratégie', 'astuce', 'truc', 'aide', 'suggestion', 'suggestions', 'recommandation', 'recommandations', 'faire', 'devenir', 'atteindre', 'objectif', 'but', 'cible', 'mieux', 'bien', 'efficace', 'efficacité', 'performance', 'résultat', 'succès', 'réussir', 'progresser', 'avancer', 'développer', 'croître', 'augmenter', 'maximiser', 'minimiser', 'diminuer', 'baisser', 'limiter', 'contrôler', 'maîtriser', 'dominer', 'surmonter', 'résoudre', 'corriger', 'perfectionner', 'affiner', 'ajuster', 'modifier', 'changer', 'transformer', 'évoluer'
    ];
    
    // Vérifier les mots-clés de données
    const hasDataKeywords = dataKeywords.some(keyword => containsFuzzy(t, keyword));
    
    // Vérifier les mots-clés de conseils
    const hasAdviceKeywords = adviceKeywords.some(keyword => containsFuzzy(t, keyword));
    
    if (hasDataKeywords && !hasAdviceKeywords) {
      return 'data'; // Question de données/chiffres
    } else if (hasAdviceKeywords) {
      return 'advice'; // Question de conseils
    } else {
      return 'general'; // Question générale
    }
  }

  // Fonction pour nettoyer les réponses et supprimer les sections indésirables
  function cleanResponse(text, mode = 'general') {
    if (!text) return text;
    let cleaned = (text || '').replace(/\r\n/g, '\n');
    // Retirer uniquement les titres Markdown évidents de sections
    cleaned = cleaned.replace(/\n+\s*#{1,3}\s*[^\n]*$/gi, '');
    // Normaliser les sauts de ligne multiples
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    return cleaned.trim();
  }

  // Formatage d'affichage: nombres avec séparateurs, ponctuation finale, espaces
  function formatBotText(text) {
    try {
      if (!text || typeof text !== 'string') return text;
      let out = text;
      // Normaliser les retours à la ligne
      out = out.replace(/\r\n/g, '\n').replace(/\u00A0/g, ' ');
      // Espaces après virgules/points-virgules
      out = out.replace(/,([^\s\d])/g, ', $1').replace(/;([^\s\d])/g, '; $1');
      // Formatter les nombres isolés (éviter URL/Markdown), conserver %
      const locale = (lang === 'ar') ? 'ar-MA' : 'fr-FR';
      out = out.replace(/\b(\d{1,3}(?:[\s.,]\d{3})+|\d+)([.,]\d+)?\b(?!\s*[%])/g, (m, intPart, decPart) => {
        const normalized = (intPart + (decPart || '')).replace(/\s/g, '').replace(/,/g, '.');
        const num = Number(normalized);
        if (!isFinite(num)) return m;
        return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(num);
      });
      // Ajouter un point final si la dernière ligne se termine par un mot/chiffre
      out = out.split('\n').map(line => {
        const s = line.trim();
        if (!s) return line;
        if (/[-–•]\s/.test(s.slice(0, 3))) return line; // ne pas modifier les puces
        if (/[.!?…:]$/.test(s)) return line;
        return line + '.';
      }).join('\n');
      // Nettoyer les espaces multiples
      out = out.replace(/\s{2,}/g, ' ');
      return out.trim();
    } catch {
      return text;
    }
  }

  // Rendu léger Markdown pour les messages du bot (titres ###, puces -, paragraphes)
  function renderBotContent(text) {
    try {
      if (!text || typeof text !== 'string') return text;
      const lines = text.split('\n');
      const elements = [];
      let para = [];
      const flushPara = () => {
        if (para.length) {
          elements.push(
            <p key={`p-${elements.length}`} className="mb-2">
              {para.join(' ')}
            </p>
          );
          para = [];
        }
      };
      let listItems = [];
      const flushList = () => {
        if (listItems.length) {
          elements.push(
            <ul key={`ul-${elements.length}`} className="list-disc ml-5 mb-2 space-y-1">
              {listItems.map((li, i) => (
                <li key={`li-${elements.length}-${i}`}>{li}</li>
              ))}
            </ul>
          );
          listItems = [];
        }
      };
      lines.forEach((raw) => {
        const line = raw.trimEnd();
        if (!line.trim()) { // séparation de paragraphes
          flushPara();
          flushList();
          return;
        }
        // Titre ###
        const h3 = line.match(/^###\s+(.*)$/);
        if (h3) {
          flushPara();
          flushList();
          elements.push(
            <h3 key={`h3-${elements.length}`} className="text-sm font-semibold mt-2 mb-1">
              {h3[1]}
            </h3>
          );
          return;
        }
        // Puce
        const bullet = line.match(/^[-•]\s+(.*)$/);
        if (bullet) {
          flushPara();
          listItems.push(bullet[1]);
          return;
        }
        // Continuer paragraphe
        para.push(line);
      });
      flushPara();
      flushList();
      return <div>{elements}</div>;
    } catch {
      return text;
    }
  }

  // Fonction pour sauvegarder un message en base de données
  async function saveMessageToDatabase(message) {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;

      const response = await fetch('http://localhost:5000/api/chatbot/chat_history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          sender: message.type,
          message: message.text,
          created_at: message.timestamp.toISOString()
        })
      });

      if (!response.ok) {
        console.error('Erreur lors de la sauvegarde du message:', response.statusText);
      }
    } catch (error) {
      console.error('Erreur lors de la sauvegarde du message:', error);
    }
  }

  // Fonction pour charger l'historique depuis la base de données
  async function loadHistoryFromDatabase() {
    try {
      const token = localStorage.getItem('token');
      if (!token) return [];

      const response = await fetch('http://localhost:5000/api/chatbot/chat_history', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        return data.map(msg => ({
          id: msg.id,
          type: msg.sender,
          text: msg.message,
          timestamp: new Date(msg.created_at)
        }));
      }
    } catch (error) {
      console.error('Erreur lors du chargement de l\'historique:', error);
    }
    return [];
  }

  async function generateFinanceAnswer(intent, text) {
    // intents simples sans DB
    if (intent === 'language_theme') {
      return lang === 'ar' ? 'يمكنك تغيير اللغة أو تفعيل الوضع الداكن من الشريط العلوي.' : 'Vous pouvez changer la langue ou activer le mode sombre depuis la barre supérieure.';
    }
    if (intent === 'report') {
      return lang === 'ar' ? 'لتنزيل التقرير الشامل PDF، استخدم زر "تقرير شامل" من القائمة.' : 'Pour télécharger le rapport complet PDF, utilisez le bouton "Rapport Complet" depuis le menu.';
    }
    if (intent === 'categories') {
      return lang === 'ar' ? 'لإدارة الفئات المخصصة، افتح صفحة تعديل المصاريف وحدّد المبالغ الشهرية.' : 'Pour gérer les catégories personnalisées, ouvrez la page de mise à jour des dépenses et définissez les montants mensuels.';
    }
    if (intent === 'notifications') {
      return lang === 'ar' ? 'الإشعارات في مركز الإشعارات. قد يفشل البريد إذا لم يتم ضبط SMTP محلياً.' : "Les notifications sont dans le centre dédié. L'email peut échouer en local sans configuration SMTP.";
    }

    // intents chiffrés: récupérer données
    const { overview, goals } = await getUserDataIfNeeded();
    if (!overview) {
      // Pas de chiffres: renvoyer une réponse générique courte
      return generateBotResponse(text);
    }

    // CORRECTION: Utiliser la même logique que le Dashboard pour calculer les revenus
    const baseIncome = Number(overview.revenus_mensuels || 0);
    const supplementaryIncome = Number(overview.revenu_supplementaire || 0);
    const revenusCalculated = baseIncome + supplementaryIncome;
    const revenus = revenusCalculated > 0 ? revenusCalculated : Number(overview.total_revenus || overview.total_income || overview.revenus || 0);
    const depenses = await getMonthlyRealExpenses();
    const soldeReel = revenus - depenses;
    const reserve = Number(overview.reserve || 0);
    const budgetRestant = soldeReel + reserve;

    if (intent === 'budget_overview') {
      return lang === 'ar'
        ? `نظرة عامة: الإيرادات ${mad(revenus)}، المصاريف ${mad(depenses)}، الرصيد الفعلي ${mad(soldeReel)}، الاحتياطي ${mad(reserve)}، الميزانية المتبقية ${mad(budgetRestant)}.`
        : `Aperçu: revenus ${mad(revenus)}, dépenses ${mad(depenses)}, solde réel ${mad(soldeReel)}, réserve ${mad(reserve)}, budget restant ${mad(budgetRestant)}.`;
    }

    if (intent === 'savings') {
      // Si l'utilisateur a déjà donné un % dans la même question, traiter directement
      const p0 = extractPercent(text);
      if (p0 && p0 > 0) {
        const plan = await computeSavingsPlan(p0);
        return plan;
      }
      // Sinon, demander le pourcentage
      setAwaitingSavingsPercent(true);
      return lang === 'ar'
        ? 'ما هي النسبة المئوية من دخلك التي تريد ادخارها؟ (مثال: 10%)'
        : 'Quel pourcentage de vos revenus souhaitez-vous épargner ? (ex: 10%)';
    }

    if (intent === 'optimize_savings') {
      const p = extractPercent(text) ?? 0;
      const base = depenses; // cible: % des dépenses (charges)
      const cible = (p > 0 ? (base * p) / 100 : 0);
      if (p <= 0 || base <= 0) {
        return bullets([
          lang === 'ar' ? 'أدخل نسبة واضحة مثل 2% من المصاريف' : 'Indiquez un pourcentage clair, ex. 2% des dépenses',
          lang === 'ar' ? 'سأحسب المبلغ المطلوب وأقترح خطوات بسيطة' : 'Je calculerai le montant et suggèrerai des étapes simples'
        ]);
      }
      const hebdo = cible / 4.3; // cible hebdo approximative
      return bullets([
        lang === 'ar' ? `الهدف: ${p}% من المصاريف ≈ ${mad(cible)}` : `Cible: ${p}% des dépenses ≈ ${mad(cible)}`,
        lang === 'ar' ? `حوالي أسبوعياً: ${mad(hebdo)}` : `Environ par semaine: ${mad(hebdo)}`,
        lang === 'ar' ? 'قلّل 5–10% من الأكل خارج المنزل/التسوق' : 'Réduisez 5–10% restos/shopping',
        lang === 'ar' ? 'ضع سقفاً أسبوعياً ومتابعة تلقائية' : 'Fixez un plafond hebdo + suivi auto'
      ]);
    }

    if (intent === 'goals') {
      const actifs = Array.isArray(goals) ? goals.filter(g => (g.status || 'active') === 'active').length : 0;
      return lang === 'ar'
        ? `الأهداف النشطة: ${actifs}. إذا كان الادخار المطلوب مرتفعاً مقارنة بالميزانية المتبقية (${mad(budgetRestant)}), راجع المبالغ أو المواعيد.`
        : `Objectifs actifs: ${actifs}. Si l'épargne requise dépasse votre budget restant (${mad(budgetRestant)}), ajustez montants ou échéances.`;
    }

    if (intent === 'reserve') {
      return lang === 'ar'
        ? `الاحتياطي الحالي: ${mad(reserve)}. يؤثر مباشرةً على الميزانية المتبقية (${mad(budgetRestant)}). للتعديل: بطاقة "الميزانية المتبقية" > "عرض التفاصيل".`
        : `Réserve actuelle: ${mad(reserve)}. Elle impacte le budget restant (${mad(budgetRestant)}). Pour modifier: carte "Budget restant" > "Voir les détails".`;
    }

    if (intent === 'income') {
      return lang === 'ar' ? `إجمالي الإيرادات: ${mad(revenus)}.` : `Total revenus: ${mad(revenus)}.`;
    }
    if (intent === 'expense') {
      if (depenses === 0) {
        return lang === 'ar' 
          ? `إجمالي المصاريف: ${mad(depenses)}. قد لا تكون هناك مصاريف مسجلة للشهر الحالي بعد، أو قد تكون البيانات غير متاحة. تحقق من صفحة "تعديل المصاريف" للتأكد.`
          : `Total dépenses: ${mad(depenses)}. Il se peut qu'aucune dépense ne soit enregistrée pour le mois en cours, ou que les données ne soient pas encore disponibles. Vérifiez la page "Modifier vos dépenses" pour confirmer.`;
      }
      return lang === 'ar' ? `إجمالي المصاريف: ${mad(depenses)}.` : `Total dépenses: ${mad(depenses)}.`;
    }

    // défaut in-scope mais non traité
    return generateBotResponse(text);
  }

  // (no quick prompts)

  // Message de bienvenue par défaut à l'ouverture (seulement si pas d'historique)
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      const checkAndAddWelcome = async () => {
        try {
          const history = await loadHistoryFromDatabase();
          if (history.length === 0) {
            // Pas d'historique en base, ajouter le message de bienvenue
            const userInfo = getUserInfo();
            const welcomeMessage = {
              id: Date.now(),
              type: 'bot',
              text: lang === 'ar' 
                ? `مرحباً ${userInfo.name || 'صديقي'}! كيف يمكنني مساعدتك اليوم؟`
                : `Bonjour ${userInfo.name || 'cher utilisateur'} ! Comment puis-je vous aider aujourd'hui ?`,
              timestamp: new Date()
            };
            setMessages([welcomeMessage]);
            saveMessageToDatabase(welcomeMessage);
          }
        } catch (error) {
          console.error('Erreur lors de la vérification de l\'historique:', error);
          // En cas d'erreur, ajouter le message de bienvenue
          const userInfo = getUserInfo();
          const welcomeMessage = {
            id: Date.now(),
            type: 'bot',
            text: lang === 'ar' 
              ? `مرحباً ${userInfo.name || 'صديقي'}! كيف يمكنني مساعدتك اليوم؟`
              : `Bonjour ${userInfo.name || 'cher utilisateur'} ! Comment puis-je vous aider aujourd'hui ?`,
            timestamp: new Date()
          };
          setMessages([welcomeMessage]);
          saveMessageToDatabase(welcomeMessage);
        }
      };
      
      checkAndAddWelcome();
    }
  }, [isOpen, lang]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ 
        behavior: "smooth", 
        block: "end",
        inline: "nearest"
      });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Scroll automatique vers le bas quand un nouveau message arrive
  useEffect(() => {
    const timer = setTimeout(() => {
      scrollToBottom();
    }, 100);
    return () => clearTimeout(timer);
  }, [messages.length]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim()) return;

    const userMessage = {
      id: Date.now(),
      type: 'user',
      text: inputMessage,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    // Sauvegarder le message utilisateur en base de données
    saveMessageToDatabase(userMessage);
    
    const toSend = inputMessage;
    setInputMessage('');
    setIsTyping(true);
    
    // Scroll vers le bas après l'ajout du message utilisateur
    setTimeout(() => scrollToBottom(), 100);

    try {
      const token = localStorage.getItem('token');
      
      // Vérifier d'abord si c'est une question financière simple qui peut être traitée localement
      const { intent, inScope } = classifyIntent(toSend);
      // Si une période explicite est mentionnée (annuel, année, plage, mois-année, trimestre/semestre, ce mois, mois dernier),
      // on NE fait PAS le traitement local (car il est mensuel) et on laisse le backend répondre avec la bonne période
      const periodMentioned = /(annuel|annuelle|annee|année|an|sur\s*12\s*mois|12\s*mois|this\s*year|last\s*year|year|trimestre|semestre|ce\s*mois|mois\s*dernier)/i.test(toSend)
        || /\b(20\d{2})\b/.test(toSend)
        || /\b(janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|octobre|novembre|decembre|décembre)\s+20\d{2}\b/i.test(toSend)
        || /du\s*(\d{4})[-\/.](\d{1,2})\s*au\s*(\d{4})[-\/.](\d{1,2})/i.test(toSend)
        || /du\s*(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})\s*au\s*(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/i.test(toSend);
      
      // Intercepter les intents financiers pour utiliser le calcul local (plus précis)
      const financialIntents = ['expense', 'budget_overview', 'income'];
      if (inScope && financialIntents.includes(intent) && !periodMentioned) {
        console.log(`💰 Chatbot: Question détectée comme "${intent}", utilisation du calcul local`);
        try {
          // Utiliser generateFinanceAnswer pour obtenir la réponse
          const reply = await generateFinanceAnswer(intent, toSend);
          
          if (reply) {
            const formattedReply = formatBotText(reply);
            const botMessage = { id: Date.now() + 2, type: 'bot', text: formattedReply, timestamp: new Date() };
            setMessages(prev => [...prev, botMessage]);
            saveMessageToDatabase(botMessage);
            setTimeout(() => scrollToBottom(), 100);
            setIsTyping(false);
            return;
          }
        } catch (error) {
          console.error(`❌ Erreur dans le traitement local pour intent ${intent}:`, error);
          // Continuer avec l'appel API en cas d'erreur
        }
      }
      
      // Pour TOUTES les questions financières, envoyer les données calculées (pas seulement pour certains intents)
      let contextData = null;
      // Envoyer les données financières pour toutes les questions qui pourraient nécessiter des données financières
      if (inScope || financialIntents.includes(intent) || intent === 'budget_restant' || 
          /budget|depense|dépense|revenu|solde|catégorie|conseil|conseils|suggestion|épargne/i.test(toSend)) {
        try {
          const { overview, goals } = await getUserDataIfNeeded();
          if (overview) {
            // CORRECTION: Utiliser la même logique que le Dashboard pour calculer les revenus
            // Revenus = revenus_mensuels + revenu_supplementaire (comme dans Dashboard.js ligne 3334)
            const baseIncome = Number(overview.revenus_mensuels || 0);
            const supplementaryIncome = Number(overview.revenu_supplementaire || 0);
            const revenus = baseIncome + supplementaryIncome;
            
            // Si les revenus individuels ne sont pas disponibles, utiliser le total comme fallback
            const revenusFinal = revenus > 0 ? revenus : Number(overview.total_revenus || overview.total_income || overview.revenus || 0);
            
            const depenses = await getMonthlyRealExpenses();
            const soldeReel = revenusFinal - depenses;
            const reserve = Number(overview.reserve || 0);
            const budgetRestant = soldeReel + reserve;
            
            contextData = {
              revenus: revenusFinal,
              depenses,
              soldeReel,
              reserve,
              budgetRestant
            };
            
            console.log('📊 Chatbot - Données financières calculées pour contexte API:', {
              ...contextData,
              debug: {
                baseIncome,
                supplementaryIncome,
                revenusCalculated: revenus,
                revenusFinal,
                'overview.total_revenus': overview.total_revenus
              }
            });
          }
        } catch (error) {
          console.error('❌ Erreur lors du calcul des données financières pour contexte:', error);
        }
      }
      
      // Déterminer si la question requiert une réponse chiffrée stricte
      const percentSavings = /(\d+(?:[\.,]\d+)?)\s*%/.test(toSend) && /(epargne|épargn|epargner|economiser|saving|ادخار|توفير)/i.test(toSend);
      const strictInstructions = percentSavings
        ? (lang === 'ar'
            ? 'أعد فقط القيم العددية المطلوبة (المبلغ الشهري والأسبوعي) بدون أي اقتراحات أو نصائح.'
            : 'Retourne uniquement les valeurs numériques demandées (montant mensuel et hebdomadaire), sans aucune suggestion ni conseil.')
        : '';

      // Détecter si l'utilisateur demande des conseils financiers
      const questionType = classifyQuestionType(toSend);
      const asksForAdvice = questionType === 'advice' || /(conseil|conseils|conseilles|suggestion|suggestions|recommandation|recommandations|astuce|astuces|comment|faire|mieux|améliorer|optimiser|réduire|gérer|gestion|stratégie|plan|aide|guide|identifier|analyser|analyse)/i.test(toSend);
      
      // LOGS DE DIAGNOSTIC FRONTEND
      console.log('🔍 Frontend - Diagnostic:');
      console.log('  - Message:', toSend);
      console.log('  - questionType:', questionType);
      console.log('  - asksForAdvice détecté:', asksForAdvice);
      
      // Désactiver le mode détaillé pour les demandes de conseils (car il interdit les conseils)
      const shouldUseDetailMode = !asksForAdvice;
      console.log('  - shouldUseDetailMode (detail à envoyer):', shouldUseDetailMode);

      // 1) OpenAI prioritaire: toujours passer par le backend pour les questions financières
      // Inclure les données financières calculées localement si disponibles
      const requestBody = {
        message: toSend,
        detail: shouldUseDetailMode,
        instructions: strictInstructions,
        strict: false
      };
      
      // Si on a calculé les données localement, les inclure dans le contexte pour l'API
      if (contextData) {
        requestBody.financialContext = contextData;
        // Ajouter les instructions pour que l'API utilise ces données exactes
        const existingInstructions = strictInstructions || '';
        requestBody.instructions = existingInstructions + 
          (existingInstructions ? ' ' : '') +
          (lang === 'ar' 
            ? ' استخدم هذه البيانات المالية الدقيقة: الإيرادات: ' + contextData.revenus.toFixed(2) + ' MAD، المصاريف: ' + contextData.depenses.toFixed(2) + ' MAD، الرصيد الفعلي: ' + contextData.soldeReel.toFixed(2) + ' MAD، الاحتياطي: ' + contextData.reserve.toFixed(2) + ' MAD، الميزانية المتبقية: ' + contextData.budgetRestant.toFixed(2) + ' MAD.'
            : ' Utilise ces données financières exactes: Revenus: ' + contextData.revenus.toFixed(2) + ' MAD, Dépenses: ' + contextData.depenses.toFixed(2) + ' MAD, Solde réel: ' + contextData.soldeReel.toFixed(2) + ' MAD, Réserve: ' + contextData.reserve.toFixed(2) + ' MAD, Budget restant: ' + contextData.budgetRestant.toFixed(2) + ' MAD.');
      }

      const response = await fetch('http://localhost:5000/api/chatbot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const clarify = lang === 'ar'
          ? 'لم أفهم السؤال جيداً، هل يمكنك إعادة صياغته؟'
          : 'Je n’ai pas bien compris la question, pouvez-vous la reformuler ?';
        const errorMessage = { id: Date.now() + 2, type: 'bot', text: clarify, timestamp: new Date() };
        setMessages(prev => [...prev, errorMessage]);
        saveMessageToDatabase(errorMessage);
        setTimeout(() => scrollToBottom(), 100);
        return;
      }

      const data = await response.json();
      let serverText = data?.reply || data?.response || '';
      if (!serverText || typeof serverText !== 'string') {
        serverText = lang === 'ar' ? 'لم يتم تلقي أي رد.' : 'Aucune réponse reçue.';
      }
      
      // Nettoyer la réponse (mais préserver les conseils si c'est une demande de conseils)
      const questionTypeFinal = classifyQuestionType(toSend);
      const isAdviceRequest = questionTypeFinal === 'advice' || asksForAdvice;
      // Ne pas nettoyer agressivement si c'est une demande de conseils
      serverText = isAdviceRequest ? serverText : cleanResponse(serverText, questionTypeFinal);
      serverText = formatBotText(serverText);
      
      const serverMessage = { id: Date.now() + 2, type: 'bot', text: serverText, timestamp: new Date() };
      setMessages(prev => [...prev, serverMessage]);
      saveMessageToDatabase(serverMessage);
      setTimeout(() => scrollToBottom(), 100);
    } catch (err) {
      console.error(err);
      const errorText = lang === 'ar'
        ? 'حدث خطأ أثناء معالجة الطلب.'
        : 'Une erreur est survenue lors du traitement de la demande.';
      const errorMessage = { id: Date.now() + 3, type: 'bot', text: errorText, timestamp: new Date() };
      setMessages(prev => [...prev, errorMessage]);
      saveMessageToDatabase(errorMessage);
      setTimeout(() => scrollToBottom(), 100);
    } finally {
      setIsTyping(false);
    }
  };

  // Persister l'historique (jusqu'à 100 messages)
  useEffect(() => {
    try {
      const last = messages.slice(-100);
      localStorage.setItem('chat_history', JSON.stringify(last));
    } catch (_) {}
  }, [messages]);

  // Charger l'historique à l'ouverture depuis la base de données
  useEffect(() => {
    if (isOpen) {
      const loadHistory = async () => {
        try {
          const history = await loadHistoryFromDatabase();
          if (history.length > 0) {
            setMessages(history);
            // Synchroniser avec localStorage pour la persistance locale
            try {
              localStorage.setItem('chat_history', JSON.stringify(history));
            } catch (_) {}
          } else {
            // Si pas d'historique en base, charger depuis localStorage en fallback
            try {
              const raw = localStorage.getItem('chat_history');
              if (raw) {
                const hist = JSON.parse(raw);
                if (Array.isArray(hist) && hist.length) {
                  setMessages(hist);
                  // Sauvegarder en base de données pour la prochaine fois
                  hist.forEach(msg => {
                    if (msg.type === 'user' || msg.type === 'bot') {
                      saveMessageToDatabase(msg);
                    }
                  });
                  return;
                }
              }
            } catch (_) {}
            // Sinon, le message de bienvenue sera affiché par l'autre useEffect
          }
        } catch (error) {
          console.error('Erreur lors du chargement de l\'historique:', error);
          // Fallback vers localStorage
          try {
            const raw = localStorage.getItem('chat_history');
            if (raw) {
              const hist = JSON.parse(raw);
              if (Array.isArray(hist) && hist.length) {
                setMessages(hist);
                // Sauvegarder en base de données pour la prochaine fois
                hist.forEach(msg => {
                  if (msg.type === 'user' || msg.type === 'bot') {
                    saveMessageToDatabase(msg);
                  }
                });
              }
            }
          } catch (_) {}
        }
      };
      
      loadHistory();
    }
  }, [isOpen]);

  const generateBotResponse = (userInput) => {
    const input = userInput.toLowerCase();
    const questionType = classifyQuestionType(userInput);
    
    // Réponses en français - précises et directes
    if (lang === 'fr') {
      if (input.includes('budget') || input.includes('dépenses') || input.includes('économies') || input.includes('argent')) {
        return "Consultez votre tableau de bord pour voir vos données financières.";
      }
      if (input.includes('épargne') || input.includes('économiser') || input.includes('sauver')) {
        return "Consultez votre section épargne pour voir vos montants et pourcentages.";
      }
      if (input.includes('dette') || input.includes('crédit') || input.includes('prêt')) {
        return "Consultez votre section dettes pour voir les montants et taux.";
      }
      if (input.includes('investissement') || input.includes('placement') || input.includes('bourse')) {
        return "Consultez votre section investissements pour voir les performances.";
      }
      if (input.includes('objectif') || input.includes('but') || input.includes('créer')) {
        return "Consultez votre section objectifs pour voir les montants et échéances.";
      }
      if (input.includes('salut') || input.includes('bonjour') || input.includes('hello') || input.includes('hi')) {
        return "Bonjour ! Comment puis-je vous aider ?";
      }
      if (input.includes('merci') || input.includes('thanks') || input.includes('thank you')) {
        return "De rien ! Autre chose ?";
      }
      if (input.includes('aide') || input.includes('help') || input.includes('comment')) {
        return "Je peux vous aider avec le budget, l'épargne, les dettes et les objectifs financiers.";
      }
    }
    
    // Réponses en arabe - précises et directes
    if (lang === 'ar') {
      // Budget et dépenses
      if (input.includes('ميزانية') || input.includes('مصاريف') || input.includes('توفير') || input.includes('مال') || input.includes('ميزانيتي')) {
        return "راجع لوحة التحكم لرؤية بياناتك المالية.";
      }
      // Épargne
      if (input.includes('توفير') || input.includes('ادخار') || input.includes('حفظ') || input.includes('توفير المال')) {
        return "راجع قسم التوفير لرؤية المبالغ والنسب المئوية.";
      }
      // Dettes et crédits
      if (input.includes('دين') || input.includes('قرض') || input.includes('ديون') || input.includes('قروض')) {
        return "راجع قسم الديون لرؤية المبالغ والأسعار.";
      }
      // Investissements
      if (input.includes('استثمار') || input.includes('استثمارات') || input.includes('بورصة') || input.includes('أسهم')) {
        return "راجع قسم الاستثمارات لرؤية الأداء.";
      }
      // Objectifs
      if (input.includes('هدف') || input.includes('أهداف') || input.includes('إنشاء') || input.includes('إنشاء هدف')) {
        return "راجع قسم الأهداف لرؤية المبالغ والمواعيد.";
      }
      // Salutations
      if (input.includes('مرحبا') || input.includes('السلام عليكم') || input.includes('أهلا') || input.includes('صباح الخير')) {
        return "مرحباً! كيف يمكنني مساعدتك؟";
      }
      // Remerciements
      if (input.includes('شكرا') || input.includes('شكراً') || input.includes('أشكرك') || input.includes('متشكر')) {
        return "العفو! شيء آخر؟";
      }
      // Aide générale
      if (input.includes('مساعدة') || input.includes('كيف') || input.includes('ماذا') || input.includes('أريد مساعدة')) {
        return "يمكنني مساعدتك في إدارة الميزانية والتوفير والأهداف المالية.";
      }
      // Questions sur TASYIR
      if (input.includes('تسيير') || input.includes('تطبيق') || input.includes('برنامج') || input.includes('تسيير المال')) {
        return "تسيير مساعدك المالي الذكي! يمكنني مساعدتك في الميزانية والأهداف المالية.";
      }
    }

    // Réponse par défaut - précise et directe
    return lang === 'ar' 
      ? "عذراً، لم أفهم سؤالك. يمكنني مساعدتك في الميزانية والتوفير والأهداف المالية."
      : "Désolé, je n'ai pas compris votre question. Je peux vous aider avec le budget, l'épargne et les objectifs financiers.";
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-[24rem] h-[500px] md:w-[28rem] md:h-[550px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col">
      {/* Header */}
      <div className="bg-gradient-to-r from-green-500 to-blue-500 text-white p-4 rounded-t-2xl flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <div>
            <h3 className="font-semibold">{t('chatbot.title', 'Assistant TASYIR')}</h3>
            <p className="text-sm opacity-90">{t('chatbot.subtitle', 'Assistant financier')}</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowHistory(s => !s)}
            className="text-white/80 hover:text-white transition-colors"
            title={lang === 'ar' ? 'السجل' : 'Historique'}
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3M12 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
            </svg>
          </button>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* (no quick prompts) */}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-xs sm:max-w-md md:max-w-lg px-4 py-3 rounded-2xl shadow-sm leading-relaxed whitespace-pre-wrap ${
                message.type === 'user' 
                  ? 'bg-green-600 text-white rounded-br-sm text-left'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-bl-sm text-justify'
              }`}
            >
              <div className="text-xs opacity-70 mb-1">
                {message.type === 'user' ? (lang === 'ar' ? 'أنت' : 'Vous') : (lang === 'ar' ? 'المساعد' : 'Assistant')}
              </div>
              <div className="text-sm">
                {message.type === 'bot' ? renderBotContent(message.text) : message.text}
              </div>
            </div>
          </div>
        ))}
        
        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-gray-100 text-gray-800 px-4 py-2 rounded-2xl">
              <div className="flex space-x-1">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Historique Panel */}
      {showHistory && (
        <div className="absolute inset-0 bg-white/95 rounded-2xl border border-gray-200 flex flex-col z-50">
          <div className="p-3 border-b flex items-center justify-between">
            <div className="font-semibold">{lang === 'ar' ? 'السجل' : 'Historique des conversations'}</div>
            <div className="space-x-2">
              <button
                onClick={async () => { 
                  try {
                    const token = localStorage.getItem('token');
                    if (token) {
                      await fetch('http://localhost:5000/api/chatbot/chat_history', {
                        method: 'DELETE',
                        headers: { 'Authorization': `Bearer ${token}` }
                      });
                    }
                    localStorage.removeItem('chat_history'); 
                    setMessages([]); 
                  } catch (error) {
                    console.error('Erreur lors de l\'effacement:', error);
                    localStorage.removeItem('chat_history'); 
                    setMessages([]);
                  }
                }}
                className="px-2 py-1 text-xs rounded bg-red-50 hover:bg-red-100 text-red-600"
              >{lang === 'ar' ? 'مسح' : 'Effacer'}</button>
              <button
                onClick={() => setShowHistory(false)}
                className="px-2 py-1 text-xs rounded bg-gray-800 text-white"
              >{lang === 'ar' ? 'إغلاق' : 'Fermer'}</button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-96">
            {messages.length === 0 && (
              <div className="text-sm text-gray-500 text-center py-4">{lang === 'ar' ? 'لا توجد محادثات بعد.' : 'Aucune conversation pour le moment.'}</div>
            )}
            {messages.map((m) => (
              <div key={`h-${m.id}`} className="flex flex-col space-y-1">
                <div className={`flex ${m.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-xs px-4 py-3 rounded-2xl shadow-sm leading-relaxed whitespace-pre-wrap ${
                    m.type === 'user' ? 'bg-green-600 text-white rounded-br-sm text-left' : 'bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-gray-100 rounded-bl-sm text-justify'
                  }`}>
                    <div className="text-xs opacity-70 mb-1">
                      {m.type === 'user' ? (lang === 'ar' ? 'أنت' : 'Vous') : (lang === 'ar' ? 'المساعد' : 'Assistant')}
                    </div>
                    <div className="text-sm">{m.type === 'bot' ? renderBotContent(m.text) : m.text}</div>
                  </div>
                </div>
                <div className={`text-xs text-gray-400 ${m.type === 'user' ? 'text-right' : 'text-left'}`}>
                  {new Date(m.timestamp).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t border-gray-200">
        {/* Quick replies */}
        <div className="flex flex-wrap gap-2 mb-2">
          {[
            lang === 'ar' ? 'نظرة عامة الميزانية' : 'Aperçu budget',
            lang === 'ar' ? 'إيرادات' : 'Revenus',
            lang === 'ar' ? 'مصاريف' : 'Dépenses',
            lang === 'ar' ? 'أهداف' : 'Objectifs',
            lang === 'ar' ? 'توفير' : 'Épargne'
          ].map((label) => (
            <button
              key={label}
              onClick={() => { setInputMessage(label); setTimeout(() => handleSendMessage(), 0); }}
              className="px-2 py-1 text-xs rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex space-x-2">
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder={t('chatbot.placeholder', 'Tapez votre message...')}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent"
            dir={lang === 'ar' ? 'rtl' : 'ltr'}
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputMessage.trim()}
            className="px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white rounded-xl hover:from-green-600 hover:to-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chatbot;
