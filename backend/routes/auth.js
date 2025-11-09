const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
const db = require('../models/database');
const auth = require('../middleware/auth');

// 🔐 Inscription
router.post('/register', async (req, res) => {
    const { nom, prenom, email, mot_de_passe, confirmation_mot_de_passe } = req.body;

    // Validation de l'email
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: 'Format d\'email invalide' });
    }

    // Validation de la confirmation de mot de passe
    if (!confirmation_mot_de_passe || mot_de_passe !== confirmation_mot_de_passe) {
        return res.status(400).json({ message: 'Les mots de passe ne correspondent pas' });
    }

    // Vérifier si l'email existe
    db.query('SELECT * FROM utilisateurs WHERE email = ?', [email], async (err, results) => {
        if (err) return res.status(500).json({ message: err.message });
        if (results.length > 0) return res.status(400).json({ message: "Cet email est déjà utilisé." });

        // Hacher le mot de passe
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(mot_de_passe, salt);

        // Insérer l'utilisateur avec questionnaire_rempli = 0
        const query = `INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, questionnaire_rempli) VALUES (?, ?, ?, ?, ?)`;
        db.query(query, [nom, prenom, email, hashedPassword, 0], (err, result) => {
            if (err) return res.status(500).json({ message: err.message });
            
            // Générer un token JWT pour l'utilisateur nouvellement créé
            const token = jwt.sign(
                { id: result.insertId, email: email },
                JWT_SECRET,
                { expiresIn: '24h' }
            );

            // Retourner le token et les données utilisateur
            res.status(201).json({
                message: "Inscription réussie !",
                token,
                utilisateur: { 
                    id: result.insertId, 
                    nom: nom, 
                    prenom: prenom, 
                    email: email,
                    photo_profil: null,
                    questionnaire_rempli: false
                }
            });
        });
    });
});

// 🔐 Connexion
router.post('/login', (req, res) => {
    const { email, mot_de_passe } = req.body;

    const query = `SELECT * FROM utilisateurs WHERE email = ?`;
    db.query(query, [email], async (err, results) => {
        if (err) return res.status(500).json({ message: err.message });
        if (results.length === 0) return res.status(404).json({ message: "Email ou mot de passe incorrect." });

        const utilisateur = results[0];
        const isMatch = await bcrypt.compare(mot_de_passe, utilisateur.mot_de_passe);
        if (!isMatch) return res.status(400).json({ message: "Email ou mot de passe incorrect." });

        // Générer un token JWT
        const token = jwt.sign(
            { id: utilisateur.id, email: utilisateur.email },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Retourner questionnaire_rempli depuis la table utilisateurs
        res.json({
            token,
            utilisateur: { 
                id: utilisateur.id, 
                nom: utilisateur.nom, 
                prenom: utilisateur.prenom, 
                email: utilisateur.email,
                photo_profil: utilisateur.photo_profil,
                questionnaire_rempli: utilisateur.questionnaire_rempli === 1 || utilisateur.questionnaire_rempli === true
            }
        });
    });
});

// ================== Mises à jour sécurisées ==================

// Obtenir les informations du profil utilisateur
router.get('/profile', auth, (req, res) => {
  const utilisateur_id = req.user.id;
  
  const query = `SELECT id, nom, prenom, email, photo_profil, created_at FROM utilisateurs WHERE id = ?`;
  db.query(query, [utilisateur_id], (err, results) => {
    if (err) return res.status(500).json({ message: err.message });
    if (results.length === 0) return res.status(404).json({ message: 'Utilisateur non trouvé' });
    
    const user = results[0];
    
    // Calculer le pourcentage de complétion du profil
    const completionCriteria = {
      nom: user.nom && user.nom.length >= 2,
      prenom: user.prenom && user.prenom.length >= 2,
      email: user.email && user.email.length > 0,
      photo_profil: user.photo_profil && user.photo_profil.length > 0
    };
    
    const completedCount = Object.values(completionCriteria).filter(Boolean).length;
    const totalCount = Object.keys(completionCriteria).length;
    const completionPercentage = Math.round((completedCount / totalCount) * 100);
    
    res.json({ 
      utilisateur: user,
      profileCompletion: {
        percentage: completionPercentage,
        criteria: completionCriteria
      }
    });
  });
});

// Mettre à jour les informations personnelles
router.put('/profile', auth, (req, res) => {
  const utilisateur_id = req.user.id;
  const { nom, prenom } = req.body;
  
  if (!nom || !prenom) {
    return res.status(400).json({ message: 'Le nom et le prénom sont requis' });
  }
  
  if (nom.length < 2 || prenom.length < 2) {
    return res.status(400).json({ message: 'Le nom et le prénom doivent contenir au moins 2 caractères' });
  }
  
  const query = `UPDATE utilisateurs SET nom = ?, prenom = ? WHERE id = ?`;
  db.query(query, [nom, prenom, utilisateur_id], (err, result) => {
    if (err) return res.status(500).json({ message: err.message });
    
    // Récupérer les données mises à jour depuis la base de données
    const getUpdatedQuery = `SELECT nom, prenom, email, photo_profil FROM utilisateurs WHERE id = ?`;
    db.query(getUpdatedQuery, [utilisateur_id], (getErr, getResults) => {
      if (getErr) return res.status(500).json({ message: getErr.message });
      
      res.json({ 
        message: 'Profil mis à jour avec succès',
        utilisateur: {
          nom: getResults[0].nom,
          prenom: getResults[0].prenom,
          email: getResults[0].email,
          photo_profil: getResults[0].photo_profil
        }
      });
    });
  });
});

// Configuration de multer pour l'upload de fichiers

// Créer le dossier uploads s'il n'existe pas
const uploadDir = 'uploads/profile-photos';
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'profile-' + req.user.id + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Seuls les fichiers JPG, PNG et GIF sont autorisés'));
    }
  }
});

// Mettre à jour la photo de profil
router.put('/profile/photo', auth, (req, res) => {
  upload.single('photo')(req, res, (err) => {
    if (err) {
      console.error('Erreur multer:', err);
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({ message: 'Le fichier est trop volumineux. Taille maximale : 5MB' });
        }
      }
      return res.status(400).json({ message: err.message });
    }
    
    const utilisateur_id = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ message: 'Aucun fichier fourni' });
    }
    
    const photo_url = `/uploads/profile-photos/${req.file.filename}`;
    
    const query = `UPDATE utilisateurs SET photo_profil = ? WHERE id = ?`;
    db.query(query, [photo_url, utilisateur_id], (err, result) => {
      if (err) {
        console.error('Erreur base de données:', err);
        return res.status(500).json({ message: 'Erreur lors de la sauvegarde en base de données' });
      }
      
      res.json({ 
        message: 'Photo de profil mise à jour avec succès',
        photo_url
      });
    });
  });
});

// Supprimer la photo de profil
router.delete('/profile/photo', auth, (req, res) => {
  const utilisateur_id = req.user.id;
  
  // Récupérer l'ancienne photo pour la supprimer du système de fichiers
  const getPhotoQuery = `SELECT photo_profil FROM utilisateurs WHERE id = ?`;
  
  db.query(getPhotoQuery, [utilisateur_id], (err, results) => {
    if (err) {
      console.error('Erreur récupération photo:', err);
      return res.status(500).json({ message: 'Erreur lors de la récupération de la photo' });
    }
    
    if (results.length === 0) {
      return res.status(404).json({ message: 'Utilisateur non trouvé' });
    }
    
    const oldPhotoPath = results[0].photo_profil;
    
    // Supprimer la photo de la base de données
    const deleteQuery = `UPDATE utilisateurs SET photo_profil = NULL WHERE id = ?`;
    
    db.query(deleteQuery, [utilisateur_id], (err, result) => {
      if (err) {
        console.error('Erreur suppression photo BDD:', err);
        return res.status(500).json({ message: 'Erreur lors de la suppression de la photo' });
      }
      
      // Supprimer le fichier physique s'il existe
      if (oldPhotoPath) {
        const fullPath = path.join(__dirname, '..', oldPhotoPath);
        
        fs.unlink(fullPath, (err) => {
          if (err && err.code !== 'ENOENT') {
            // ENOENT = fichier n'existe pas, ce qui est acceptable
            console.error('Erreur suppression fichier:', err);
          }
          // On continue même si la suppression du fichier échoue
        });
      }
      
      res.json({ 
        success: true,
        message: 'Photo de profil supprimée avec succès'
      });
    });
  });
});

// Mettre à jour l'email
router.put('/update-email', auth, (req, res) => {
  const utilisateur_id = req.user.id;
  const { email } = req.body;
  
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Email invalide' });
  }
  // Vérifier unicité
  db.query('SELECT id FROM utilisateurs WHERE email = ? AND id <> ?', [email, utilisateur_id], (err, results) => {
    if (err) return res.status(500).json({ message: err.message });
    if (results.length > 0) return res.status(400).json({ message: 'Cet email est déjà utilisé.' });
    // Mettre à jour
    db.query('UPDATE utilisateurs SET email = ? WHERE id = ?', [email, utilisateur_id], (uErr) => {
      if (uErr) return res.status(500).json({ message: uErr.message });
      return res.json({ message: 'Email mis à jour avec succès', email });
    });
  });
});

// Mettre à jour le mot de passe
router.put('/update-password', auth, async (req, res) => {
  const utilisateur_id = req.user.id;
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password) {
    return res.status(400).json({ message: 'Les champs mot de passe actuel et nouveau sont requis' });
  }
  if (new_password.length < 6) {
    return res.status(400).json({ message: 'Le nouveau mot de passe doit contenir au moins 6 caractères' });
  }
  try {
    db.query('SELECT mot_de_passe FROM utilisateurs WHERE id = ?', [utilisateur_id], async (err, results) => {
      if (err) return res.status(500).json({ message: err.message });
      if (results.length === 0) return res.status(404).json({ message: 'Utilisateur non trouvé' });
      const hash = results[0].mot_de_passe;
      const ok = await bcrypt.compare(current_password, hash);
      if (!ok) return res.status(400).json({ message: 'Mot de passe actuel incorrect' });
      const salt = await bcrypt.genSalt(10);
      const newHash = await bcrypt.hash(new_password, salt);
      db.query('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [newHash, utilisateur_id], (uErr) => {
        if (uErr) return res.status(500).json({ message: uErr.message });
        res.json({ message: 'Mot de passe mis à jour avec succès' });
      });
    });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
});

module.exports = router;