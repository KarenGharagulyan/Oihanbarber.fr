const { sendEmail } = require('./emailService');

const sendReminderEmail = async (email, first_name, last_name, daysSinceLastVisit) => {
  const bookingUrl = `${process.env.FRONTEND_URL}`;

  const bodyContent = `
    <p>Bonjour <strong>${first_name} ${last_name}</strong> 👋,</p>

    <p>
      Cela fait <strong>${daysSinceLastVisit} jours</strong> depuis votre dernière visite chez <strong>Oihan Barber</strong> !
    </p>

    <p>
      Il est peut-être temps de prendre soin de vous et de rafraîchir votre coupe ou votre barbe. 
      Notre équipe vous attend avec plaisir pour vous offrir un moment de détente et de style.
    </p>

    <h3 style="color:#6c5ce7;margin-top:25px;">💈 Pourquoi nous choisir ?</h3>
    <ul style="font-size:15px;line-height:1.8;margin-left:20px;">
      <li>Des coupes précises et tendance</li>
      <li>Une ambiance conviviale et détendue</li>
      <li>Des produits de qualité pour vos cheveux et votre barbe</li>
      <li>Réservation en ligne simple et rapide</li>
    </ul>

    <div style="text-align:center;margin-top:30px;">
      <a href="${bookingUrl}" 
        style="display:inline-block;background-color:#6c5ce7;color:white;text-decoration:none;padding:15px 35px;border-radius:8px;font-size:18px;font-weight:bold;">
        📅 Réserver maintenant
      </a>
    </div>

    <h3 style="color:#6c5ce7;margin-top:30px;">📍 Nous retrouver</h3>
    <p style="font-size:15px;line-height:1.8;">
      7 Avenue Charles Floquet, 64200 Biarritz
    </p>

    <p style="margin-top:25px;">
      À très bientôt dans notre salon,<br>
      <strong>L'équipe Oihan Barber 💈</strong>
    </p>

    <p style="font-size:12px;color:#999;margin-top:30px;text-align:center;">
      Si vous ne souhaitez plus recevoir ces rappels, vous pouvez gérer vos préférences dans votre espace client.
    </p>
  `;

  return await sendEmail({
    to: email,
    subject: '💈 On vous attend chez Oihan Barber !',
    title: 'Votre prochaine coupe vous attend 💇‍♂️',
    titleColor: '#6c5ce7',
    htmlContent: bodyContent
  });
};

module.exports = sendReminderEmail;
