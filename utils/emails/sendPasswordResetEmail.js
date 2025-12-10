const { sendEmail } = require('./emailService');

const sendPasswordResetEmail = async (email, token, baseUrl) => {
  
  // Construction du lien de réinitialisation
  const resetLink = `${baseUrl || process.env.FRONTEND_URL}/#reset-password?token=${token}`;

  // Contenu spécifique du corps du mail
  const bodyContent = `
    <p>Bonjour 👋,</p>

    <p>
      Nous avons reçu une demande de réinitialisation de votre mot de passe pour votre compte 
      <strong>Oihan Barber</strong>.
    </p>

    <p>
      Pour définir un nouveau mot de passe, cliquez sur le bouton ci-dessous :
    </p>

    <div style="text-align:center;margin-top:30px;">
      <a href="${resetLink}" 
        style="display:inline-block;background-color:#6c5ce7;color:white;text-decoration:none;
        padding:12px 25px;border-radius:8px;font-size:16px;font-weight:bold;">
        🔐 Réinitialiser mon mot de passe
      </a>
    </div>

    <p style="font-size:15px;margin-top:25px;color:#555;">
      Ce lien expirera dans <strong>30 minutes</strong> pour des raisons de sécurité.
    </p>

    <p style="font-size:15px;color:#777;">
      Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email.  
      Votre mot de passe actuel restera inchangé.
    </p>

    <p style="margin-top:25px;">
      À bientôt,<br>
      <strong>L’équipe Oihan Barber 💈</strong>
    </p>
  `;

  // Appel au service générique
  return await sendEmail({
    to: email,
    subject: '🔒 Réinitialisation de votre mot de passe – Oihan Barber',
    title: 'Réinitialisation de mot de passe 🔒',
    titleColor: '#6c5ce7',
    htmlContent: bodyContent
  });
};

module.exports = sendPasswordResetEmail;