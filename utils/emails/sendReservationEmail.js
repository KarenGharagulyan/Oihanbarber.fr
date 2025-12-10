const path = require('path');
const { sendEmail } = require('./emailService');

const generateGoogleCalendarUrl = (meet_date, meet_hour, totalTime, service1, service2) => {
  const [hours, minutes] = meet_hour.split(':').map(Number);
  const startDate = new Date(`${meet_date}T${meet_hour}:00`);
  const endDate = new Date(startDate.getTime() + totalTime * 60000);
  
  const formatDate = (date) => {
    return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  };
  
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Rendez-vous Oihan Barber - ${service1} ${service2}`,
    dates: `${formatDate(startDate)}/${formatDate(endDate)}`,
    details: `Service: ${service1} - ${service2}\nDurée: ${totalTime} minutes\n\nMerci d'arriver 15 minutes avant votre rendez-vous.`,
    location: '7 Avenue Charles Floquet, 64200 Biarritz, France',
    ctz: 'Europe/Paris'
  });
  
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

const sendReservationEmail = async (email, first_name, last_name, { service1, service2, meet_date, meet_hour, totalTime, totalPrice, reservationId }) => {
  
  const cancelUrl = `${process.env.FRONTEND_URL}/cancel/${reservationId}`;
  const settingsUrl = `${process.env.FRONTEND_URL}/account`;
  const googleCalendarUrl = generateGoogleCalendarUrl(meet_date, meet_hour, totalTime, service1, service2);

  const bodyContent = `
    <p>Bonjour <strong>${first_name} ${last_name}</strong> 👋,</p>

    <p>
      Merci d’avoir réservé chez <strong>Oihan Barber</strong> ! Votre rendez-vous a bien été enregistré.
    </p>

    <h3 style="color:#6c5ce7;margin-top:25px;">🗓️ Détails de votre rendez-vous</h3>
    <ul style="font-size:15px;line-height:1.8;margin-left:20px;">
      <li><strong>Date :</strong> ${meet_date}</li>
      <li><strong>Heure :</strong> ${meet_hour}</li>
      <li><strong>Service :</strong> ${service1} – ${service2}</li>
      <li><strong>Durée estimée :</strong> ${totalTime} minutes</li>
      <li><strong>Prix total :</strong> ${parseFloat(totalPrice).toFixed(2)} €</li>
    </ul>

    <p style="margin-top:15px;">
      ⚠️ <strong>Merci d’arriver 15 minutes avant</strong> votre rendez-vous.<br>
      <strong>Tout retard de plus de 5 minutes</strong> entraîne l’annulation automatique.
    </p>

    <div style="text-align:center;margin-top:30px;">
      <img src="cid:batiment.png" alt="Photo du bâtiment Oihan Barber" style="max-width:100%;border-radius:10px;margin-bottom:15px;">
    </div>

    <h3 style="color:#6c5ce7;margin-top:25px;">📍 Comment nous trouver</h3>
    <p style="font-size:15px;line-height:1.8;">
       7 avenue Charles Floquet, 64200 Biarritz
    </p>

    <div style="text-align:center;margin-top:30px;">
      <a href="${googleCalendarUrl}" 
        style="display:inline-block;background-color:#4285f4;color:white;text-decoration:none;padding:12px 25px;border-radius:8px;font-size:16px;font-weight:bold;margin-right:10px;">
        📅 Ajouter à Google Calendar
      </a>
      <a href="${cancelUrl}" 
        style="display:inline-block;background-color:#e74c3c;color:white;text-decoration:none;padding:12px 25px;border-radius:8px;font-size:16px;font-weight:bold;">
        ❌ Annuler ma réservation
      </a>
    </div>

    <p style="margin-top:25px;">
      À très bientôt dans notre salon,<br>
      <strong>L’équipe Oihan Barber 💈</strong>
    </p>
  `;

  return await sendEmail({
    to: email,
    subject: '💈 Confirmation de votre rendez-vous – Oihan Barber',
    title: 'Votre rendez-vous est confirmé 💇‍♂️',
    titleColor: '#6c5ce7',
    htmlContent: bodyContent,
    attachments: [
      {
        filename: 'batiment.png',
        path: path.join(__dirname, '..', 'public', 'assets', 'batiment.png'),
        cid: 'batiment.png'
      }
    ]
  });
};

module.exports = sendReservationEmail;
