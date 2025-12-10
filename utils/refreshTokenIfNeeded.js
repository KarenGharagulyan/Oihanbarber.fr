const jwt = require("jsonwebtoken");
const { executeQuery } = require("../utils/dbconnect");

const getIP = (req) => {
  const rawIp = req.ip || req.headers?.['x-forwarded-for']?.split(',')[0] || req.connection?.remoteAddress || req.socket?.remoteAddress || '';
  if (!rawIp) return '';
  let ip = rawIp.replace(/^::ffff:/, '');
  if (ip === '::1') {
    ip = '127.0.0.1';
  }
  return ip;
};

const regenerateTokens = async (user, res) => {
  try {
    const payload = { id: user.id, email: user.email, ip_public: user.ip_public };
    const access_token = jwt.sign(payload, process.env.JWT_ACCESS_TOKEN, { expiresIn: '15min' });
    const new_refresh_token = jwt.sign(payload, process.env.JWT_REFRESH_TOKEN, {
      expiresIn: user.remember_me ? '180d' : '1d'
    });

    res.cookie('access_token', access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 900000, // 15 minutes
      sameSite: 'Strict'
    });

    res.cookie('refresh_token', new_refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: user.remember_me ? 15778800000 : 86400000, // 180 jours ou 1 jour
      sameSite: 'Strict'
    });

    return { success: true };
  } catch (err) {
    console.error("Erreur lors de la régénération des tokens:", err);
    throw err;
  }
};

const refreshTokenIfNeeded = async (req, res, next) => {
  const access_token = req.cookies?.access_token;
  const refresh_token = req.cookies?.refresh_token;
  const current_ip = getIP(req);

  // Si aucun refresh_token, on passe
  if (!refresh_token) {
    req.user = null;
    return next();
  }

  // Vérification des tokens
  let verifyRefreshToken, verifyAccessToken;
  try {
    verifyRefreshToken = jwt.verify(refresh_token, process.env.JWT_REFRESH_TOKEN);
  } catch (err) {
    verifyRefreshToken = null;
  }

  try {
    verifyAccessToken = jwt.verify(access_token, process.env.JWT_ACCESS_TOKEN);
  } catch (err) {
    verifyAccessToken = null;
  }

  // Si le refresh_token est invalide, on nettoie les cookies
  if (!verifyRefreshToken) {
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    req.user = null;
    return next();
  }

  // Récupération de l'utilisateur et vérification de l'IP
  try {
    const userResults = await executeQuery(
      `SELECT u.*, c.ip_public
       FROM users u
       LEFT JOIN (SELECT DISTINCT ip_public, user_id FROM connections) c ON u.id = c.user_id
       WHERE u.id = ?`,
      [verifyRefreshToken.id]
    );

    if (!userResults || userResults.length === 0) {
      res.clearCookie("access_token");
      res.clearCookie("refresh_token");
      req.user = null;
      return next();
    }

    const user = userResults[0];
    const userIps = userResults.map(row => row.ip_public).filter(ip => ip !== null);

    // Vérification de l'IP
    if (!userIps.includes(current_ip)) {
      res.clearCookie("access_token");
      res.clearCookie("refresh_token");
      return res.redirect("/#login");
    }

    // Si l'access_token est expiré mais que le refresh_token est valide, on régénère
    if (!verifyAccessToken && verifyRefreshToken) {
      await regenerateTokens(user, res);
    }

    req.user = user;
    return next();
  } catch (err) {
    console.error("Erreur lors de la vérification de l'utilisateur ou de l'IP :", err);
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    req.user = null;
    return next();
  }
};

module.exports = refreshTokenIfNeeded;
