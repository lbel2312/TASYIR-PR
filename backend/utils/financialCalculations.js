const db = require('../models/database');

// Fonction utilitaire pour formater les montants
function formatCurrency(amount) {
    return new Intl.NumberFormat('fr-FR', {
        style: 'currency',
        currency: 'MAD',
        minimumFractionDigits: 2
    }).format(amount);
}

// Fonction utilitaire pour calculer le nombre de mois entre deux dates
function calculateMonthsBetween(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);

    if (end <= start) return 0;

    let months = (end.getFullYear() - start.getFullYear()) * 12;
    months += end.getMonth() - start.getMonth();

    // Si le jour du mois de fin est inférieur, retirer 1 mois
    if (end.getDate() < start.getDate()) months -= 1;

    return Math.max(1, months);
}

// Réserve déjà engagée dans les objectifs actifs
async function getReservedInActiveGoals(userId) {
    return new Promise((resolve, reject) => {
        const sql = `SELECT COALESCE(SUM(reserved_amount_used), 0) AS reserved_used
                     FROM financial_goals
                     WHERE utilisateur_id = ? AND status = 'active'`;
        db.query(sql, [userId], (err, rows) => {
            if (err) return reject(err);
            resolve(Number(rows[0]?.reserved_used || 0));
        });
    });
}

// Solde réel basé sur la somme des transactions
async function getRealBalance(userId) {
    return new Promise((resolve, reject) => {
        const sql = 'SELECT COALESCE(SUM(amount), 0) AS balance FROM transactions WHERE utilisateur_id = ?';
        db.query(sql, [userId], (err, rows) => {
            if (err) return reject(err);
            resolve(Number(rows[0]?.balance || 0));
        });
    });
}

// Récupère les données financières depuis le dernier questionnaire
async function getQuestionnaireSnapshot(userId) {
    return new Promise((resolve, reject) => {
        const sql = `
            SELECT 
                revenus_mensuels,
                revenu_supplementaire,
                reserve,
                total_depenses,
                a_credit,
                montant_credit,
                capacite_epargne
            FROM questionnaire
            WHERE utilisateur_id = ?
            ORDER BY id DESC
            LIMIT 1`;
        db.query(sql, [userId], (err, rows) => {
            if (err) return reject(err);
            resolve(rows[0] || null);
        });
    });
}

// Détail des engagements mensuels sur les objectifs actifs
async function getActiveGoalsMonthlyBreakdown(userId) {
    return new Promise((resolve, reject) => {
        const sql = `
            SELECT id, title, target_amount, current_amount, due_date
            FROM financial_goals
            WHERE utilisateur_id = ? AND status = 'active' AND due_date IS NOT NULL`;
        db.query(sql, [userId], (err, rows) => {
            if (err) return reject(err);
            const today = new Date();
            const breakdown = [];
            for (const g of rows || []) {
                const due = g.due_date ? new Date(g.due_date) : null;
                if (!due || due <= today) continue;
                const months = calculateMonthsBetween(today, due);
                const remaining = Math.max(0, Number(g.target_amount || 0) - Number(g.current_amount || 0));
                const monthly = months > 0 ? remaining / months : remaining; // safety
                breakdown.push({
                    id: g.id,
                    title: g.title,
                    remaining,
                    months,
                    monthly
                });
            }
            resolve(breakdown);
        });
    });
}

// Calcule la somme totale des engagements mensuels
async function calculateTotalMonthlyPayments(userId) {
    const breakdown = await getActiveGoalsMonthlyBreakdown(userId);
    return breakdown.reduce((sum, g) => sum + g.monthly, 0);
}

// Vérifie si l'utilisateur a trop d'objectifs actifs
async function hasTooManyActiveGoals(userId, maxActiveGoals = 5) {
    return new Promise((resolve, reject) => {
        const sql = `SELECT COUNT(*) AS active_count FROM financial_goals WHERE utilisateur_id = ? AND status = 'active'`;
        db.query(sql, [userId], (err, rows) => {
            if (err) return reject(err);
            resolve((rows[0]?.active_count || 0) >= maxActiveGoals);
        });
    });
}

// Fonction principale de validation d'objectif
// Règles améliorées selon les exigences:
// - Base de calcul: TOUJOURS le Solde réel (transactions)
// - Choix utilisateur: Solde réel seul OU Solde réel + Réserve
// - Validation de faisabilité avec popup d'options si impossible
// - Déduction automatique du salaire restant
async function validateGoalCreation(userId, goalData) {
    const { target_amount, current_amount = 0, due_date, use_reserve = false, reserve_amount_to_use = 0, additional_budget = 0 } = goalData;

    if (!target_amount || !due_date) {
        throw new Error('Le montant cible et la date limite sont requis');
    }

    const today = new Date();
    const goalDate = new Date(due_date);
    if (!(goalDate instanceof Date) || isNaN(goalDate.getTime())) {
        return { valid: false, message: 'Date limite invalide.' };
    }
    if (goalDate <= today) {
        return { valid: false, message: 'La date limite doit être dans le futur.' };
    }

    // Récupérations parallèles
    const [balance, q, breakdown, tooMany, reservedAlready] = await Promise.all([
        getRealBalance(userId),
        getQuestionnaireSnapshot(userId),
        getActiveGoalsMonthlyBreakdown(userId),
        hasTooManyActiveGoals(userId),
        getReservedInActiveGoals(userId)
    ]);

    // Valeurs par défaut si pas de questionnaire
    const revenus_mensuels = Number(q?.revenus_mensuels || 0);
    const revenu_supplementaire = Number(q?.revenu_supplementaire || 0);
    const reserve = Number(q?.reserve || 0);
    const total_depenses = Number(q?.total_depenses || 0);
    const remboursements = q?.a_credit ? Number(q?.montant_credit || 0) : 0;

    const revenusTotaux = revenus_mensuels + revenu_supplementaire;
    const chargesMensuelles = total_depenses + remboursements;
    const capaciteBrute = revenusTotaux - chargesMensuelles; // avant objectifs existants
    const engagements = breakdown.reduce((sum, g) => sum + g.monthly, 0);
    const capaciteEpargne = capaciteBrute - Number(engagements || 0);

    // BASE DE CALCUL: TOUJOURS le Solde réel APRÈS objectifs existants
    // Calculer d'abord le solde réel après déduction des objectifs existants
    const soldeReelBrut = Number(balance || 0);
    const engagementsMensuels = breakdown.reduce((sum, g) => sum + g.monthly, 0);
    const soldeReelApresObjectifs = Math.max(0, soldeReelBrut - engagementsMensuels);
    
    console.log('[DEBUG] Calculs de base:', {
        soldeReelBrut,
        engagementsMensuels,
        soldeReelApresObjectifs,
        breakdown: breakdown.length
    });
    
    let montantDisponible = soldeReelApresObjectifs;
    
    // Calcul de la réserve disponible (totale - déjà affectée)
    const availableReserve = Math.max(0, reserve - Number(reservedAlready || 0));
    let reserveApplied = 0;
    
    // CHOIX UTILISATEUR: Solde réel + Réserve (si demandé)
    if (use_reserve) {
        const requested = Math.max(0, Number(reserve_amount_to_use || 0));
        if (requested > availableReserve) {
            return {
                valid: false,
                message: `Montant de réserve demandé (${requested.toFixed(2)} DH) supérieur à la réserve disponible (${availableReserve.toFixed(2)} DH).`,
                details: { availableReserve, requested },
                reason: 'reserve_exceeds_available'
            };
        }
        reserveApplied = requested;
        montantDisponible += reserveApplied;
    }

    // Budget supplémentaire ponctuel proposé par l'utilisateur en cas d'insuffisance
    const additionalOneShot = Math.max(0, Number(additional_budget || 0));
    if (additionalOneShot > 0) {
        montantDisponible += additionalOneShot;
    }

    const montantObjectif = Math.max(0, Number(target_amount) - Number(current_amount || 0));
    // Soustraire la réserve déjà utilisée du montant restant à épargner
    const montantRestantApresReserve = Math.max(0, montantObjectif - (use_reserve ? reserveApplied : 0));
    const restantAParcourir = montantRestantApresReserve - montantDisponible;

    // NOUVELLE LOGIQUE: On ne bloque plus sur soldeReelApresObjectifs <= 0
    // Les objectifs progressifs sont autorisés si la mensualité est réaliste
    // Cette validation est commentée pour permettre les objectifs à long terme

    // NOUVELLE LOGIQUE: Permettre les objectifs progressifs si la mensualité est réaliste
    // On ne bloque plus ici - on laisse passer pour vérifier la capacité d'épargne mensuelle

    // Si l'objectif est déjà atteignable avec les fonds disponibles
    if (restantAParcourir <= 0) {
        return {
            valid: true,
            message: 'Objectif déjà atteignable avec le solde actuel',
            montantMensuel: 0,
            details: {
                montantObjectif,
                montantDisponible,
                balance,
                availableReserve,
                reserveApplied,
                additionalOneShot,
                soldeReel: balance
            }
        };
    }

    // NOUVELLE LOGIQUE: On ne bloque plus sur le total des objectifs vs solde réel
    // Les objectifs progressifs sont autorisés si la mensualité est réaliste
    // Cette validation est commentée pour permettre les objectifs à long terme

    // VALIDATION DE FAISABILITÉ: Vérifier si la mensualité nécessaire est réaliste
    const moisRestants = calculateMonthsBetween(today, goalDate);
    // Calculer la mensualité nécessaire en fonction du montant restant après déduction de la réserve
    const mensualiteNecessaire = restantAParcourir > 0 ? restantAParcourir / moisRestants : 0;

    // NOUVELLE LOGIQUE: On ne bloque plus sur soldeReelApresObjectifs <= 0 avec objectifs existants
    // Les objectifs progressifs sont autorisés si la mensualité est réaliste
    // Cette validation est commentée pour permettre les objectifs à long terme

    if (mensualiteNecessaire > capaciteEpargne) {
        console.log('[Validation Objectif] BLOQUÉ - mensualité nécessaire > capacité', {
            userId,
            mensualiteNecessaire,
            capaciteEpargne,
            engagements,
            breakdown,
            soldeReelApresObjectifs
        });
        return {
            valid: false,
            message: 'Objectif non atteignable (mensualité trop élevée par rapport à vos revenus et charges). Avez-vous un budget supplémentaire ?',
            montantMensuel: mensualiteNecessaire,
            capaciteEpargne,
            details: {
                revenusTotaux,
                chargesMensuelles,
                capaciteBrute,
                engagements,
                objectifsActifs: breakdown,
                soldeReel: balance,
                soldeReelApresObjectifs: soldeReelApresObjectifs,
                engagementsMensuels,
                reserveDisponible: availableReserve
            },
            reason: 'monthly_payment_exceeds_capacity',
            showBudgetPopup: true, // Indique qu'il faut afficher la popup de budget supplémentaire
            alternatives: {
                reduceCharges: 'Réduire certaines charges',
                extendDeadline: 'Prolonger la date de réalisation de l\'objectif'
            }
        };
    }

    if (tooMany) {
        return {
            valid: false,
            message: 'Vous avez déjà plusieurs objectifs en cours. Veuillez en finaliser avant d\'en ajouter d\'autres',
            reason: 'too_many_active_goals'
        };
    }

    // RÉDUCTION AUTOMATIQUE: Le montant mensuel sera déduit du Solde réel
    const totalMonthlyAfter = engagements + mensualiteNecessaire;
    const result = {
        valid: true,
        message: `Objectif validé ✅ : vous devrez épargner ${mensualiteNecessaire.toFixed(2)} DH par mois`,
        montantMensuel: mensualiteNecessaire,
        details: {
            revenusTotaux,
            chargesMensuelles,
            capaciteBrute,
            engagements,
            objectifsActifs: breakdown,
            balance,
            reserveUtilisee: !!use_reserve,
            reserveApplied,
            availableReserve,
            reservedAlready,
            montantDisponible,
            moisRestants,
            additionalOneShot,
            totalMonthlyAfter,
            soldeReel: balance,
            soldeReelApresObjectifs: soldeReelApresObjectifs,
            engagementsMensuels,
            nouveauSoldeApresObjectif: soldeReelApresObjectifs - mensualiteNecessaire // Nouveau solde après cet objectif
        }
    };
    console.log('[Validation Objectif] OK', result.details);
    return result;
}

module.exports = {
    validateGoalCreation,
    calculateMonthsBetween,
    calculateTotalMonthlyPayments,
    hasTooManyActiveGoals,
    getActiveGoalsMonthlyBreakdown,
    getRealBalance,
    getQuestionnaireSnapshot,
    getReservedInActiveGoals
};
