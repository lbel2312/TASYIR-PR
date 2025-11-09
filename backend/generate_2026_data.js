const db = require('./models/database');

async function generate2026Data() {
    console.log('🚀 Génération des données pour l\'année 2026 (03/10/2025 → 03/10/2026)...\n');
    
    try {
        const userId = 2; // BEL Loubna
        
        // Dates de début et fin
        const startDate = new Date('2025-10-03'); // Aujourd'hui
        const endDate = new Date('2026-10-03');   // Un an à partir d'aujourd'hui
        
        console.log(`📅 Période: ${startDate.toISOString().split('T')[0]} → ${endDate.toISOString().split('T')[0]}`);
        
        // Données de base
        const BASE_DATA = {
            userId: 2,
            monthlySalary: 10000,
            monthlyRent: 1500,
            monthlyFood: 1000,
            monthlyTransport: 150,
            monthlyUtilities: 300,
            monthlyHealth: 200,
            monthlyLeisure: 500,
            monthlyOther: 300
        };
        
        // Catégories de dépenses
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
            { name: 'freelance', baseAmount: 500, variation: 0.60, probability: 0.3 },
            { name: 'bonus', baseAmount: 0, variation: 1.0, probability: 0.2 },
            { name: 'investissement', baseAmount: 200, variation: 0.8, probability: 0.1 }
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
            
            // 1. Salaire principal (1er du mois)
            transactions.push({
                description: 'Salaire mensuel',
                amount: BASE_DATA.monthlySalary,
                type: 'income',
                category: 'salary',
                date: new Date(year, month - 1, 1)
            });
            
            // 2. Revenus supplémentaires
            INCOME_CATEGORIES.forEach(income => {
                if (Math.random() < income.probability) {
                    const amount = getRandomAmount(income.baseAmount, income.variation);
                    if (amount > 0) {
                        transactions.push({
                            description: income.name === 'freelance' ? 'Travail freelance' : 
                                       income.name === 'bonus' ? 'Prime exceptionnelle' : 'Rendement investissement',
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
            
            // 4. Dépenses occasionnelles (probabilité 25%)
            if (Math.random() < 0.25) {
                const occasionalExpenses = [
                    { description: 'Réparation voiture', amount: getRandomAmount(800, 0.5), category: 'transport' },
                    { description: 'Achat vêtements', amount: getRandomAmount(300, 0.4), category: 'shopping' },
                    { description: 'Sortie restaurant', amount: getRandomAmount(150, 0.3), category: 'loisirs' },
                    { description: 'Médecin', amount: getRandomAmount(200, 0.6), category: 'sante' },
                    { description: 'Vacances', amount: getRandomAmount(2000, 0.4), category: 'loisirs' },
                    { description: 'Équipement électronique', amount: getRandomAmount(1500, 0.3), category: 'shopping' }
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
        
        let totalTransactions = 0;
        let totalIncome = 0;
        let totalExpenses = 0;
        
        // Générer les transactions pour chaque mois de 2025-10 à 2026-10
        const months = [
            { year: 2025, month: 10 }, // Octobre 2025
            { year: 2025, month: 11 }, // Novembre 2025
            { year: 2025, month: 12 }, // Décembre 2025
            { year: 2026, month: 1 },  // Janvier 2026
            { year: 2026, month: 2 },  // Février 2026
            { year: 2026, month: 3 },  // Mars 2026
            { year: 2026, month: 4 },  // Avril 2026
            { year: 2026, month: 5 },  // Mai 2026
            { year: 2026, month: 6 },  // Juin 2026
            { year: 2026, month: 7 },  // Juillet 2026
            { year: 2026, month: 8 },  // Août 2026
            { year: 2026, month: 9 },  // Septembre 2026
            { year: 2026, month: 10 }  // Octobre 2026
        ];
        
        for (const { year, month } of months) {
            console.log(`📊 Génération du mois ${month}/${year}...`);
            
            const monthlyTransactions = generateMonthlyTransactions(year, month);
            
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
        
        console.log('\n✅ Génération 2026 terminée !');
        console.log(`📊 Statistiques:`);
        console.log(`  - Total transactions: ${totalTransactions}`);
        console.log(`  - Total revenus: ${totalIncome.toFixed(2)} DH`);
        console.log(`  - Total dépenses: ${totalExpenses.toFixed(2)} DH`);
        console.log(`  - Solde net: ${(totalIncome - totalExpenses).toFixed(2)} DH`);
        console.log(`  - Moyenne mensuelle revenus: ${(totalIncome / 13).toFixed(2)} DH`);
        console.log(`  - Moyenne mensuelle dépenses: ${(totalExpenses / 13).toFixed(2)} DH`);
        console.log(`  - Période: 03/10/2025 → 03/10/2026`);
        
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Erreur lors de la génération:', error);
        process.exit(1);
    }
}

generate2026Data();
