require("dotenv").config();
const express = require("express");
const path = require("path");
const cookieParser = require('cookie-parser');
const app = express();
const refreshTokenIfNeeded = require('./utils/refreshTokenIfNeeded');

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());
app.use(refreshTokenIfNeeded)

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.set('trust proxy', true);

const dashboardRoutes = require("./routes/dashboardRoutes.js");
app.use("/", dashboardRoutes);

const indexRoutes = require("./routes/indexRoutes.js");
app.use("/", indexRoutes);

const authRoutes = require("./routes/authRoutes.js");
app.use("/", authRoutes);

const reservationRoutes = require("./routes/reservationRoutes.js");
app.use("/", reservationRoutes);


const PORT = process.env.PORT;
app.listen(PORT, () => {
    console.log(`🚀 Serveur lancé sur le port ${PORT}`);
});
