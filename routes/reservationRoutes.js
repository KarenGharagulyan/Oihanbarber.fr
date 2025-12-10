const express = require("express");
const router = express.Router();
const { executeQuery } = require('../utils/dbconnect');
const authentificateToken = require('../utils/authentificateToken');
const crypto = require('crypto');
const { rateLimitMiddleware, checkReservationCooldown, checkDuplicateReservation, checkUserHasUpcomingReservation } = require('../utils/rateLimiter');

const generateId = () => crypto.randomBytes(4).toString('hex');

const utils = {
  getPrestation: async (idOrName, byCode = false) => {
    if (!idOrName) return null;
    const query = byCode
      ? 'SELECT id, name, time, price FROM prestations WHERE id = ? LIMIT 1'
      : 'SELECT id, name, time, price FROM prestations WHERE LOWER(name) = LOWER(?) LIMIT 1';
    const [row] = await executeQuery(query, [idOrName]);
    return row || null;
  },

  getExtraCharge: async (date, time) => {
    const query = `
      SELECT amount, description FROM extra_charges 
      WHERE date = ? AND ((start_time IS NULL AND end_time IS NULL) OR (? >= start_time AND ? < end_time)) LIMIT 1`;
    const [row] = await executeQuery(query, [date, time, time]);
    return row || null;
  },

  calculateTotal: async (params) => {
    const { userId, service1, service2, supplement_rasage_pres, supplement_barbe_type, supplement_design_type, supplement_lastmeet, degrade_level, hair_color, hair_density } = params;
    
    const promises = [
      utils.getPrestation(service2),
      supplement_barbe_type ? utils.getPrestation(supplement_barbe_type) : null,
      supplement_design_type ? utils.getPrestation(supplement_design_type) : null,
      (String(supplement_lastmeet) === 'true') ? utils.getPrestation('Rattrapage ou +2 mois') : null,
      (String(supplement_rasage_pres) === 'true') ? utils.getPrestation('RAS16', true) : null,
      (service1 !== 'Barbes' && degrade_level) ? utils.getPrestation(degrade_level) : null,
      (service1 !== 'Barbes' && hair_color) ? utils.getPrestation(hair_color) : null,
      (service1 !== 'Barbes' && hair_density) ? utils.getPrestation(hair_density) : null,
      userId ? executeQuery('SELECT adjustment_minutes FROM user_time_adjustments WHERE user_id = ? LIMIT 1', [userId]) : []
    ];

    const results = await Promise.all(promises);
    const services = results.slice(0, 8).filter(Boolean);
    const userAdjRows = results[8];

    let totalTime = services.reduce((acc, s) => acc + (parseInt(s.time) || 0), 0);
    let totalPrice = services.reduce((acc, s) => acc + (parseFloat(s.price) || 0), 0);

    if (service1 !== 'Barbes') {
      const details = [degrade_level, hair_color, hair_density, service2].map(s => (s || '').toLowerCase());
      if (details[1].includes('foncé') && details[0].includes('blanc')) totalTime += 5;
      if (details[2].includes('épais') && details[3].includes('ciseau')) totalTime += 5;
    }

    let userAdjustment = 0;
    if (userAdjRows && userAdjRows.length > 0) {
      userAdjustment = parseInt(userAdjRows[0].adjustment_minutes) || 0;
      totalTime = Math.max(0, totalTime + userAdjustment);
    }

    return { totalTime, totalPrice, userAdjustment };
  },

  checkLastVisit: async (userId) => {
    if (!userId) return { requiresCatchup: false };
    
    const twoMonthsAgo = new Date();
    twoMonthsAgo.setMonth(twoMonthsAgo.getMonth() - 2);
    const twoMonthsAgoStr = twoMonthsAgo.toISOString().split('T')[0];
    
    const query = `
      SELECT meet_date, meet_hour 
      FROM reservations 
      WHERE user_id = ? 
        AND is_canceled = 0 
        AND CONCAT(meet_date, ' ', meet_hour) < NOW()
      ORDER BY meet_date DESC, meet_hour DESC 
      LIMIT 1`;
    
    const [lastVisit] = await executeQuery(query, [userId]);
    
    if (!lastVisit) {
      return { requiresCatchup: false, isFirstVisit: true };
    }
    
    const lastVisitDate = new Date(lastVisit.meet_date);
    const requiresCatchup = lastVisitDate < twoMonthsAgo;
    
    return { 
      requiresCatchup, 
      lastVisitDate: lastVisit.meet_date,
      daysSinceLastVisit: Math.floor((new Date() - lastVisitDate) / (1000 * 60 * 60 * 24))
    };
  },

  checkAvailability: async (date, time, duration) => {
    const start = new Date(`${date}T${time}`);
    const end = new Date(start.getTime() + duration * 60000);
    const now = new Date();
    const maxDate = new Date(); maxDate.setDate(now.getDate() + 30);

    if (start < now) return { available: false, reason: 'Passé', message: 'Date passée.' };
    if (start > maxDate) return { available: false, reason: 'Trop loin', message: 'Max 30 jours.' };

    const queries = [
      executeQuery('SELECT start_time, end_time, is_full_day FROM blocked_periods WHERE date = ?', [date]),
      executeQuery('SELECT opening_time as start_time, closing_time as end_time FROM custom_opening_hours WHERE date = ?', [date]),
      executeQuery('SELECT start_time, end_time FROM opening_hours WHERE day_of_week = ? AND active = 1', [start.getDay()]),
      executeQuery('SELECT meet_hour, total_minutes FROM reservations WHERE meet_date = ? AND (is_canceled = 0 OR is_canceled IS NULL)', [date])
    ];

    const [blocked, customHours, stdHours, reservations] = await Promise.all(queries);

    if (blocked.some(b => b.is_full_day)) return { available: false, reason: 'Fermé', message: 'Salon fermé ce jour.' };

    const hours = customHours.length ? customHours : stdHours;
    if (!hours.length) return { available: false, reason: 'Fermé', message: 'Salon fermé.' };

    const isOpen = hours.some(h => {
      const open = new Date(`${date}T${h.start_time}`);
      const close = new Date(`${date}T${h.end_time}`);
      return start >= open && end <= close;
    });

    if (!isOpen) return { available: false, reason: 'Horaires', message: 'Hors horaires d\'ouverture.' };

    const isBlocked = blocked.some(b => {
      if (b.is_full_day) return true;
      const bStart = new Date(`${date}T${b.start_time}`);
      const bEnd = new Date(`${date}T${b.end_time}`);
      return start < bEnd && bStart < end;
    });

    if (isBlocked) return { available: false, reason: 'Bloqué', message: 'Période bloquée.' };

    const conflict = reservations.some(r => {
      const rStart = new Date(`${date}T${r.meet_hour}`);
      const rEnd = new Date(rStart.getTime() + r.total_minutes * 60000);
      return start < rEnd && rStart < end;
    });

    if (conflict) return { available: false, reason: 'Conflit', message: 'Créneau déjà pris.' };

    return { available: true };
  }
};

router.get('/api/prestations-data', async (req, res) => {
    try {
        const typeMapping = { coupes: 'coupe_service', barbes: 'coupe_barbe', design: 'coupe_design' };
        const mappedType = typeMapping[req.query.type] || req.query.type;
        
        // MODIFICATION ICI : Ajout de ", time" dans le SELECT
        let query = 'SELECT id, name, price, time, description, icon FROM prestations';
        const params = mappedType ? [mappedType] : [];
        if (mappedType) query += ' WHERE type = ?';

        const prestations = await executeQuery(query, params);
        res.json(prestations);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Erreur serveur.' });
    }
});

router.get('/api/hours-api', async (req, res) => {
    try {
        const query = `
            SELECT id, day_of_week, start_time, end_time
            FROM opening_hours
            WHERE active = 1
            ORDER BY day_of_week ASC, start_time ASC
        `;
        const hours = await executeQuery(query);

        const groupedByDay = {};
        hours.forEach(h => {
            if (!groupedByDay[h.day_of_week]) groupedByDay[h.day_of_week] = [];
            groupedByDay[h.day_of_week].push({
                id: h.id,
                start_time: h.start_time,
                end_time: h.end_time
            });
        });

        res.json(groupedByDay);

    } catch (error) {
        console.error('Erreur route hours-api:', error);
        res.status(500).json({ message: 'Erreur serveur.' });
    }
});

router.post('/reservations-api/estimate', async (req, res) => {
  try {
    const { userId, date, time, ...services } = req.body;
    const base = await utils.calculateTotal({ ...services, userId });
    
    let finalPrice = base.totalPrice;
    let extra = null;

    if (date && time) {
      extra = await utils.getExtraCharge(date, time);
      if (extra) finalPrice += parseFloat(extra.amount);
    }

    res.json({
      estimated_minutes: base.totalTime,
      estimated_price: finalPrice,
      time_adjustment: base.userAdjustment,
      extra_charge: extra
    });
  } catch (error) {
    console.error('Estimate error:', error);
    res.status(400).json({ error: error.message });
  }
});

router.get('/reservations-api', authentificateToken, async (req, res) => {
  if (!req.user?.id) return res.status(401).json({ message: 'Non authentifié.' });

  try {
    const query = `
      SELECT r.*, u.first_name, u.last_name 
      FROM reservations r 
      JOIN users u ON r.user_id = u.id 
      WHERE r.user_id = ? 
      ORDER BY r.meet_date DESC, r.meet_hour DESC`;
    
    const raw = await executeQuery(query, [req.user.id]);
    const now = new Date();

    const data = raw.map(r => {
      const d = typeof r.meet_date === 'string' ? r.meet_date : r.meet_date.toISOString();
      const [h, m] = r.meet_hour.split(':');
      const start = new Date(`${d.split('T')[0]}T${h}:${m}:00`);
      const end = new Date(start.getTime() + (r.total_minutes || 0) * 60000);
      
      let status = 'upcoming';
      if (r.is_canceled) status = 'canceled';
      else if (end < now) status = 'completed';
      else if (start <= now && end >= now) status = 'in_progress';

      return {
        ...r,
        supplementsList: [
          r.suplement_lastmeet && "Supplément dernière coupe",
          r.suplement_barbe,
          r.suplement_design,
          r.suplement_rasage && "Rasage"
        ].filter(Boolean),
        detailsCoupe: {
          degrade: r.details_coupe_degrade_level,
          couleur: r.details_coupe_hair_color,
          epaisseur: r.details_coupe_épaisseur
        },
        formattedPrice: r.total_price ? `${parseFloat(r.total_price).toFixed(2)} €` : null,
        isCanceled: Boolean(r.is_canceled),
        status,
        isPast: end < now,
        canCancel: !r.is_canceled && end >= now
      };
    });

    res.json(data);
  } catch (error) {
    console.error('List reservations error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/reservations-api/slots', async (req, res) => {
  const { date } = req.query;
  if (!date) return res.status(400).json({ message: 'Date requise.' });

  try {
    const rows = await executeQuery(
      'SELECT meet_hour, total_minutes FROM reservations WHERE meet_date = ? AND (is_canceled = 0 OR is_canceled IS NULL)',
      [date]
    );
    
    const occupiedSlots = rows.map(r => {
      const start = new Date(`${date}T${r.meet_hour}`);
      return {
        start: start.toISOString(),
        end: new Date(start.getTime() + r.total_minutes * 60000).toISOString()
      };
    });

    res.json({ occupiedSlots });
  } catch (error) {
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/reservations-api/blocked-periods', async (req, res) => {
  const { date } = req.query;
  try {
    const [blockedPeriods, customHours, extraCharges] = await Promise.all([
      executeQuery('SELECT date, start_time, end_time, is_full_day FROM blocked_periods WHERE date = ?', [date]),
      executeQuery('SELECT opening_time, closing_time FROM custom_opening_hours WHERE date = ?', [date]),
      executeQuery('SELECT amount, start_time, end_time, description FROM extra_charges WHERE date = ?', [date])
    ]);
    res.json({ blockedPeriods, customHours, extraCharges });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/reservations-api/check-last-visit', authentificateToken, async (req, res) => {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Non authentifié.' });
    
    const result = await utils.checkLastVisit(req.user.id);
    res.json(result);
  } catch (error) {
    console.error('Check last visit error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.post('/reservations-api', authentificateToken, rateLimitMiddleware, async (req, res) => {
  const { service1, service2, meet_date, meet_hour, user_id_for_admin, ...opts } = req.body;

  // 1. Validation des champs requis
  if (!service1 || !service2 || !meet_date || !meet_hour) return res.status(400).json({ error: 'Champs manquants' });

  // 2. Validation spécifique aux détails des cheveux
  const isCiseaux = service2.toLowerCase().includes('ciseau');
  if (isCiseaux && (!opts.hair_color || !opts.hair_density)) return res.status(400).json({ error: 'Infos cheveux manquantes.' });
  if (!isCiseaux && (!opts.degrade_level || !opts.hair_color || !opts.hair_density)) return res.status(400).json({ error: 'Infos cheveux manquantes.' });

  try {
    // 3. Récupération de l'utilisateur courant et de la cible (si admin)
    const [currentUser] = await executeQuery('SELECT id, is_admin FROM users WHERE id = ?', [req.user.id]);
    if (!currentUser) return res.status(404).json({ message: 'Utilisateur inconnu.' });

    const targetId = (currentUser.is_admin && user_id_for_admin) ? user_id_for_admin : req.user.id;
    const [targetUser] = await executeQuery('SELECT id, first_name, last_name, email FROM users WHERE id = ?', [targetId]);
    if (!targetUser) return res.status(404).json({ message: 'Client introuvable.' });

    // 3.1 Vérification anti-spam: cooldown entre réservations (sauf admin)
    if (!currentUser.is_admin) {
      const cooldownCheck = await checkReservationCooldown(targetId);
      if (!cooldownCheck.allowed) {
        return res.status(429).json({
          error: 'Cooldown actif',
          message: cooldownCheck.message,
          remainingSeconds: cooldownCheck.remainingSeconds
        });
      }
    }

    // 3.2 Vérification doublon: même date/heure
    const duplicateCheck = await checkDuplicateReservation(targetId, meet_date, meet_hour);
    if (duplicateCheck.isDuplicate) {
      return res.status(409).json({
        error: 'Réservation en doublon',
        message: duplicateCheck.message,
        existingReservationId: duplicateCheck.existingReservationId
      });
    }

    // 3.3 Vérification: une seule réservation à venir par utilisateur (sauf admin)
    if (!currentUser.is_admin) {
      const upcomingCheck = await checkUserHasUpcomingReservation(targetId);
      if (upcomingCheck.hasUpcoming) {
        return res.status(409).json({
          error: 'Réservation existante',
          message: upcomingCheck.message,
          upcomingReservation: upcomingCheck.upcomingReservation
        });
      }
    }

    // 3.5 Vérification si le client doit prendre le supplément rattrapage (+2 mois)
    const lastVisitCheck = await utils.checkLastVisit(targetId);
    if (lastVisitCheck.requiresCatchup && String(opts.supplement_lastmeet) !== 'true') {
      return res.status(400).json({ 
        error: 'Supplément rattrapage requis',
        message: 'Votre dernière visite date de plus de 2 mois. Le supplément "Rattrapage ou +2 mois" est obligatoire.',
        requiresCatchup: true,
        daysSinceLastVisit: lastVisitCheck.daysSinceLastVisit
      });
    }

    // 4. Calcul initial (Services + Options + Ajustement temps utilisateur)
    const calc = await utils.calculateTotal({ userId: targetId, service1, service2, ...opts });
    if (calc.totalTime <= 0) return res.status(400).json({ error: 'Durée invalide.' });

    // 5. Vérification de la disponibilité
    const check = await utils.checkAvailability(meet_date, meet_hour, calc.totalTime);
    if (!check.available) return res.status(409).json({ message: 'Créneau indisponible.', conflictDetails: check });

    const extra = await utils.getExtraCharge(meet_date, meet_hour);
    if (extra && extra.amount) {
        calc.totalPrice += parseFloat(extra.amount);
    }

    const id = generateId();
    await executeQuery(
      `INSERT INTO reservations (
        id, user_id, service, coupe_service, barbe_service, design_service,
        suplement_lastmeet, suplement_barbe, suplement_design, suplement_rasage,
        details_coupe_degrade_level, details_coupe_hair_color, details_coupe_épaisseur,
        details_barbe_type, details_barbe_trous,
        meet_date, meet_hour, total_minutes, total_price, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        id, targetId, service1.toLowerCase(),
        service1 === 'Coupes' ? service2 : null,
        service1 === 'Barbes' ? service2 : null,
        service1 === 'Design' ? service2 : null,
        String(opts.supplement_lastmeet) === 'true' ? 1 : 0,
        opts.supplement_barbe_type || null,
        opts.supplement_design_type || null,
        String(opts.supplement_rasage_pres) === 'true' ? 1 : 0,
        opts.degrade_level, opts.hair_color, opts.hair_density,
        opts.beard_type || null,
        opts.beard_has_gaps !== undefined ? (opts.beard_has_gaps ? 1 : 0) : null,
        meet_date, meet_hour, calc.totalTime, calc.totalPrice
      ]
    );

    res.status(201).json({
      message: 'Réservation créée.',
      reservationId: id,
      details: {
        date: meet_date, hour: meet_hour, duration: calc.totalTime, price: calc.totalPrice,
        client: (currentUser.is_admin && user_id_for_admin) ? `${targetUser.first_name} ${targetUser.last_name}` : null
      }
    });

  } catch (error) {
    console.error('Create reservation error:', error);
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Doublon détecté.' });
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.post('/reservations-api/group', authentificateToken, rateLimitMiddleware, async (req, res) => {
  const { members, meet_date, meet_hour } = req.body;

  if (!members || !Array.isArray(members) || members.length < 2) {
    return res.status(400).json({ error: 'Minimum 2 personnes pour une réservation de groupe.' });
  }

  if (members.length > 5) {
    return res.status(400).json({ error: 'Maximum 5 personnes par réservation de groupe.' });
  }

  if (!meet_date || !meet_hour) {
    return res.status(400).json({ error: 'Date et heure requises.' });
  }

  try {
    const [currentUser] = await executeQuery('SELECT id, is_admin, first_name, last_name, email FROM users WHERE id = ?', [req.user.id]);
    if (!currentUser) return res.status(404).json({ message: 'Utilisateur inconnu.' });

    if (!currentUser.is_admin) {
      const upcomingCheck = await checkUserHasUpcomingReservation(req.user.id);
      if (upcomingCheck.hasUpcoming) {
        return res.status(409).json({
          error: 'Réservation existante',
          message: upcomingCheck.message,
          upcomingReservation: upcomingCheck.upcomingReservation
        });
      }
    }

    const groupId = generateId();
    let totalGroupTime = 0;
    let totalGroupPrice = 0;
    const reservationIds = [];
    const memberDetails = [];

    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      const { service1, service2, name, ...opts } = member;

      if (!service1 || !service2 || !name) {
        return res.status(400).json({ error: `Membre ${i + 1}: service et nom requis.` });
      }

      const calc = await utils.calculateTotal({ userId: null, service1, service2, ...opts });
      if (calc.totalTime <= 0) {
        return res.status(400).json({ error: `Membre ${i + 1}: durée invalide.` });
      }

      totalGroupTime += calc.totalTime;
      totalGroupPrice += calc.totalPrice;

      memberDetails.push({
        name,
        service1,
        service2,
        duration: calc.totalTime,
        price: calc.totalPrice
      });
    }

    const memberStartTime = new Date(`${meet_date}T${meet_hour}`);
    let currentStartTime = memberStartTime;

    const check = await utils.checkAvailability(meet_date, meet_hour, totalGroupTime);
    if (!check.available) {
      return res.status(409).json({ 
        message: 'Créneau indisponible pour le groupe complet.', 
        conflictDetails: check,
        totalGroupTime 
      });
    }

    const extra = await utils.getExtraCharge(meet_date, meet_hour);
    if (extra && extra.amount) {
      totalGroupPrice += parseFloat(extra.amount) * members.length;
    }

    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      const { service1, service2, name, ...opts } = member;
      const calc = await utils.calculateTotal({ userId: null, service1, service2, ...opts });

      const memberHour = currentStartTime.toTimeString().slice(0, 5);
      const id = generateId();

      await executeQuery(
        `INSERT INTO reservations (
          id, user_id, service, coupe_service, barbe_service, design_service,
          suplement_lastmeet, suplement_barbe, suplement_design, suplement_rasage,
          details_coupe_degrade_level, details_coupe_hair_color, details_coupe_épaisseur,
          details_barbe_type, details_barbe_trous,
          meet_date, meet_hour, total_minutes, total_price,
          group_id, group_member_name, group_position,
          created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        [
          id, req.user.id, service1.toLowerCase(),
          service1 === 'Coupes' ? service2 : null,
          service1 === 'Barbes' ? service2 : null,
          service1 === 'Design' ? service2 : null,
          String(opts.supplement_lastmeet) === 'true' ? 1 : 0,
          opts.supplement_barbe_type || null,
          opts.supplement_design_type || null,
          String(opts.supplement_rasage_pres) === 'true' ? 1 : 0,
          opts.degrade_level || null, opts.hair_color || null, opts.hair_density || null,
          opts.beard_type || null,
          opts.beard_has_gaps !== undefined ? (opts.beard_has_gaps ? 1 : 0) : null,
          meet_date, memberHour, calc.totalTime, calc.totalPrice,
          groupId, name, i + 1
        ]
      );

      reservationIds.push(id);
      currentStartTime = new Date(currentStartTime.getTime() + calc.totalTime * 60000);
    }

    res.status(201).json({
      message: 'Réservation de groupe créée.',
      groupId,
      reservationIds,
      details: {
        date: meet_date,
        startHour: meet_hour,
        totalDuration: totalGroupTime,
        totalPrice: totalGroupPrice,
        memberCount: members.length,
        members: memberDetails
      }
    });

  } catch (error) {
    console.error('Create group reservation error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/reservations-api/group/:groupId', authentificateToken, async (req, res) => {
  const { groupId } = req.params;

  try {
    const reservations = await executeQuery(
      `SELECT r.*, u.first_name, u.last_name 
       FROM reservations r 
       JOIN users u ON r.user_id = u.id 
       WHERE r.group_id = ? 
       ORDER BY r.group_position ASC`,
      [groupId]
    );

    if (!reservations.length) {
      return res.status(404).json({ message: 'Groupe introuvable.' });
    }

    const [currentUser] = await executeQuery('SELECT id, is_admin FROM users WHERE id = ?', [req.user.id]);
    
    if (reservations[0].user_id !== req.user.id && !currentUser.is_admin) {
      return res.status(403).json({ message: 'Accès non autorisé.' });
    }

    const totalDuration = reservations.reduce((sum, r) => sum + r.total_minutes, 0);
    const totalPrice = reservations.reduce((sum, r) => sum + parseFloat(r.total_price), 0);

    res.json({
      groupId,
      memberCount: reservations.length,
      totalDuration,
      totalPrice,
      reservations
    });

  } catch (error) {
    console.error('Get group reservation error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.get('/reservations-api/:id', authentificateToken, async (req, res) => {
  const reservationId = req.params.id;

  try {
    const [reservation] = await executeQuery('SELECT * FROM reservations WHERE id = ? LIMIT 1', [reservationId]);
    
    if (!reservation) {
      return res.status(404).json({ message: 'Réservation introuvable.' });
    }

    const [currentUser] = await executeQuery('SELECT id, is_admin FROM users WHERE id = ?', [req.user.id]);
    
    if (reservation.user_id !== req.user.id && !currentUser.is_admin) {
      return res.status(403).json({ message: 'Accès non autorisé.' });
    }

    res.json(reservation);

  } catch (error) {
    console.error('Erreur récupération réservation:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

router.delete('/reservations-api/:id', authentificateToken, async (req, res) => {
  const reservationId = req.params.id;
  if (!reservationId) return res.status(400).json({ message: 'ID manquant.' });

  try {
    const [resv, user] = await Promise.all([
      executeQuery('SELECT * FROM reservations WHERE id = ? LIMIT 1', [reservationId]).then(r => r[0]),
      executeQuery('SELECT id, is_admin FROM users WHERE id = ? LIMIT 1', [req.user.id]).then(u => u[0])
    ]);

    if (!resv) return res.status(404).json({ message: 'Réservation introuvable.' });
    if (!user) return res.status(404).json({ message: 'Utilisateur introuvable.' });

    const isOwner = String(resv.user_id) === String(user.id);
    if (!isOwner && !user.is_admin) return res.status(403).json({ message: 'Non autorisé.' });

    const start = new Date(`${resv.meet_date instanceof Date ? resv.meet_date.toISOString().split('T')[0] : resv.meet_date}T${resv.meet_hour}`);
    const now = new Date();
    
    if (new Date(start.getTime() + (resv.total_minutes * 60000)) < now) {
      return res.status(400).json({ message: 'Impossible d\'annuler une réservation passée.' });
    }

    if (isOwner && !user.is_admin) {
      await executeQuery('UPDATE reservations SET is_canceled = 1, canceled_at = NOW(), canceled_by = ? WHERE id = ?', ['user', reservationId]);
      
      const hoursDiff = (start - now) / 36e5;
      const warning = (hoursDiff < 24) ? "Facturation de 50% au prochain RDV." : null;
      
      return res.status(200).json({ message: warning || 'Annulé avec succès.', warning, action: 'marked_as_canceled' });
    } else {
      await executeQuery('DELETE FROM reservations WHERE id = ?', [reservationId]);
      return res.status(200).json({ message: 'Supprimé par admin.', action: 'deleted' });
    }
  } catch (error) {
    console.error('Delete error:', error);
    res.status(500).json({ message: 'Erreur serveur.' });
  }
});

module.exports = router;
