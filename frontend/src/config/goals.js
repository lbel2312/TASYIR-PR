// Configuration des objectifs par défaut et suggestions
export const defaultGoals = [];

export const goalSuggestions = [
  {
    title: 'Fonds d\'urgence',
    description: 'Constituer une réserve équivalente à 6 mois de revenus',
    details: '20 000 MAD',
    duration: '12 mois',
    monthly: '1 667 MAD/mois',
    action: 'create_goal',
    category: 'emergency'
  },
  {
    title: 'Vacances en famille',
    description: 'Profiter de vacances mémorables sans impacter le budget',
    details: '15 000 MAD',
    duration: '6 mois',
    monthly: '2 500 MAD/mois',
    action: 'create_goal',
    category: 'leisure'
  },
  {
    title: 'Portefeuille d\'investissement',
    description: 'Diversifier vos placements pour optimiser vos rendements',
    details: '50 000 MAD',
    duration: '24 mois',
    monthly: '2 083 MAD/mois',
    action: 'create_goal',
    category: 'investment'
  },
  {
    title: 'Acompte immobilier',
    description: 'Préparer l\'achat de votre première propriété',
    details: '200 000 MAD',
    duration: '36 mois',
    monthly: '5 556 MAD/mois',
    action: 'create_goal',
    category: 'property'
  }
];

export const getGoalSuggestionsByIncome = (monthlyIncome) => {
  if (monthlyIncome < 8000) {
    return goalSuggestions.filter(goal => goal.category === 'emergency');
  } else if (monthlyIncome < 15000) {
    return goalSuggestions.filter(goal => ['emergency', 'leisure'].includes(goal.category));
  } else if (monthlyIncome < 25000) {
    return goalSuggestions.filter(goal => ['emergency', 'leisure', 'investment'].includes(goal.category));
  } else {
    return goalSuggestions;
  }
};
