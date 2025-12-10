const express = require("express");
const router = express.Router();
const { executeQuery } = require('../utils/dbconnect');

router.get('/', (req, res) => {
  res.render('index', { user: req.user || null });
});

module.exports = router;