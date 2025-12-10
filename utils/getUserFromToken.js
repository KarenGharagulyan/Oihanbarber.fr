const jwt = require("jsonwebtoken");
const { executeQuery } = require("../utils/dbconnect");

async function getUserFromToken(req) {
    const token = req.cookies?.refresh_token;
    if (!token) return null;

    try {
        const decoded = jwt.verify(token, process.env.JWT_REFRESH_TOKEN);
        if (!decoded?.id) return null;
        const [user] = await executeQuery(`SELECT * FROM users WHERE id = ?`,[decoded.id]);
        return user || null;
    } catch (error) {
        console.error("Token invalid:", error);
        return null;
    }
}

module.exports = getUserFromToken;
