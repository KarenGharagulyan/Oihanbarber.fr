const { sendEmail } = require('./utils/emailService');

const sendCancelReservationEmail = async (email, first_name, last_name, { meet_date, meet_hour, service1, service2 }) => {
  
  const bodyContent = `
    <p>Bonjour <strong>${first_name} ${last_name}</strong> 👋,</p>

    <p>
      Nous confirmons que votre rendez-vous prévu chez <strong>Oihan Barber</strong> a bien été annulé.
    </p>

    <h3 style="color:#6c5ce7;margin-top:25px;">🗓️ Détails de la réservation annulée</h3>
    <ul style="font-size:15px;line-height:1.8;margin-left:20px;">
      <li><strong>Date :</strong> ${meet_date}</li>
      <li><strong>Heure :</strong> ${meet_hour}</li>
      <li><strong>Service :</strong> ${service1} – ${service2}</li>
    </ul>

    <p style="margin-top:15px;">
      Vous pouvez à tout moment planifier un nouveau rendez-vous sur notre site selon vos disponibilités.
    </p>

    <div style="text-align:center;margin-top:30px;">
      <a href="${process.env.FRONTEND_URL}/#reservations" 
         style="display:inline-block;background-color:#6c5ce7;color:white;text-decoration:none;padding:12px 25px;border-radius:8px;font-size:16px;font-weight:bold;">
        💈 Réserver un nouveau créneau
      </a>
    </div>

    <p style="margin-top:25px;">
      À très bientôt dans notre salon,<br>
      <strong>L’équipe Oihan Barber 💈</strong>
    </p>
  `;

  return await sendEmail({
    to: email,
    subject: '❌ Votre rendez-vous a été annulé – Oihan Barber',
    title: 'Rendez-vous annulé ❌',
    titleColor: '#e74c3c',
    htmlContent: bodyContent
  });
};

module.exports = sendCancelReservationEmail;