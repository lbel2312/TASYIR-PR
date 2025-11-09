const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
// Log simple des requêtes entrantes
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
  next();
});
app.use(bodyParser.json());

// Servir les fichiers statiques (photos de profil)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Connexion à MySQL centralisée
const db = require('./models/database');
const { initDatabase } = require('./models/init');
initDatabase(db).then(() => console.log('🗄️  Schéma DB vérifié.'));

// Middleware d'authentification
const auth = require('./middleware/auth');

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/questionnaire', require('./routes/questionnaire'));
app.use('/api/questionnaire-overview', require('./routes/questionnaire_overview'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/goals', require('./routes/goals'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/finance', require('./routes/openai'));
app.use('/api/gpt', require('./routes/gpt'));
app.use('/api/chatbot', require('./routes/chat'));


// Route racine pour tester le backend
app.get('/', (req, res) => {
    res.send("Bienvenue sur le backend !");
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Serveur démarré sur http://localhost:${PORT}`);
});