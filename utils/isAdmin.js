const authentificateToken = require('./authentificateToken');

module.exports = function isAdmin(req, res, next) {
    authentificateToken(req, res, () => {
        if (!req.user) {
            if (req.path.startsWith('/api/')) return res.status(401).json({ error: "Non connecté" });
            return res.render("index", { user: null });
        }
        
        if (req.user.is_admin != 1) { 
            if (req.path.startsWith('/api/')) return res.status(403).json({ error: "Accès interdit" });
            return res.render("index", { user: req.user });
        }

        next();
    });
};