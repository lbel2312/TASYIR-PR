const db = require('./models/database');

async function updateDatesToCurrent() {
    console.log('🔄 Mise à jour des dates vers les dates actuelles...\n');
    
    try {
        const userId = 2; // BEL Loubna
        
        // 1. D'abord, supprimer les anciennes données générées
        console.log('🗑️ Suppression des anciennes données générées...');
        const deleteQuery = `
            DELETE FROM transactions 
            WHERE utilisateur_id = ? 
            AND description LIKE '%Salaire mensuel%' 
            OR description LIKE '%Dépense %' 
            OR description LIKE '%Travail freelance%' 
            OR description LIKE '%Prime exceptionnelle%'
        `;
        
        await new Promise((resolve, reject) => {
            db.query(deleteQuery, [userId], (err, result) => {
                if (err) {
                    console.error('❌ Erreur suppression:', err);
                    reject(err);
                } else {
                    console.log(`✅ ${result.affectedRows} anciennes transactions supprimées`);
                    resolve(result);
                }
            });
        });
        
        // 2. Générer de nouvelles données avec des dates actuelles
        console.log('\n📅 Génération de nouvelles données avec dates actuelles...');
        
        const currentDate = new Date();
        const currentYear = currentDate.getFullYear();
        const currentMonth = currentDate.getMonth() + 1;
        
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
        
        // Générer les 12 derniers mois à partir d'aujourd'hui
        let totalTransactions = 0;
        let totalIncome = 0;
        let totalExpenses = 0;
        
        for (let monthOffset = 11; monthOffset >= 0; monthOffset--) {
            const targetDate = new Date(currentYear, currentMonth - 1 - monthOffset, 1);
            const year = targetDate.getFullYear();
            const month = targetDate.getMonth() + 1;
            
            console.log(`📊 Génération du mois ${month}/${year}...`);
            
            const startDate = new Date(year, month - 1, 1);
            const endDate = new Date(year, month, 0);
            
            // 1. Salaire principal (1er du mois)
            const salaryDate = new Date(year, month - 1, 1);
            const salaryQuery = `
                INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                VALUES (?, ?, ?, ?, ?, ?)
            `;
            
            await new Promise((resolve, reject) => {
                db.query(salaryQuery, [
                    BASE_DATA.userId,
                    'Salaire mensuel',
                    BASE_DATA.monthlySalary,
                    'income',
                    'salary',
                    salaryDate
                ], (err, result) => {
                    if (err) reject(err);
                    else resolve(result);
                });
            });
            
            totalTransactions++;
            totalIncome += BASE_DATA.monthlySalary;
            
            // 2. Dépenses régulières
            EXPENSE_CATEGORIES.forEach(expense => {
                const amount = getRandomAmount(expense.baseAmount, expense.variation);
                if (amount > 0) {
                    const expenseDate = getRandomDate(startDate, endDate);
                    
                    const expenseQuery = `
                        INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                        VALUES (?, ?, ?, ?, ?, ?)
                    `;
                    
                    new Promise((resolve, reject) => {
                        db.query(expenseQuery, [
                            BASE_DATA.userId,
                            `Dépense ${expense.name}`,
                            amount,
                            'expense',
                            expense.name,
                            expenseDate
                        ], (err, result) => {
                            if (err) reject(err);
                            else resolve(result);
                        });
                    });
                    
                    totalTransactions++;
                    totalExpenses += amount;
                }
            });
            
            // 3. Revenus supplémentaires (probabilité 30%)
            if (Math.random() < 0.3) {
                const freelanceAmount = getRandomAmount(500, 0.6);
                const freelanceDate = getRandomDate(startDate, endDate);
                
                const freelanceQuery = `
                    INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;
                
                await new Promise((resolve, reject) => {
                    db.query(freelanceQuery, [
                        BASE_DATA.userId,
                        'Travail freelance',
                        freelanceAmount,
                        'income',
                        'freelance',
                        freelanceDate
                    ], (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    });
                });
                
                totalTransactions++;
                totalIncome += freelanceAmount;
            }
            
            // 4. Dépenses occasionnelles (probabilité 20%)
            if (Math.random() < 0.2) {
                const occasionalExpenses = [
                    { description: 'Réparation voiture', amount: getRandomAmount(800, 0.5), category: 'transport' },
                    { description: 'Achat vêtements', amount: getRandomAmount(300, 0.4), category: 'shopping' },
                    { description: 'Sortie restaurant', amount: getRandomAmount(150, 0.3), category: 'loisirs' },
                    { description: 'Médecin', amount: getRandomAmount(200, 0.6), category: 'sante' }
                ];
                
                const randomExpense = occasionalExpenses[Math.floor(Math.random() * occasionalExpenses.length)];
                const expenseDate = getRandomDate(startDate, endDate);
                
                const occasionalQuery = `
                    INSERT INTO transactions (utilisateur_id, description, amount, type, category, date)
                    VALUES (?, ?, ?, ?, ?, ?)
                `;
                
                await new Promise((resolve, reject) => {
                    db.query(occasionalQuery, [
                        BASE_DATA.userId,
                        randomExpense.description,
                        randomExpense.amount,
                        'expense',
                        randomExpense.category,
                        expenseDate
                    ], (err, result) => {
                        if (err) reject(err);
                        else resolve(result);
                    });
                });
                
                totalTransactions++;
                totalExpenses += randomExpense.amount;
            }
        }
        
        console.log('\n✅ Mise à jour terminée !');
        console.log(`📊 Nouvelles statistiques:`);
        console.log(`  - Total transactions: ${totalTransactions}`);
        console.log(`  - Total revenus: ${totalIncome.toFixed(2)} DH`);
        console.log(`  - Total dépenses: ${totalExpenses.toFixed(2)} DH`);
        console.log(`  - Solde net: ${(totalIncome - totalExpenses).toFixed(2)} DH`);
        console.log(`  - Période: 12 derniers mois à partir d'aujourd'hui`);
        
        process.exit(0);
        
    } catch (error) {
        console.error('❌ Erreur lors de la mise à jour:', error);
        process.exit(1);
    }
}

updateDatesToCurrent();
