const db = require('./models/database');

async function checkTableStructure() {
    console.log('🔍 Vérification de la structure des tables...\n');
    
    try {
        // 1. Vérifier la structure de la table transactions
        console.log('📊 Structure de la table TRANSACTIONS:');
        const transactionsStructure = `
            DESCRIBE transactions
        `;
        
        db.query(transactionsStructure, (err, results) => {
            if (err) {
                console.error('❌ Erreur:', err);
                return;
            }
            
            console.log('Colonnes de la table transactions:');
            results.forEach(col => {
                console.log(`  - ${col.Field}: ${col.Type} ${col.Null === 'NO' ? '(NOT NULL)' : '(NULL)'} ${col.Key ? `[${col.Key}]` : ''}`);
            });
            
            // 2. Vérifier les données récentes dans transactions
            console.log('\n💳 Dernières transactions ajoutées:');
            const recentTransactions = `
                SELECT id, description, amount, type, category, date, created_at
                FROM transactions 
                WHERE utilisateur_id = 2 
                ORDER BY created_at DESC 
                LIMIT 10
            `;
            
            db.query(recentTransactions, (err, transactions) => {
                if (err) {
                    console.error('❌ Erreur:', err);
                    return;
                }
                
                console.log('📈 Exemples de transactions générées:');
                transactions.forEach(t => {
                    const sign = t.type === 'income' ? '+' : '-';
                    console.log(`  ID ${t.id}: ${sign}${t.amount} DH (${t.category}) - ${t.description} - ${t.date.toISOString().split('T')[0]}`);
                });
                
                // 3. Vérifier le nombre total de transactions
                console.log('\n📊 Statistiques de la table transactions:');
                const countQuery = `
                    SELECT 
                        COUNT(*) as total,
                        COUNT(CASE WHEN type = 'income' THEN 1 END) as income_count,
                        COUNT(CASE WHEN type = 'expense' THEN 1 END) as expense_count,
                        MIN(date) as earliest_date,
                        MAX(date) as latest_date
                    FROM transactions 
                    WHERE utilisateur_id = 2
                `;
                
                db.query(countQuery, (err, stats) => {
                    if (err) {
                        console.error('❌ Erreur:', err);
                        return;
                    }
                    
                    const stat = stats[0];
                    console.log(`  📈 Total transactions: ${stat.total}`);
                    console.log(`  💰 Revenus: ${stat.income_count} transactions`);
                    console.log(`  💸 Dépenses: ${stat.expense_count} transactions`);
                    console.log(`  📅 Période: ${stat.earliest_date.toISOString().split('T')[0]} à ${stat.latest_date.toISOString().split('T')[0]}`);
                    
                    // 4. Vérifier les autres tables
                    console.log('\n🗂️ Autres tables de la base de données:');
                    const showTables = `SHOW TABLES`;
                    
                    db.query(showTables, (err, tables) => {
                        if (err) {
                            console.error('❌ Erreur:', err);
                            return;
                        }
                        
                        console.log('Tables disponibles:');
                        tables.forEach(table => {
                            const tableName = Object.values(table)[0];
                            console.log(`  - ${tableName}`);
                        });
                        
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

checkTableStructure();
