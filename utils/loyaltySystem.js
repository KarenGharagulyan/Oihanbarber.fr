const { executeQuery } = require('./dbconnect');

const POINTS_PER_VISIT = 10;
const POINTS_FOR_FREE_SERVICE = 100;

const getLoyaltyStatus = async (userId) => {
  if (!userId) return null;

  try {
    const [user] = await executeQuery(
      'SELECT id, first_name, last_name, loyalty_points, total_visits FROM users WHERE id = ?',
      [userId]
    );

    if (!user) return null;

    const points = user.loyalty_points || 0;
    const visits = user.total_visits || 0;
    const pointsToNextReward = POINTS_FOR_FREE_SERVICE - (points % POINTS_FOR_FREE_SERVICE);
    const availableRewards = Math.floor(points / POINTS_FOR_FREE_SERVICE);

    let tier = 'Bronze';
    if (visits >= 50) tier = 'Platine';
    else if (visits >= 25) tier = 'Or';
    else if (visits >= 10) tier = 'Argent';

    return {
      userId,
      points,
      totalVisits: visits,
      tier,
      pointsToNextReward,
      availableRewards,
      nextRewardAt: POINTS_FOR_FREE_SERVICE
    };
  } catch (error) {
    console.error('Error getting loyalty status:', error);
    return null;
  }
};

const awardPoints = async (userId, points = POINTS_PER_VISIT, reason = 'visit') => {
  if (!userId) return { success: false, message: 'User ID required' };

  try {
    await executeQuery(
      `UPDATE users 
       SET loyalty_points = COALESCE(loyalty_points, 0) + ?,
           total_visits = COALESCE(total_visits, 0) + 1
       WHERE id = ?`,
      [points, userId]
    );

    await executeQuery(
      `INSERT INTO loyalty_history (user_id, points, reason, created_at) 
       VALUES (?, ?, ?, NOW())`,
      [userId, points, reason]
    );

    const status = await getLoyaltyStatus(userId);
    return { success: true, pointsAwarded: points, newStatus: status };
  } catch (error) {
    console.error('Error awarding points:', error);
    return { success: false, message: error.message };
  }
};

const redeemReward = async (userId) => {
  if (!userId) return { success: false, message: 'User ID required' };

  try {
    const status = await getLoyaltyStatus(userId);
    
    if (!status || status.availableRewards < 1) {
      return { 
        success: false, 
        message: `Points insuffisants. Vous avez ${status?.points || 0} points, il en faut ${POINTS_FOR_FREE_SERVICE}.` 
      };
    }

    await executeQuery(
      `UPDATE users 
       SET loyalty_points = loyalty_points - ?
       WHERE id = ?`,
      [POINTS_FOR_FREE_SERVICE, userId]
    );

    await executeQuery(
      `INSERT INTO loyalty_history (user_id, points, reason, created_at) 
       VALUES (?, ?, 'reward_redeemed', NOW())`,
      [userId, -POINTS_FOR_FREE_SERVICE]
    );

    const newStatus = await getLoyaltyStatus(userId);
    return { 
      success: true, 
      message: 'Récompense utilisée avec succès!',
      pointsUsed: POINTS_FOR_FREE_SERVICE,
      newStatus 
    };
  } catch (error) {
    console.error('Error redeeming reward:', error);
    return { success: false, message: error.message };
  }
};

const getLoyaltyHistory = async (userId, limit = 20) => {
  if (!userId) return [];

  try {
    const history = await executeQuery(
      `SELECT id, points, reason, created_at 
       FROM loyalty_history 
       WHERE user_id = ? 
       ORDER BY created_at DESC 
       LIMIT ?`,
      [userId, limit]
    );

    return history.map(h => ({
      ...h,
      description: getReasonDescription(h.reason, h.points)
    }));
  } catch (error) {
    console.error('Error getting loyalty history:', error);
    return [];
  }
};

const getReasonDescription = (reason, points) => {
  const descriptions = {
    'visit': `+${points} points - Visite`,
    'bonus': `+${points} points - Bonus`,
    'referral': `+${points} points - Parrainage`,
    'reward_redeemed': `${points} points - Récompense utilisée`,
    'admin_adjustment': `${points > 0 ? '+' : ''}${points} points - Ajustement admin`
  };
  return descriptions[reason] || `${points > 0 ? '+' : ''}${points} points`;
};

const processCompletedReservation = async (reservationId) => {
  try {
    const [reservation] = await executeQuery(
      `SELECT r.id, r.user_id, r.total_price, r.loyalty_points_awarded
       FROM reservations r
       WHERE r.id = ? AND r.is_canceled = 0`,
      [reservationId]
    );

    if (!reservation) {
      return { success: false, message: 'Reservation not found' };
    }

    if (reservation.loyalty_points_awarded) {
      return { success: false, message: 'Points already awarded for this reservation' };
    }

    const result = await awardPoints(reservation.user_id, POINTS_PER_VISIT, 'visit');

    if (result.success) {
      await executeQuery(
        'UPDATE reservations SET loyalty_points_awarded = 1 WHERE id = ?',
        [reservationId]
      );
    }

    return result;
  } catch (error) {
    console.error('Error processing completed reservation:', error);
    return { success: false, message: error.message };
  }
};

module.exports = {
  getLoyaltyStatus,
  awardPoints,
  redeemReward,
  getLoyaltyHistory,
  processCompletedReservation,
  POINTS_PER_VISIT,
  POINTS_FOR_FREE_SERVICE
};
