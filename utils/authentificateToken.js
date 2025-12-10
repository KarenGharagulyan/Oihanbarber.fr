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

const authentificateToken = async (req, res, next) => {
  const access_token = req.cookies?.access_token;
  const refresh_token = req.cookies?.refresh_token;
  const current_ip = getIP(req);

  // Si aucun refresh_token, redirection vers la page de login
  if (!refresh_token) {
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    return res.redirect("/#login");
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

  // Si le refresh_token est invalide, redirection vers la page de login
  if (!verifyRefreshToken) {
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    return res.redirect("/#login");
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
      return res.redirect("/#login");
    }

    const user = userResults[0];
    const userIps = userResults.map(row => row.ip_public).filter(ip => ip !== null);

    // Vérification de l'IP
    if (!userIps.includes(current_ip)) {
      res.clearCookie("access_token");
      res.clearCookie("refresh_token");
      return res.redirect("/#login");
    }

    // Si tout est valide, on attache l'utilisateur à la requête
    req.user = user;
    return next();
  } catch (err) {
    console.error("Erreur lors de la vérification de l'utilisateur ou de l'IP :", err);
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
    return res.redirect("/#login");
  }
};

module.exports = authentificateToken;