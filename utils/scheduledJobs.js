const { executeQuery } = require('./dbconnect');
const sendReminderEmail = require('./emails/sendReminderEmail');

const sendTwoWeekReminders = async () => {
  const twoWeeksAgo = new Date();
  twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);
  const twoWeeksAgoStr = twoWeeksAgo.toISOString().split('T')[0];
  
  const threeWeeksAgo = new Date();
  threeWeeksAgo.setDate(threeWeeksAgo.getDate() - 21);
  const threeWeeksAgoStr = threeWeeksAgo.toISOString().split('T')[0];

  try {
    const query = `
      SELECT 
        u.id, u.email, u.first_name, u.last_name,
        MAX(r.meet_date) as last_visit_date,
        DATEDIFF(CURDATE(), MAX(r.meet_date)) as days_since_last_visit
      FROM users u
      INNER JOIN reservations r ON u.id = r.user_id
      WHERE r.is_canceled = 0
        AND CONCAT(r.meet_date, ' ', r.meet_hour) < NOW()
      GROUP BY u.id, u.email, u.first_name, u.last_name
      HAVING MAX(r.meet_date) BETWEEN ? AND ?
        AND u.id NOT IN (
          SELECT DISTINCT user_id 
          FROM reminder_logs 
          WHERE reminder_type = 'two_week' 
            AND sent_at > DATE_SUB(NOW(), INTERVAL 7 DAY)
        )
    `;
    
    const usersToRemind = await executeQuery(query, [threeWeeksAgoStr, twoWeeksAgoStr]);
    
    const results = {
      total: usersToRemind.length,
      sent: 0,
      failed: 0,
      errors: []
    };

    for (const user of usersToRemind) {
      try {
        const success = await sendReminderEmail(
          user.email, 
          user.first_name, 
          user.last_name, 
          user.days_since_last_visit
        );
        
        if (success) {
          await executeQuery(
            'INSERT INTO reminder_logs (user_id, reminder_type, sent_at) VALUES (?, ?, NOW())',
            [user.id, 'two_week']
          );
          results.sent++;
        } else {
          results.failed++;
          results.errors.push({ userId: user.id, error: 'Email send failed' });
        }
      } catch (err) {
        results.failed++;
        results.errors.push({ userId: user.id, error: err.message });
      }
    }

    return results;
  } catch (error) {
    console.error('Error in sendTwoWeekReminders:', error);
    throw error;
  }
};

module.exports = { sendTwoWeekReminders };
