const express = require("express");
const router = express.Router();
const { executeQuery } = require('../utils/dbconnect');
const isAdmin = require('../utils/isAdmin');
const authentificateToken = require('../utils/authentificateToken');
const { sendTwoWeekReminders } = require('../utils/scheduledJobs');
const { getLoyaltyStatus, awardPoints, redeemReward, getLoyaltyHistory, processCompletedReservation } = require('../utils/loyaltySystem');

router.get("/account", authentificateToken, (req, res) => {
    res.render("dashboard", { isAdmin: req.user && req.user.is_admin === 1 });
});

async function getPrestationNames(reservation) {
    const prestationsQuery = "SELECT id, name FROM prestations";
    const prestations = await executeQuery(prestationsQuery);

    const prestationMap = {};
    prestations.forEach(prestation => {
        prestationMap[prestation.id] = prestation.name;
    });

    const result = { ...reservation };

    if (reservation.service && prestationMap[reservation.service]) {
        result.service_name = prestationMap[reservation.service];
    }

    if (reservation.coupe_service && prestationMap[reservation.coupe_service]) {
        result.coupe_service_name = prestationMap[reservation.coupe_service];
    }

    if (reservation.barbe_service && prestationMap[reservation.barbe_service]) {
        result.barbe_service_name = prestationMap[reservation.barbe_service];
    }

    if (reservation.design_service && prestationMap[reservation.design_service]) {
        result.design_service_name = prestationMap[reservation.design_service];
    }

    if (reservation.suplement_lastmeet && prestationMap[reservation.suplement_lastmeet]) {
        result.suplement_lastmeet_name = prestationMap[reservation.suplement_lastmeet];
    }

    if (reservation.suplement_barbe && prestationMap[reservation.suplement_barbe]) {
        result.suplement_barbe_name = prestationMap[reservation.suplement_barbe];
    }

    if (reservation.suplement_design && prestationMap[reservation.suplement_design]) {
        result.suplement_design_name = prestationMap[reservation.suplement_design];
    }

    if (reservation.suplement_rasage && prestationMap[reservation.suplement_rasage]) {
        result.suplement_rasage_name = prestationMap[reservation.suplement_rasage];
    }

    return result;
}

async function getUserIndicators(userId) {
    try {
        const debtsQuery = "SELECT * FROM user_debts WHERE user_id = ?";
        const debts = await executeQuery(debtsQuery, [userId]);

        const notesQuery = "SELECT * FROM user_notes WHERE user_id = ?";
        const notes = await executeQuery(notesQuery, [userId]);

        const adjustmentsQuery = "SELECT * FROM user_time_adjustments WHERE user_id = ?";
        const adjustments = await executeQuery(adjustmentsQuery, [userId]);

        return {
            hasDebt: debts.length > 0,
            hasNote: notes.length > 0,
            hasAdjustment: adjustments.length > 0,
        };
    } catch (error) {
        console.error("Erreur lors de la récupération des indicateurs depuis la DB :", error);
        return { hasDebt: false, hasNote: false, hasAdjustment: false };
    }
}

router.get('/api/reservations-day', isAdmin, async (req, res) => {
    const { date } = req.query;
    if (!date) {
        return res.status(400).json({ error: "La date est requise." });
    }
    try {
        const query = `
            SELECT
                r.id, r.user_id, r.service, r.coupe_service, r.barbe_service, r.design_service,
                r.suplement_lastmeet, r.suplement_barbe, r.suplement_design, r.suplement_rasage,
                r.details_coupe_degrade_level, r.details_coupe_hair_color, r.details_coupe_épaisseur,
                r.details_barbe_type, r.details_barbe_trous,
                r.meet_date,
                TIME_FORMAT(r.meet_hour, '%H:%i') AS meet_hour,
                r.total_minutes, r.total_price, r.is_canceled, r.created_at,
                u.first_name, u.last_name, u.phone, u.birthday, u.created_at AS user_created_at,
                (
                    SELECT COUNT(*)
                    FROM reservations
                    WHERE user_id = r.user_id
                ) AS total_reservations
            FROM reservations r
            JOIN users u ON r.user_id = u.id
            WHERE r.meet_date = ?
            AND r.is_canceled = 0
            ORDER BY r.meet_hour;
        `;
        const reservations = await executeQuery(query, [date]);
        const formattedReservations = await Promise.all(
            reservations.map(async (row) => {
                const reservationWithNames = await getPrestationNames(row);
                const indicators = await getUserIndicators(row.user_id); 
                return {
                    id: row.id,
                    user_id: row.user_id,
                    first_name: row.first_name,
                    last_name: row.last_name,
                    phone: row.phone,
                    birthday: row.birthday,
                    meet_date: row.meet_date,
                    meet_hour: row.meet_hour ? row.meet_hour.slice(0, 5) : null,
                    total_minutes: row.total_minutes,
                    total_price: row.total_price,
                    service: row.service,
                    service_name: reservationWithNames.service_name,
                    coupe_service: row.coupe_service,
                    coupe_service_name: reservationWithNames.coupe_service_name,
                    barbe_service: row.barbe_service,
                    barbe_service_name: reservationWithNames.barbe_service_name,
                    design_service: row.design_service,
                    design_service_name: reservationWithNames.design_service_name,
                    suplement_lastmeet: row.suplement_lastmeet,
                    suplement_lastmeet_name: reservationWithNames.suplement_lastmeet_name,
                    supplement_service: row.suplement_rasage ? "Rasage de près" : null,
                    suplement_rasage_name: reservationWithNames.suplement_rasage_name,
                    details_coupe_degrade_level: row.details_coupe_degrade_level,
                    details_coupe_hair_color: row.details_coupe_hair_color,
                    details_coupe_épaisseur: row.details_coupe_épaisseur,
                    details_barbe_type: row.details_barbe_type,
                    details_barbe_trous: row.details_barbe_trous,
                    is_canceled: row.is_canceled,
                    user_created_at: row.user_created_at,
                    reservation_created_at: row.created_at,
                    total_reservations: row.total_reservations,
                    indicators,
                };
            })
        );
        res.json(formattedReservations);
    } catch (error) {
        console.error("Erreur lors de la récupération des réservations :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/opening-hour-day', isAdmin, async (req, res) => {
    const { day } = req.query;
    if (day === undefined) {
        return res.status(400).json({ error: "Le jour de la semaine est requis." });
    }
    try {
        const query = "SELECT start_time, end_time FROM opening_hours WHERE day_of_week = ? AND active = 1";
        const hours = await executeQuery(query, [day]);
        if (hours.length === 0) {
            return res.json({ open: false });
        }
        res.json({
            open: true,
            start_time: hours[0].start_time,
            end_time: hours[0].end_time
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des horaires :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/adjust-time', isAdmin, async (req, res) => {
    const { user_id, adjustment_minutes, reason } = req.body;
    if (!user_id || adjustment_minutes === undefined) {
        return res.status(400).json({ error: "user_id et adjustment_minutes sont requis." });
    }
    try {
        const checkUserQuery = `SELECT id FROM users WHERE id = ?`;
        const userExists = await executeQuery(checkUserQuery, [user_id]);
        if (userExists.length === 0) {
            return res.status(400).json({ error: "L'utilisateur spécifié n'existe pas." });
        }
        const insertQuery = `
            INSERT INTO user_time_adjustments (user_id, adjustment_minutes, reason)
            VALUES (?, ?, ?)
        `;
        await executeQuery(insertQuery, [user_id, adjustment_minutes, reason]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/get-adjustments', isAdmin, async (req, res) => {
    const { user_id } = req.query;
    if (!user_id) {
        return res.status(400).json({ error: "user_id est requis." });
    }
    try {
        const query = `SELECT * FROM user_time_adjustments WHERE user_id = ?`;
        const adjustments = await executeQuery(query, [user_id]);
        res.json(adjustments);
    } catch (error) {
        console.error("Erreur lors de la récupération des ajustements :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/delete-adjustment', isAdmin, async (req, res) => {
    const { adjustment_id } = req.body; 
    if (!adjustment_id) {
        return res.status(400).json({ error: "adjustment_id est requis." });
    }
    try {
        const query = `DELETE FROM user_time_adjustments WHERE id = ?`;
        await executeQuery(query, [adjustment_id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression de l'ajustement :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});


router.post('/api/add-debt', isAdmin, async (req, res) => {
    const { user_id, amount, reason } = req.body;
    if (!user_id || !amount) {
        return res.status(400).json({ error: "user_id et amount sont requis." });
    }
    try {
        const checkUserQuery = `SELECT id FROM users WHERE id = ?`;
        const userExists = await executeQuery(checkUserQuery, [user_id]);
        if (userExists.length === 0) {
            return res.status(400).json({ error: "L'utilisateur spécifié n'existe pas." });
        }

        const insertQuery = `
            INSERT INTO user_debts (user_id, amount, reason)
            VALUES (?, ?, ?)
        `;
        await executeQuery(insertQuery, [user_id, amount, reason]);

        res.json({ success: true });
    } catch (error) {
        console.error("Erreur :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});


router.get('/api/get-debts', isAdmin, async (req, res) => {
    const { user_id } = req.query;
    if (!user_id) {
        return res.status(400).json({ error: "user_id est requis." });
    }
    try {
        const query = `SELECT * FROM user_debts WHERE user_id = ?`;
        const debts = await executeQuery(query, [user_id]);
        res.json(debts);
    } catch (error) {
        console.error("Erreur lors de la récupération des dettes :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/delete-debt', isAdmin, async (req, res) => {
    const { debt_id } = req.body;
    if (!debt_id) {
        return res.status(400).json({ error: "debt_id est requis." });
    }
    try {
        const query = `DELETE FROM user_debts WHERE id = ?`;
        await executeQuery(query, [debt_id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression de la dette :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/get-notes', isAdmin, async (req, res) => {
    const { user_id } = req.query;
    if (!user_id) {
        return res.status(400).json({ error: "user_id est requis." });
    }
    try {
        const query = `SELECT * FROM user_notes WHERE user_id = ? ORDER BY created_at DESC`;
        const notes = await executeQuery(query, [user_id]);
        res.json(notes);
    } catch (error) {
        console.error("Erreur lors de la récupération des notes :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/add-note', isAdmin, async (req, res) => {
    const { user_id, note } = req.body;
    if (!user_id || !note) {
        return res.status(400).json({ error: "user_id et note sont requis." });
    }
    try {
        const checkUserQuery = `SELECT id FROM users WHERE id = ?`;
        const userExists = await executeQuery(checkUserQuery, [user_id]);
        if (userExists.length === 0) {
            return res.status(400).json({ error: "L'utilisateur spécifié n'existe pas." });
        }
        const insertQuery = `
            INSERT INTO user_notes (user_id, note)
            VALUES (?, ?)
        `;
        await executeQuery(insertQuery, [user_id, note]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/delete-note', isAdmin, async (req, res) => {
    const { note_id } = req.body;
    if (!note_id) {
        return res.status(400).json({ error: "note_id est requis." });
    }
    try {
        const query = `DELETE FROM user_notes WHERE id = ?`;
        await executeQuery(query, [note_id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression de la note :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/reschedule-booking', isAdmin, async (req, res) => {
    const { booking_id, new_date, new_time } = req.body;

    if (!booking_id || !new_date || !new_time) {
        return res.status(400).json({ error: "booking_id, new_date et new_time sont requis." });
    }

    try {
        const checkBookingQuery = `SELECT id FROM reservations WHERE id = ?`;
        const bookingExists = await executeQuery(checkBookingQuery, [booking_id]);

        if (bookingExists.length === 0) {
            return res.status(400).json({ error: "Le rendez-vous spécifié n'existe pas." });
        }

        const newDateTime = new Date(`${new_date}T${new_time}:00`);
        const now = new Date();

        if (newDateTime <= now) {
            return res.status(400).json({ error: "La nouvelle date et heure doivent être dans le futur." });
        }

        const updateQuery = `
            UPDATE reservations
            SET meet_date = ?, meet_hour = ?
            WHERE id = ?
        `;

        await executeQuery(updateQuery, [new_date, new_time, booking_id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la reprogrammation du rendez-vous :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/delete-booking', isAdmin, async (req, res) => {
    const { booking_id } = req.body;

    if (!booking_id) {
        return res.status(400).json({ error: "booking_id est requis." });
    }

    try {
        const checkBookingQuery = `SELECT id FROM reservations WHERE id = ?`;
        const bookingExists = await executeQuery(checkBookingQuery, [booking_id]);

        if (bookingExists.length === 0) {
            return res.status(400).json({ error: "Le rendez-vous spécifié n'existe pas." });
        }

        const updateQuery = `
            UPDATE reservations
            SET is_canceled = 1
            WHERE id = ?
        `;

        await executeQuery(updateQuery, [booking_id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression du rendez-vous :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/blocked-periods', isAdmin, async (req, res) => {
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) {
        return res.status(400).json({ error: "Les dates de début et de fin sont requises." });
    }
    try {
        const query = `
            SELECT *
            FROM blocked_periods
            WHERE date BETWEEN ? AND ?
            ORDER BY date, start_time
        `;
        const blockedPeriods = await executeQuery(query, [start_date, end_date]);
        res.json(blockedPeriods);
    } catch (error) {
        console.error("Erreur lors de la récupération des blocages :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/blocked-periods', isAdmin, async (req, res) => {
    const { date, is_full_day, reason, start_time, end_time } = req.body;
    if (!date || is_full_day === undefined) {
        return res.status(400).json({ error: "La date et le type de blocage sont requis." });
    }
    try {
        const queryCheck = `
            SELECT COUNT(*) as count
            FROM blocked_periods
            WHERE date = ? AND is_full_day = ?
        `;
        const [result] = await executeQuery(queryCheck, [date, is_full_day]);
        if (result.count > 0) {
            return res.status(400).json({ error: "Une entrée existe déjà pour ce jour." });
        }
        const query = `
            INSERT INTO blocked_periods
            (date, start_time, end_time, is_full_day, reason)
            VALUES (?, ?, ?, ?, ?)
        `;
        await executeQuery(query, [date, start_time, end_time, is_full_day, reason]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de l'ajout du blocage :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.delete('/api/blocked-periods/:id', isAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        const query = "DELETE FROM blocked_periods WHERE id = ?";
        await executeQuery(query, [id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression du blocage :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/extra-charges', isAdmin, async (req, res) => {
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) {
        return res.status(400).json({ error: "Les dates de début et de fin sont requises." });
    }
    try {
        const query = `
            SELECT *
            FROM extra_charges
            WHERE date BETWEEN ? AND ?
            ORDER BY date
        `;
        const extraCharges = await executeQuery(query, [start_date, end_date]);
        res.json(extraCharges);
    } catch (error) {
        console.error("Erreur lors de la récupération des suppléments :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

// POST /api/extra-charges
router.post('/api/extra-charges', isAdmin, async (req, res) => {
    const { date, amount, description, start_time, end_time } = req.body;
    if (!date || !amount) {
        return res.status(400).json({ error: "La date et le montant sont requis." });
    }
    if (start_time && !end_time || !start_time && end_time) {
        return res.status(400).json({ error: "Les horaires de début et de fin doivent être fournis ensemble." });
    }
    try {
        const queryCheck = `
            SELECT COUNT(*) as count
            FROM extra_charges
            WHERE date = ? AND
            ((start_time IS NULL AND end_time IS NULL) OR
             (start_time <= ? AND end_time >= ?))
        `;
        const [result] = await executeQuery(queryCheck, [date, end_time || '23:59:59', start_time || '00:00:00']);
        if (result.count > 0) {
            return res.status(400).json({ error: "Un supplément existe déjà pour cette plage horaire." });
        }
        const query = `
            INSERT INTO extra_charges
            (date, amount, description, start_time, end_time)
            VALUES (?, ?, ?, ?, ?)
        `;
        await executeQuery(query, [date, amount, description, start_time, end_time]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de l'ajout du supplément :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

// DELETE /api/extra-charges/:id
router.delete('/api/extra-charges/:id', isAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        const query = "DELETE FROM extra_charges WHERE id = ?";
        await executeQuery(query, [id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression du supplément :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

// custom_opening_hours
router.get('/api/custom-opening-hours', isAdmin, async (req, res) => {
    const { start_date, end_date } = req.query;
    if (!start_date || !end_date) {
        return res.status(400).json({ error: "Les dates de début et de fin sont requises." });
    }
    try {
        const query = `
            SELECT *
            FROM custom_opening_hours
            WHERE date BETWEEN ? AND ?
            ORDER BY date
        `;
        const customHours = await executeQuery(query, [start_date, end_date]);
        res.json(customHours);
    } catch (error) {
        console.error("Erreur lors de la récupération des horaires personnalisés :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/custom-opening-hours', isAdmin, async (req, res) => {
    const { date, opening_time, closing_time, description } = req.body;
    if (!date || !opening_time || !closing_time) {
        return res.status(400).json({
            error: "La date et les heures d'ouverture/fermeture sont requises."
        });
    }
    try {
        const queryCheck = `
            SELECT COUNT(*) as count
            FROM custom_opening_hours
            WHERE date = ?
        `;
        const [result] = await executeQuery(queryCheck, [date]);
        if (result.count > 0) {
            return res.status(400).json({
                error: "Un horaire personnalisé existe déjà pour ce jour."
            });
        }
        const query = `
            INSERT INTO custom_opening_hours
            (date, opening_time, closing_time, description)
            VALUES (?, ?, ?, ?)
        `;
        await executeQuery(query, [date, opening_time, closing_time, description]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de l'ajout des horaires personnalisés :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.delete('/api/custom-opening-hours/:id', isAdmin, async (req, res) => {
    const { id } = req.params;
    try {
        const query = "DELETE FROM custom_opening_hours WHERE id = ?";
        await executeQuery(query, [id]);
        res.json({ success: true });
    } catch (error) {
        console.error("Erreur lors de la suppression des horaires personnalisés :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.post('/api/booking-timers', async (req, res) => {
    const { reservation_id, remaining_seconds } = req.body;

    if (!reservation_id || remaining_seconds === undefined) {
        return res.status(400).json({
            error: "Le reservation_id et remaining_seconds sont requis."
        });
    }

    try {
        const query = `
            INSERT INTO booking_timers (reservation_id, remaining_seconds)
            VALUES (?, ?)
            ON DUPLICATE KEY UPDATE remaining_seconds = VALUES(remaining_seconds)
        `;
        await executeQuery(query, [reservation_id, remaining_seconds]);

        res.json({ success: true, message: "Temps restant enregistré avec succès." });
    } catch (error) {
        console.error("Erreur lors de l'enregistrement du temps restant :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});


router.get('/api/users', async (req, res) => {
    const { page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    try {
        const usersQuery = `
            SELECT
                u.id, u.last_name, u.first_name, u.email, u.phone, u.birthday, u.city, u.postal_code, u.created_at,
                COUNT(r.id) AS reservations_count,
                MAX(CONCAT(r.meet_date, ' ', r.meet_hour)) AS last_reservation_datetime
            FROM
                users u
            LEFT JOIN
                reservations r ON u.id = r.user_id AND r.is_canceled = 0
            GROUP BY
                u.id
            ORDER BY
                u.created_at DESC
            LIMIT ?
            OFFSET ?
        `;
        const users = await executeQuery(usersQuery, [parseInt(limit), parseInt(offset)]);
        const countQuery = "SELECT COUNT(*) AS total FROM users";
        const countResult = await executeQuery(countQuery);
        const totalUsers = countResult[0].total;

        const formattedUsers = users.map(user => {
            let last_reservation_date = null;
            let last_reservation_time = null;
            if (user.last_reservation_datetime) {
                const [date, time] = user.last_reservation_datetime.split(' ');
                last_reservation_date = date;
                last_reservation_time = time ? time.substring(0, 5) : null;
            }
            return {
                ...user,
                last_reservation_date,
                last_reservation_time,
                created_at: user.created_at,
                birthday: user.birthday ? user.birthday : null,
            };
        });

        res.json({
            users: formattedUsers,
            totalUsers,
            totalPages: Math.ceil(totalUsers / limit),
            currentPage: parseInt(page),
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des utilisateurs :", error);
        res.status(500).json({ error: "Erreur serveur." });
    }
});

router.get('/api/dashboard/stats', isAdmin, async (req, res) => {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
        return res.status(400).json({ error: "Dates requises" });
    }

    try {
        // 1. KPI GLOBAUX (Sur la période)
        const kpiResaQuery = `
            SELECT 
                COALESCE(SUM(total_price), 0) as revenue,
                COUNT(id) as count,
                COALESCE(SUM(total_minutes), 0) as total_minutes
            FROM reservations 
            WHERE meet_date BETWEEN ? AND ? 
            AND is_canceled = 0
        `;
        const [kpiResa] = await executeQuery(kpiResaQuery, [start_date, end_date]);

        const kpiUserQuery = `
            SELECT COUNT(id) as count 
            FROM users 
            WHERE created_at BETWEEN ? AND ?
        `;
        const [kpiUser] = await executeQuery(kpiUserQuery, [`${start_date} 00:00:00`, `${end_date} 23:59:59`]);

        // 2. DONNÉES GRAPHIQUES
        // MODIFICATION ICI : On récupère l'heure (hour_str) pour le découpage horaire
        const graphResaQuery = `
            SELECT 
                DATE_FORMAT(meet_date, '%Y-%m-%d') as date_str,
                DATE_FORMAT(meet_hour, '%H') as hour_str,
                COALESCE(SUM(total_price), 0) as revenue,
                COUNT(id) as count
            FROM reservations 
            WHERE meet_date BETWEEN ? AND ? 
            AND is_canceled = 0
            GROUP BY date_str, hour_str
            ORDER BY date_str ASC, hour_str ASC
        `;
        const graphResa = await executeQuery(graphResaQuery, [start_date, end_date]);

        const graphUserQuery = `
            SELECT 
                DATE_FORMAT(created_at, '%Y-%m-%d') as date_str,
                COUNT(id) as count
            FROM users 
            WHERE created_at BETWEEN ? AND ?
            GROUP BY date_str
            ORDER BY date_str ASC
        `;
        const graphUser = await executeQuery(graphUserQuery, [`${start_date} 00:00:00`, `${end_date} 23:59:59`]);

        // 3. AUTRES STATS (Services, Jours, Age, Listes...)
        const servicesQuery = `
            SELECT 
                COALESCE(coupe_service, barbe_service, service) as label, 
                COUNT(*) as value
            FROM reservations
            WHERE is_canceled = 0 
            GROUP BY label
            ORDER BY value DESC
            LIMIT 5
        `;
        const servicesStats = await executeQuery(servicesQuery); 

        const daysQuery = `
            SELECT DAYOFWEEK(meet_date) as day_num, COUNT(*) as count
            FROM reservations
            WHERE is_canceled = 0
            GROUP BY day_num
        `;
        const daysStats = await executeQuery(daysQuery); 

        const ageQuery = `SELECT TIMESTAMPDIFF(YEAR, birthday, CURDATE()) as age FROM users WHERE birthday IS NOT NULL`;
        const ageData = await executeQuery(ageQuery);

        const lastResasQuery = `
            SELECT 
                r.meet_date, 
                TIME_FORMAT(r.meet_hour, '%H:%i') as meet_hour,
                r.created_at,
                u.first_name, 
                u.last_name, 
                r.service,
                r.coupe_service,
                r.barbe_service
            FROM reservations r
            JOIN users u ON r.user_id = u.id
            WHERE r.is_canceled = 0
            ORDER BY r.created_at DESC
            LIMIT 20
        `;
        const lastResas = await executeQuery(lastResasQuery);

        const lastUsersQuery = `
            SELECT first_name, last_name, created_at 
            FROM users 
            ORDER BY created_at DESC 
            LIMIT 20
        `;
        const lastUsers = await executeQuery(lastUsersQuery);

        // Calcul Taux d'occupation
        const hoursQuery = `SELECT day_of_week, start_time, end_time FROM opening_hours WHERE active = 1`;
        const openingHours = await executeQuery(hoursQuery);
        
        const capacityMap = {};
        openingHours.forEach(h => {
            const start = new Date(`1970-01-01T${h.start_time}`);
            const end = new Date(`1970-01-01T${h.end_time}`);
            capacityMap[h.day_of_week] = (end - start) / 60000;
        });

        let totalCapacityMinutes = 0;
        let loopDate = new Date(start_date);
        const loopEnd = new Date(end_date);

        while (loopDate <= loopEnd) {
            const dayIdx = loopDate.getDay();
            if (capacityMap[dayIdx]) {
                totalCapacityMinutes += capacityMap[dayIdx];
            }
            loopDate.setDate(loopDate.getDate() + 1);
        }

        const occupancy = totalCapacityMinutes > 0 
            ? Math.round((kpiResa.total_minutes / totalCapacityMinutes) * 100) 
            : 0;

        // Demographics formatting
        let ageDist = { '12-17': 0, '18-25': 0, '26-35': 0, '36-50': 0, '50+': 0 };
        let totalAgeSum = 0;
        ageData.forEach(row => {
            const age = row.age;
            totalAgeSum += age;
            if (age >= 12 && age <= 17) ageDist['12-17']++;
            else if (age >= 18 && age <= 25) ageDist['18-25']++;
            else if (age >= 26 && age <= 35) ageDist['26-35']++;
            else if (age >= 36 && age <= 50) ageDist['36-50']++;
            else if (age > 50) ageDist['50+']++;
        });
        const avgAge = ageData.length > 0 ? Math.round(totalAgeSum / ageData.length) : 0;
        const totalPpl = ageData.length || 1;
        const formattedDist = Object.keys(ageDist).map(k => ({ label: k, val: Math.round((ageDist[k] / totalPpl) * 100) }));

        // Days Chart formatting
        const daysLabels = ['L', 'M', 'M', 'J', 'V', 'S'];
        const daysDataArr = [0,0,0,0,0,0];
        daysStats.forEach(d => {
            let idx = d.day_num - 2; 
            if(idx === -1) idx = 6;
            if (idx >= 0 && idx <= 5) daysDataArr[idx] = d.count;
        });

        res.json({
            kpi: {
                revenue: kpiResa.revenue,
                appointments: kpiResa.count,
                occupancy: occupancy,
                newUsers: kpiUser.count
            },
            graphData: {
                reservations: graphResa,
                users: graphUser
            },
            services: {
                labels: servicesStats.map(s => s.label),
                data: servicesStats.map(s => s.value)
            },
            days: { labels: daysLabels, data: daysDataArr },
            demographics: { avg: avgAge, dist: formattedDist },
            lists: {
                reservations: lastResas,
                users: lastUsers
            }
        });

    } catch (error) {
        console.error("Erreur Dashboard:", error);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

router.post('/api/cron/send-reminders', async (req, res) => {
    const cronSecret = req.headers['x-cron-secret'];
    
    if (cronSecret !== process.env.CRON_SECRET) {
        return res.status(401).json({ error: 'Non autorisé' });
    }

    try {
        const results = await sendTwoWeekReminders();
        res.json({
            success: true,
            message: `Rappels envoyés: ${results.sent}/${results.total}`,
            details: results
        });
    } catch (error) {
        console.error('Erreur envoi rappels:', error);
        res.status(500).json({ error: 'Erreur serveur', details: error.message });
    }
});

router.get('/api/loyalty/status', authentificateToken, async (req, res) => {
    try {
        if (!req.user?.id) return res.status(401).json({ message: 'Non authentifié.' });
        
        const status = await getLoyaltyStatus(req.user.id);
        if (!status) {
            return res.status(404).json({ message: 'Utilisateur introuvable.' });
        }
        
        res.json(status);
    } catch (error) {
        console.error('Erreur statut fidélité:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.get('/api/loyalty/history', authentificateToken, async (req, res) => {
    try {
        if (!req.user?.id) return res.status(401).json({ message: 'Non authentifié.' });
        
        const limit = parseInt(req.query.limit) || 20;
        const history = await getLoyaltyHistory(req.user.id, limit);
        
        res.json(history);
    } catch (error) {
        console.error('Erreur historique fidélité:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/api/loyalty/redeem', authentificateToken, async (req, res) => {
    try {
        if (!req.user?.id) return res.status(401).json({ message: 'Non authentifié.' });
        
        const result = await redeemReward(req.user.id);
        
        if (!result.success) {
            return res.status(400).json({ error: result.message });
        }
        
        res.json(result);
    } catch (error) {
        console.error('Erreur utilisation récompense:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/api/loyalty/award/:reservationId', authentificateToken, isAdmin, async (req, res) => {
    try {
        const { reservationId } = req.params;
        
        const result = await processCompletedReservation(reservationId);
        
        if (!result.success) {
            return res.status(400).json({ error: result.message });
        }
        
        res.json(result);
    } catch (error) {
        console.error('Erreur attribution points:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.post('/api/loyalty/admin/adjust', authentificateToken, isAdmin, async (req, res) => {
    try {
        const { userId, points, reason } = req.body;
        
        if (!userId || points === undefined) {
            return res.status(400).json({ error: 'userId et points requis.' });
        }
        
        const result = await awardPoints(userId, parseInt(points), reason || 'admin_adjustment');
        
        if (!result.success) {
            return res.status(400).json({ error: result.message });
        }
        
        res.json(result);
    } catch (error) {
        console.error('Erreur ajustement points:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

router.get('/api/loyalty/admin/user/:userId', authentificateToken, isAdmin, async (req, res) => {
    try {
        const { userId } = req.params;
        
        const [status, history] = await Promise.all([
            getLoyaltyStatus(userId),
            getLoyaltyHistory(userId, 50)
        ]);
        
        if (!status) {
            return res.status(404).json({ message: 'Utilisateur introuvable.' });
        }
        
        res.json({ status, history });
    } catch (error) {
        console.error('Erreur fidélité admin:', error);
        res.status(500).json({ error: 'Erreur serveur' });
    }
});

module.exports = router;
