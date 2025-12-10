const { sendEmail } = require('./emailService');

const sendWelcomeEmail = async (email, first_name, last_name) => {
  const bodyContent = `
    <p>Bonjour <strong>${first_name} ${last_name}</strong> 👋,</p>

    <p>
      Toute l’équipe <strong>Oihan Barber</strong> est ravie de vous accueillir parmi ses membres !
      Vous venez de rejoindre un espace où le style, le soin et l’expérience client sont au cœur de tout ce que nous faisons.
    </p>

    <p>À travers notre plateforme, vous pouvez dès maintenant :</p>

    <ul style="margin:15px 0 25px 20px;line-height:1.8;font-size:15px;">
      <li>Réserver votre coupe ou soin en ligne facilement 💇‍♂️</li>
      <li>Découvrir nos services et nos barbiers passionnés ✂️</li>
      <li>Profiter d’offres exclusives réservées à nos membres 🎁</li>
    </ul>

    <p>Nous avons hâte de vous offrir une expérience coiffure unique, à votre image.</p>

    <p style="margin-top:25px;">
      À très bientôt,<br>
      <strong>L’équipe Oihan Barber 💈</strong>
    </p>
  `;

  return await sendEmail({
    to: email,
    subject: '💈 Bienvenue chez Oihan Barber – Votre style commence ici',
    title: 'Bienvenue chez Oihan Barber 💈',
    titleColor: '#6c5ce7',
    htmlContent: bodyContent
  });
};

module.exports = sendWelcomeEmail;