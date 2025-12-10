// utils/emailService.js
const nodemailer = require('nodemailer');

// 1. Configuration unique du transporteur
const transporter = nodemailer.createTransport({
  service: 'Gmail',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

/**
 * Génère le HTML complet en injectant le contenu spécifique dans le template global
 * @param {string} title - Le titre principal (H1)
 * @param {string} titleColor - La couleur du titre (ex: #6c5ce7, #e74c3c)
 * @param {string} bodyContent - Le contenu HTML spécifique au mail
 * @returns {string} Le HTML complet
 */
const getEmailTemplate = (title, titleColor, bodyContent) => {
  const currentYear = new Date().getFullYear();
  
  return `
    <div style="font-family:Arial, sans-serif; background-color:#f8f8f8; padding:20px;">
      <div style="max-width:600px;margin:auto;background:white;padding:35px;border-radius:12px;box-shadow:0 4px 12px rgba(0,0,0,0.08);">
        <h1 style="color:${titleColor};text-align:center;">${title}</h1>
        
        <div style="font-size:16px;line-height:1.6;margin-top:20px;">
          ${bodyContent}
        </div>

        <hr style="margin:30px 0;border:none;border-top:1px solid #eee;">

        <p style="font-size:13px;color:#999;text-align:center;">
          © ${currentYear} Oihan Barber – Le style à la perfection.
        </p>
      </div>
    </div>
  `;
};

/**
 * Fonction générique d'envoi d'email
 */
const sendEmail = async ({ to, subject, title, titleColor = '#6c5ce7', htmlContent, attachments = [] }) => {
  try {
    const fullHtml = getEmailTemplate(title, titleColor, htmlContent);

    const mailOptions = {
      from: `"Oihan Barber" <${process.env.MAIL_USER}>`,
      to,
      subject,
      html: fullHtml,
      attachments,
    };

    await transporter.sendMail(mailOptions);
    return true;
  } catch (err) {
    console.error(`❌ Erreur lors de l'envoi de l'email "${subject}":`, err);
    return false;
  }
};

module.exports = { sendEmail };