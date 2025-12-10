const { executeQuery } = require('./dbconnect');

const rateLimitStore = new Map();

const RATE_LIMIT_WINDOW = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 30;
const RESERVATION_COOLDOWN = 5 * 60 * 1000;

const cleanupOldEntries = () => {
  const now = Date.now();
  for (const [key, data] of rateLimitStore.entries()) {
    if (now - data.windowStart > RATE_LIMIT_WINDOW * 2) {
      rateLimitStore.delete(key);
    }
  }
};

setInterval(cleanupOldEntries, 60000);

const rateLimitMiddleware = (req, res, next) => {
  const identifier = req.user?.id || req.ip;
  const now = Date.now();
  
  let data = rateLimitStore.get(identifier);
  
  if (!data || now - data.windowStart > RATE_LIMIT_WINDOW) {
    data = { windowStart: now, count: 1 };
    rateLimitStore.set(identifier, data);
    return next();
  }
  
  data.count++;
  
  if (data.count > MAX_REQUESTS_PER_WINDOW) {
    return res.status(429).json({
      error: 'Trop de requêtes',
      message: 'Vous avez effectué trop de requêtes. Veuillez patienter avant de réessayer.',
      retryAfter: Math.ceil((RATE_LIMIT_WINDOW - (now - data.windowStart)) / 1000)
    });
  }
  
  next();
};

const checkReservationCooldown = async (userId) => {
  if (!userId) return { allowed: true };
  
  try {
    const query = `
      SELECT created_at 
      FROM reservations 
      WHERE user_id = ? 
        AND is_canceled = 0
      ORDER BY created_at DESC 
      LIMIT 1
    `;
    
    const [lastReservation] = await executeQuery(query, [userId]);
    
    if (!lastReservation) {
      return { allowed: true };
    }
    
    const lastCreatedAt = new Date(lastReservation.created_at).getTime();
    const now = Date.now();
    const timeSinceLastReservation = now - lastCreatedAt;
    
    if (timeSinceLastReservation < RESERVATION_COOLDOWN) {
      const remainingTime = Math.ceil((RESERVATION_COOLDOWN - timeSinceLastReservation) / 1000);
      return {
        allowed: false,
        message: `Veuillez patienter ${remainingTime} secondes avant de créer une nouvelle réservation.`,
        remainingSeconds: remainingTime
      };
    }
    
    return { allowed: true };
  } catch (error) {
    console.error('Error checking reservation cooldown:', error);
    return { allowed: true };
  }
};

const checkDuplicateReservation = async (userId, meetDate, meetHour) => {
  if (!userId) return { isDuplicate: false };
  
  try {
    const query = `
      SELECT id 
      FROM reservations 
      WHERE user_id = ? 
        AND meet_date = ? 
        AND meet_hour = ?
        AND is_canceled = 0
      LIMIT 1
    `;
    
    const [existing] = await executeQuery(query, [userId, meetDate, meetHour]);
    
    if (existing) {
      return {
        isDuplicate: true,
        message: 'Vous avez déjà une réservation à cette date et heure.',
        existingReservationId: existing.id
      };
    }
    
    return { isDuplicate: false };
  } catch (error) {
    console.error('Error checking duplicate reservation:', error);
    return { isDuplicate: false };
  }
};

const checkUserHasUpcomingReservation = async (userId) => {
  if (!userId) return { hasUpcoming: false };
  
  try {
    const query = `
      SELECT id, meet_date, meet_hour 
      FROM reservations 
      WHERE user_id = ? 
        AND is_canceled = 0
        AND CONCAT(meet_date, ' ', meet_hour) > NOW()
      ORDER BY meet_date ASC, meet_hour ASC
      LIMIT 1
    `;
    
    const [upcoming] = await executeQuery(query, [userId]);
    
    if (upcoming) {
      return {
        hasUpcoming: true,
        message: 'Vous avez déjà une réservation à venir. Veuillez l\'annuler avant d\'en créer une nouvelle.',
        upcomingReservation: {
          id: upcoming.id,
          date: upcoming.meet_date,
          hour: upcoming.meet_hour
        }
      };
    }
    
    return { hasUpcoming: false };
  } catch (error) {
    console.error('Error checking upcoming reservation:', error);
    return { hasUpcoming: false };
  }
};

module.exports = {
  rateLimitMiddleware,
  checkReservationCooldown,
  checkDuplicateReservation,
  checkUserHasUpcomingReservation
};
