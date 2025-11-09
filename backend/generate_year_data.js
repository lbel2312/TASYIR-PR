const db = require('./models/database');

// Données de base basées sur le questionnaire existant
const BASE_DATA = {
    userId: 2, // BEL Loubna
    monthlySalary: 10000,
    monthlyRent: 1500,
    monthlyFood: 1000,
    monthlyTransport: 150,
    monthlyUtilities: 300, // Électricité + eau + internet
    monthlyHealth: 200,
    monthlyLeisure: 500,
    monthlyOther: 300
};

// Catégories de dépenses réalistes
const EXPENSE_CATEGORIES = [
    { name: 'loyer', baseAmount: BASE_DATA.monthlyRent, variation: 0.05 },
    { name: 'nourriture', baseAmount: BASE_DATA.monthlyFood, variation: 0.15 },
    { name: 'transport', baseAmount: BASE_DATA.monthlyTransport, variation: 0.20 },
    { name: 'utilities', baseAmount: BASE_DATA.monthlyUtilities, variation: 0.10 },
    { name: 'sante', baseAmount: BASE_DATA.monthlyHealth, variation: 0.30 },
    { name: 'loisirs', baseAmount: BASE_DATA.monthlyLeisure, variation: 0.25 },
    { name: 'shopping', baseAmount: 400, variation: 0.40 },
    { name: 'education', baseAmount: 200, variation: 0.50 },
    { name: 'cadeaux', baseAmount: 100, variation: 0.80 }
];

// Catégories de revenus
const INCOME_CATEGORIES = [
    { name: 'salary', baseAmount: BASE_DATA.monthlySalary, variation: 0.02 },
    { name: 'freelance', baseAmount: 500, variation: 0.60 },
    { name: 'bonus', baseAmount: 0, variation: 1.0, probability: 0.3 }
];

function getRandomAmount(baseAmount, variation) {
    const min = baseAmount * (1 - variation);
    const max = baseAmount * (1 + variation);
    return Math.round((Math.random() * (max - min) + min) * 100) / 100;
}

function getRandomDate(startDate, endDate) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const randomTime = start.getTime() + Math.random() * (end.getTime() - start.getTime());
    return new Date(randomTime);
}

function generateMonthlyTransactions(year, month) {
    const transactions = [];
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    
    // 1. Salaire principal (toujours le 1er du mois)
    transactions.push({
        description: 'Salaire mensuel',
        amount: BASE_DATA.monthlySalary,
        type: 'income',
        category: 'salary',
        date: new Date(year, month - 1, 1)
    });
    
    // 2. Revenus supplémentaires (probabilité 30%)
    INCOME_CATEGORIES.forEach(income => {
        if (income.name === 'salary') return; // Déjà traité
        
        if (Math.random() < (income.probability || 0.3)) {
            const amount = getRandomAmount(income.baseAmount, income.variation);
            if (amount > 0) {
                transactions.push({
                    description: income.name === 'freelance' ? 'Travail freelance' : 'Prime exceptionnelle',
                    amount: amount,
                    type: 'income',
                    category: income.name,
                    date: getRandomDate(startDate, endDate)
                });
            }
        }
    });
    
    // 3. Dépenses régulières
    EXPENSE_CATEGORIES.forEach(expense => {
        const amount = getRandomAmount(expense.baseAmount, expense.variation);
        if (amount > 0) {
            transactions.push({
                description: `Dépense ${expense.name}`,
                amount: amount,
                type: 'expense',
                category: expense.name,
                date: getRandomDate(startDate, endDate)
            });
        }
    });
    
    // 4. Dépenses occasionnelles (probabilité 20% par mois)
    if (Math.random() < 0.2) {
        const occasionalExpenses = [
            { description: 'Réparation voiture', amount: getRandomAmount(800, 0.5), category: 'transport' },
            { description: 'Achat vêtements', amount: getRandomAmount(300, 0.4), category: 'shopping' },
            { description: 'Sortie restaurant', amount: getRandomAmount(150, 0.3), category: 'loisirs' },
            { description: 'Médecin', amount: getRandomAmount(200, 0.6), category: 'sante' }
        ];
        
        const randomExpense = occasionalExpenses[Math.floor(Math.random() * occasionalExpenses.length)];
        transactions.push({
            description: randomExpense.description,
            amount: randomExpense.amount,
            type: 'expense',
            category: randomExpense.category,
            date: getRandomDate(startDate, endDate)
        });
    }
    
    return transactions;
}

async function generateYearData() {
    console.log('🚀 Génération des données d\'un an pour BEL Loubna...\n');
    
    try {
        const currentYear = new Date().getFullYear();
        const startYear = currentYear - 1; // Données de l'année dernière
        
        console.log(`📅 Génération des données pour l'année ${startYear}`);
        
        let totalTransactions = 0;
        let totalIncome = 0;
        let totalExpenses = 0;
        
        // Générer les transactions pour chaque mois
        for (let month = 1; month <= 12; month++) {
            console.log(`📊 Génération du mois ${month}/${startYear}...`);
            
            const monthlyTransactions = generateMonthlyTransactions(startYear, month);
            
            // Insérer les transactions dans la base de données
            for (const transaction of monthlyTransactions) {
                const insertQuery = `
                    INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;
                
                await new Promise((resolve, reject) => {
                    db.query(insertQuery, [
                        BASE_DATA.userId,
                        transaction.description,
                        transaction.amount,
                        transaction.type,
                        transaction.category,
                        transaction.date
                    ], (err, result) => {
                        if (err) {
                            console.error(`❌ Erreur insertion transaction:`, err);
                            reject(err);
                        } else {
                            resolve(result);
                        }
                    });
                });
                
                totalTransactions++;
                if (transaction.type === 'income') {
                    totalIncome += transaction.amount;
                } else {
                    totalExpenses += transaction.amount;
                }
            }
        }
        
        console.log('\n✅ Génération terminée !');
        console.log(`📊 Statistiques:`);
        console.log(`  - Total transactions: ${totalTransactions}`);
        console.log(`  - Total revenus: ${totalIncome.toFixed(2)} DH`);
        console.log(`  - Total dépenses: ${totalExpenses.toFixed(2)} DH`);
        console.log(`  - Solde net: ${(totalIncome - totalExpenses).toFixed(2)} DH`);
        console.log(`  - Moyenne mensuelle revenus: ${(totalIncome / 12).toFixed(2)} DH`);
        console.log(`  - Moyenne mensuelle dépenses: ${(totalExpenses / 12).toFixed(2)} DH`);
        
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Erreur lors de la génération:', error);
        process.exit(1);
    }
}

generateYearData();
