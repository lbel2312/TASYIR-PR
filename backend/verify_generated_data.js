const db = require('./models/database');

async function verifyGeneratedData() {
    console.log('🔍 Vérification des données générées pour BEL Loubna...\n');
    
    try {
        const userId = 2; // BEL Loubna
        
        // 1. Compter toutes les transactions
        console.log('📊 Statistiques des transactions:');
        const countQuery = `
            SELECT 
                type,
                COUNT(*) as count,
                SUM(amount) as total,
                AVG(amount) as average
            FROM transactions 
            WHERE utilisateur_id = ? 
            GROUP BY type
        `;
        
        db.query(countQuery, [userId], (err, results) => {
            if (err) {
                console.error('❌ Erreur:', err);
                return;
            }
            
            console.log('📈 Résultats par type:');
            results.forEach(row => {
                console.log(`  ${row.type}: ${row.count} transactions, Total: ${Number(row.total).toFixed(2)} DH, Moyenne: ${Number(row.average).toFixed(2)} DH`);
            });
            
            // 2. Voir les transactions par mois
            console.log('\n📅 Transactions par mois:');
            const monthlyQuery = `
                SELECT 
                    DATE_FORMAT(date, '%Y-%m') as month,
                    COUNT(*) as count,
                    SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
                    SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
                FROM transactions 
                WHERE utilisateur_id = ? 
                GROUP BY DATE_FORMAT(date, '%Y-%m')
                ORDER BY month
            `;
            
            db.query(monthlyQuery, [userId], (err, monthlyResults) => {
                if (err) {
                    console.error('❌ Erreur:', err);
                    return;
                }
                
                monthlyResults.forEach(row => {
                    const balance = Number(row.income) - Number(row.expense);
                    console.log(`  ${row.month}: ${row.count} transactions, Revenus: ${Number(row.income).toFixed(2)} DH, Dépenses: ${Number(row.expense).toFixed(2)} DH, Solde: ${balance.toFixed(2)} DH`);
                });
                
                // 3. Voir quelques exemples de transactions récentes
                console.log('\n💳 Dernières transactions (exemples):');
                const recentQuery = `
                    SELECT description, amount, type, category, date
                    FROM transactions 
                    WHERE utilisateur_id = ? 
                    ORDER BY date DESC 
                    LIMIT 15
                `;
                
                db.query(recentQuery, [userId], (err, recentResults) => {
                    if (err) {
                        console.error('❌ Erreur:', err);
                        return;
                    }
                    
                    recentResults.forEach(t => {
                        const sign = t.type === 'income' ? '+' : '-';
                        console.log(`  ${t.date.toISOString().split('T')[0]}: ${sign}${t.amount} DH (${t.category}) - ${t.description}`);
                    });
                    
                    // 4. Statistiques globales
                    console.log('\n📊 Statistiques globales:');
                    const globalQuery = `
                        SELECT 
                            COUNT(*) as total_transactions,
                            SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
                            SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
                            MIN(date) as first_transaction,
                            MAX(date) as last_transaction
                        FROM transactions 
                        WHERE utilisateur_id = ?
                    `;
                    
                    db.query(globalQuery, [userId], (err, globalResults) => {
                        if (err) {
                            console.error('❌ Erreur:', err);
                            return;
                        }
                        
                        const stats = globalResults[0];
                        const netBalance = stats.total_income - stats.total_expense;
                        
                        console.log(`  📈 Total transactions: ${stats.total_transactions}`);
                        console.log(`  💰 Total revenus: ${Number(stats.total_income).toFixed(2)} DH`);
                        console.log(`  💸 Total dépenses: ${Number(stats.total_expense).toFixed(2)} DH`);
                        console.log(`  ⚖️  Solde net: ${netBalance.toFixed(2)} DH`);
                        console.log(`  📅 Période: ${stats.first_transaction.toISOString().split('T')[0]} à ${stats.last_transaction.toISOString().split('T')[0]}`);
                        
                        process.exit(0);
                    });
                });
            });
        });
        
    } catch (error) {
        console.error('❌ Erreur générale:', error);
        process.exit(1);
    }
}

verifyGeneratedData();
