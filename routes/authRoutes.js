const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const UAParser = require('ua-parser-js');
const jwt = require('jsonwebtoken');
const { executeQuery } = require('../utils/dbconnect');
const authentificateToken = require('../utils/authentificateToken');
const sendWelcomeEmail = require('../utils/emails/sendWelcomeEmail');
const sendPasswordResetEmail = require('../utils/emails/sendPasswordResetEmail');

const CONSTANTS = {
  RESET_EXPIRY: 15 * 60 * 1000,
  RESEND_COOLDOWN: 60 * 1000,
  MIN_PASS_LENGTH: 8,
  COOKIE_OPTS: { 
    httpOnly: true, 
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'Strict'
  },
  TOKEN_EXP: { ACCESS: '15m', REFRESH_SHORT: '1d', REFRESH_LONG: '180d' }
};

const utils = {
  generateId: () => Array.from(crypto.randomBytes(8), b => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'[b % 62]).join(''),
  getPublicIP: (req) => (req.ip.replace(/^::ffff:/, '') === '::1' ? '127.0.0.1' : req.ip.replace(/^::ffff:/, '')),
  getUserAgent: (req) => {
    const { os, browser, device } = new UAParser(req.headers['user-agent']).getResult();
    return { os: os.name || 'inconnu', browser: browser.name || 'inconnu', deviceType: device.type || 'ordinateur' };
  },
  validate: {
    email: (email) => /^\S+@\S+\.\S+$/.test(email),
    phone: (phone) => /^\+?\d{10,15}$/.test(phone),
    password: (pw) => pw && pw.length >= CONSTANTS.MIN_PASS_LENGTH,
    postal: (code) => /^[0-9]{5}$/.test(code)
  }
};

const setAuthCookies = (res, payload, remember = false) => {
  const refreshExp = remember ? CONSTANTS.TOKEN_EXP.REFRESH_LONG : CONSTANTS.TOKEN_EXP.REFRESH_SHORT;
  const maxAgeRefresh = remember ? 180 * 24 * 3600000 : 24 * 3600000;
  
  const accessToken = jwt.sign(payload, process.env.JWT_ACCESS_TOKEN, { expiresIn: CONSTANTS.TOKEN_EXP.ACCESS });
  const refreshToken = jwt.sign(payload, process.env.JWT_REFRESH_TOKEN, { expiresIn: refreshExp });

  res.cookie('access_token', accessToken, { ...CONSTANTS.COOKIE_OPTS, maxAge: 15 * 60 * 1000 });
  res.cookie('refresh_token', refreshToken, { ...CONSTANTS.COOKIE_OPTS, maxAge: maxAgeRefresh });
};

const insertConnection = async (userId, req) => {
  try {
    const ip = utils.getPublicIP(req);
    const ua = utils.getUserAgent(req);
    await executeQuery(
      'INSERT INTO connections (user_id, ip_public, os, browser, device_type) VALUES (?, ?, ?, ?, ?)',
      [userId, ip, ua.os, ua.browser, ua.deviceType]
    );
    return ip;
  } catch (err) {
    console.error('Log connection error:', err);
    return null;
  }
};

router.get('/forgot-password', authentificateToken, (req, res) => res.render('forgot-password'));

router.get('/reset-password', async (req, res) => {
  const { token } = req.query;
  if (!token || typeof token !== 'string') return res.redirect('/');

  try {
    const [reset] = await executeQuery('SELECT created_at FROM password_resets WHERE token = ?', [token]);
    
    if (!reset || (new Date(reset.created_at).getTime() < Date.now() - CONSTANTS.RESET_EXPIRY)) {
      if (reset) await executeQuery('DELETE FROM password_resets WHERE token = ?', [token]);
      return res.redirect('/');
    }

    res.render('index', { user: null, resetToken: token });
  } catch (err) {
    console.error('GET /reset-password error:', err);
    res.redirect('/');
  }
});

router.post('/register-api', async (req, res) => {
  const { last_name, first_name, phone, birthday, email, password, reservation, postal_code, city } = req.body;

  if (!last_name || !first_name || !email || !password || !phone) return res.status(400).json({ message: 'Champs obligatoires manquants.' });
  if (!utils.validate.password(password)) return res.status(400).json({ message: `Mot de passe trop court (${CONSTANTS.MIN_PASS_LENGTH} min).` });
  if (!utils.validate.email(email)) return res.status(400).json({ message: 'Email invalide.' });
  if (postal_code && !utils.validate.postal(postal_code)) return res.status(400).json({ message: 'Code postal invalide.' });
  if (phone && !utils.validate.phone(phone)) return res.status(400).json({ message: 'Téléphone invalide.' });

  try {
    const id = utils.generateId();
    const passwordHash = await bcrypt.hash(password, 10);
    
    await executeQuery(
      'INSERT INTO users (id, last_name, first_name, phone, birthday, email, password, postal_code, city) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, last_name, first_name, phone, birthday || null, email, passwordHash, postal_code || null, city || null]
    );

    Promise.all([
      insertConnection(id, req),
      sendWelcomeEmail(email, first_name, last_name) 
    ]).catch(err => console.error('Background tasks error:', err));

    setAuthCookies(res, { id });
    res.status(200).json({ message: 'Utilisateur créé.'});

  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(400).json({ message: 'Email déjà utilisé.' });
    console.error('Register error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.post('/login-api', async (req, res) => {
  const { email, password, remember_me, reservation } = req.body;

  if (!email || !password) return res.status(400).json({ message: 'Champs requis.' });
  if (!utils.validate.email(email)) return res.status(400).json({ message: 'Email invalide.' });

  try {
    const [user] = await executeQuery('SELECT id, password FROM users WHERE email = ?', [email]);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Identifiants invalides.' });
    }

    const publicIP = await insertConnection(user.id, req);
    setAuthCookies(res, { id: user.id, ip_public: publicIP }, remember_me);

    res.status(200).json({ message: 'Connexion réussie.'});
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Erreur connexion.' });
  }
});

router.post('/forgot-password-api', async (req, res) => {
  const { email } = req.body;
  if (!email || !utils.validate.email(email)) return res.status(400).json({ message: 'Email invalide.' });

  try {
    const [user] = await executeQuery('SELECT id FROM users WHERE email = ?', [email]);
    if (!user) return res.status(404).json({ message: 'Compte introuvable.' });

    const [lastReset] = await executeQuery('SELECT created_at FROM password_resets WHERE user_id = ? ORDER BY created_at DESC LIMIT 1', [user.id]);

    if (lastReset) {
      const timeDiff = Date.now() - new Date(lastReset.created_at).getTime();
      if (timeDiff < CONSTANTS.RESEND_COOLDOWN) {
        return res.status(429).json({ message: `Veuillez patienter ${Math.ceil((CONSTANTS.RESEND_COOLDOWN - timeDiff) / 1000)}s.` });
      }
    }

    const token = crypto.randomBytes(16).toString('hex');
    await executeQuery(
      'INSERT INTO password_resets (user_id, token, created_at) VALUES (?, ?, NOW()) ON DUPLICATE KEY UPDATE token = VALUES(token), created_at = NOW()',
      [user.id, token]
    );

    await sendPasswordResetEmail(email, token, req.get('origin')); 
    res.status(200).json({ message: 'Lien envoyé.' });

  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.post('/reset-password', async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !utils.validate.password(newPassword)) return res.status(400).json({ message: 'Données invalides.' });

  try {
    const [resetData] = await executeQuery('SELECT user_id, created_at FROM password_resets WHERE token = ?', [token]);
    
    if (!resetData) return res.status(400).json({ message: 'Lien invalide.' });
    if (new Date(resetData.created_at).getTime() < Date.now() - CONSTANTS.RESET_EXPIRY) {
      await executeQuery('DELETE FROM password_resets WHERE token = ?', [token]);
      return res.status(400).json({ message: 'Lien expiré.' });
    }

    const hashed = await bcrypt.hash(newPassword, 10);
    await Promise.all([
      executeQuery('UPDATE users SET password = ? WHERE id = ?', [hashed, resetData.user_id]),
      executeQuery('DELETE FROM password_resets WHERE user_id = ?', [resetData.user_id])
    ]);

    res.status(200).json({ message: 'Mot de passe mis à jour.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/verif-session', async (req, res) => {
  const token = req.cookies?.refresh_token;
  if (!token) return res.status(401).json({ valid: false, message: 'Token manquant.' });

  try {
    const { id } = jwt.verify(token, process.env.JWT_REFRESH_TOKEN);
    const [user] = await executeQuery('SELECT id FROM users WHERE id = ?', [id]);
    
    if (!user) throw new Error('User not found');
    res.status(200).json({ valid: true, user });
  } catch (error) {
    res.status(401).json({ valid: false, message: 'Session invalide.' });
  }
});

router.post('/check-email', async (req, res) => {
  const { email } = req.body;
  
  if (!email || !utils.validate.email(email)) {
    return res.status(400).json({ message: 'Email invalide.' });
  }

  try {
    const [user] = await executeQuery('SELECT id FROM users WHERE email = ?', [email]);
    res.status(200).json({ exists: !!user });
  } catch (error) {
    console.error('Check email error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/logout', (req, res) => {
  res.clearCookie('access_token', CONSTANTS.COOKIE_OPTS);
  res.clearCookie('refresh_token', CONSTANTS.COOKIE_OPTS);
  res.redirect('/');
});

module.exports = router;