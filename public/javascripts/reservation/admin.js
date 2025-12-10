// reservation/admin.js
import { saveToLocalStorage, getFromLocalStorage } from './storage.js';
import { buildStartEnd } from './utils.js';
import { nameMapping } from './constants.js';

let adminReservingFor = null;
let _reservationsCache = [];

export async function loadClientReservationsForAdmin(userId) {
  const introContainer = document.querySelector('.introduction-container');
  if (!introContainer) return;

  try {
    introContainer.innerHTML = `
      <div style="display: flex; justify-content: center; align-items: center; padding: 40px;">
        <div style="text-align: center;">
          <div style="border: 4px solid #f3f3f3; border-top: 4px solid #603AC4; border-radius: 50%; width: 40px; height: 40px; animation: spin 2s linear infinite; margin: 0 auto;"></div>
          <p style="color: #666; margin-top: 20px;">Chargement des réservations du client...</p>
        </div>
      </div>
      <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
    `;

    const response = await fetch(`/reservations-api/user/${userId}`, {
      headers: {
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    let reservations = [];

    if (Array.isArray(data)) {
      reservations = data;
    } else if (data.reservations && Array.isArray(data.reservations)) {
      reservations = data.reservations;
    } else if (data.data && Array.isArray(data.data)) {
      reservations = data.data;
    }

    renderClientReservationsForAdmin(reservations);
    _reservationsCache = reservations;
  } catch (error) {
    console.error('❌ Erreur chargement réservations client:', error);

    introContainer.innerHTML = `
      <div style="text-align: center; padding: 40px; color: #e74c3c;">
        <div style="font-size: 48px; margin-bottom: 20px;">⚠️</div>
        <h3>Erreur de chargement</h3>
        <p style="color: #666; margin: 16px 0;">
          ${error.message === 'HTTP 404' ? 'Utilisateur introuvable' : 'Impossible de charger les réservations'}
        </p>
        <button
          onclick="window.location.href='/#users'"
          style="background: #603AC4; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; margin-top: 16px;">
          Retour à la liste
        </button>
      </div>
    `;
  }
}

export function renderClientReservationsForAdmin(reservations) {
  const introContainer = document.querySelector('.introduction-container');
  if (!introContainer) return;

  const clientName = adminReservingFor
    ? `${adminReservingFor.firstName} ${adminReservingFor.lastName}`
    : 'le client';

  if (!Array.isArray(reservations) || reservations.length === 0) {
    introContainer.innerHTML = `
      <div class="no-reservations admin-view">
        <div class="icon-container">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
        </div>
        <h3>Aucune réservation pour ${clientName}</h3>
        <p>Ce client n'a pas encore d'historique de réservations.</p>
      </div>
    `;
    return;
  }

  const now = new Date();
  const upcoming = [];
  const past = [];

  reservations.forEach((r, index) => {
    const { start, end } = buildStartEnd(r);

    if (!end) {
      console.warn(`⚠️ Réservation ${index} sans date valide:`, r);
      return;
    }

    if (end > now) {
      upcoming.push({ r, dt: end });
    } else {
      past.push({ r, dt: end });
    }
  });

  upcoming.sort((a, b) => a.dt - b.dt);
  past.sort((a, b) => b.dt - a.dt);

  const mappings = {
    service: { 'coupe': 'Coupe', 'barbe': 'Barbe', 'design': 'Design', 'coupes':'Coupes','barbes':'Barbes','designs':'Design' },
    coupe_service: { 'avechaut': 'Dégradé + haut au ciseaux', 'ciseaux': 'Coupe aux ciseaux seulement', 'sanshaut': 'Dégradé sans couper le haut' },
    barbe_service: { 'courtemoyenne': 'Barbe courte-moyenne', 'longue': 'Barbe longue', 'rasage': 'Rasage de près', 'boucmoustache': 'Bouc + moustache', 'moustache': 'Moustache ou Bouc' },
    design_service: { 'petit': 'Petit design', 'moyen': 'Moyen design', 'grand': 'Grand design', 'surmesure': 'Design sur mesure' }
  };

  const fmtDateFR = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    timeZone: 'Europe/Paris'
  });

  const fmtTimeFR = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Paris'
  });

  const cardHTML = (reservation) => {
    if (!reservation) return '';

    if (reservation.is_canceled || reservation.is_canceled === 1 || reservation.isCanceled) {
      return '';
    }

    const { start, end } = buildStartEnd(reservation);
    let formattedDate = 'Non spécifié';

    if (start) {
      const d = fmtDateFR.format(start);
      formattedDate = d.charAt(0).toUpperCase() + d.slice(1);
    }

    let formattedRange = 'Heure non spécifiée';
    if (start && end) {
      const s = fmtTimeFR.format(start);
      const e = fmtTimeFR.format(end);
      formattedRange = `De ${s} à ${e}`;
    } else if (start) {
      formattedRange = `À ${fmtTimeFR.format(start)}`;
    }

    const detailsItems = [];
    if (reservation.details_coupe_degrade_level) {
      const mappedDegrade = nameMapping[reservation.details_coupe_degrade_level] || reservation.details_coupe_degrade_level;
      detailsItems.push(`<li>🔳 Dégradé : ${mappedDegrade}</li>`);
    }

    if (reservation.details_coupe_hair_color) {
      const mappedColor = nameMapping[reservation.details_coupe_hair_color] || reservation.details_coupe_hair_color;
      detailsItems.push(`<li>🎨 Couleur : ${mappedColor}</li>`);
    }

    if (reservation.details_coupe_épaisseur) {
      const mappedDensity = nameMapping[reservation.details_coupe_épaisseur] || reservation.details_coupe_épaisseur;
      detailsItems.push(`<li>💇 Épaisseur : ${mappedDensity}</li>`);
    }

    const supplements = [];
    if (reservation.suplement_barbe && reservation.suplement_barbe !== "aucune") {
      supplements.push(formatName('barbe_service', reservation.suplement_barbe || 'courtemoyenne', mappings));
    }

    if (reservation.suplement_design && reservation.suplement_design !== "aucune") {
      supplements.push(formatName('design_service', reservation.suplement_design || '', mappings));
    }

    if (reservation.suplement_rasage === 1) supplements.push('Rasage de près');
    if (reservation.suplement_lastmeet === 1) supplements.push('+2 mois');

    const isPast = end && end.getTime() < now.getTime();

    return `
      <div class="select-container">
        <div class="select-header">
          <div class="left">
            <div class="name">
              <h2>${formattedDate}</h2>
              <p>${formattedRange}</p>
            </div>
          </div>
          <svg width="38" height="22" viewBox="0 0 38 22" fill="none">
            <path d="M17.2322 20.7678C18.2085 21.7441 19.7915 21.7441 20.7678 20.7678L36.6777 4.85787C37.654 3.88156 37.654 2.29864 36.6777 1.32233C35.7014 0.346022 34.1184 0.346021 33.1421 1.32233L19 15.4645L4.85787 1.32233C3.88156 0.346018 2.29864 0.346018 1.32233 1.32233C0.346021 2.29864 0.346021 3.88155 1.32233 4.85786L17.2322 20.7678ZM19 17L16.5 17L16.5 19L19 19L21.5 19L21.5 17L19 17Z" fill="#603AC4"/>
          </svg>
        </div>
        <div class="select-content">
          <ul>
            <li>📅 Service : ${formatName('service', reservation.service, mappings)}</li>
            ${reservation.coupe_service ? `<li>✂️ Type : ${reservation.coupe_service}</li>` : ""}
            ${detailsItems.length ? detailsItems.join("") : ""}
            ${supplements.length ? `<li>✨ Suppléments : ${supplements.join(", ")}</li>` : ""}
            ${reservation.total_price ? `<li>💵 Prix : ${reservation.total_price}€</li>` : ""}
            ${reservation.total_minutes ? `<li>⏱️ Durée : ${reservation.total_minutes} minutes</li>` : ""}
            ${reservation.additional_details ? `<li>📋 Notes : ${reservation.additional_details}</li>` : ""}
          </ul>
          <div class="reservation-actions">
            <button type="button" class="repeat-btn" data-id="${reservation.id}">Refaire cette prestation</button>
          </div>
        </div>
      </div>
    `;
  };

  const upcomingHTML = upcoming.length
    ? upcoming.map(({ r }) => cardHTML(r)).join('')
    : `<p>Aucun rendez-vous à venir.</p>`;

  const pastHTML = past.length > 0
    ? past.slice(0, 4).map(({ r }) => cardHTML(r)).join('')
    : `<p>Aucun ancien rendez-vous.</p>`;

  introContainer.innerHTML = `
    <div class="reservations-group upcoming">
      <h4>Rendez-vous à venir</h4>
      ${upcomingHTML}
    </div>
    <div class="reservations-group past" style="margin-top:24px;">
      <h4>Anciens rendez-vous</h4>
      ${pastHTML}
    </div>
  `;

  initializeSelectContainers(introContainer);
}

export async function checkAdminReservation() {
  const stored = sessionStorage.getItem('adminReservationFor');

  if (stored) {
    try {
      adminReservingFor = JSON.parse(stored);

      const introContainer = document.querySelector('.introduction-container');
      if (introContainer) introContainer.style.display = "flex";

      document.querySelectorAll('.step-container').forEach(step => step.style.display = "none");
      document.querySelector('.step-view-container').style.display = "none";

      displayAdminReservationBanner();
      await loadClientReservationsForAdmin(adminReservingFor.userId);
    } catch (e) {
      console.error('Erreur parsing adminReservationFor:', e);
      sessionStorage.removeItem('adminReservationFor');
    }
  }
}

export function displayAdminReservationBanner() {
  if (!adminReservingFor) return;

  let headerParagraph = document.querySelector('#reservation-form .header');
  if (!headerParagraph) {
    console.warn('⚠️ Header non trouvé pour le bandeau admin');
    return;
  }

  let banner = document.querySelector('.admin-reservation-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'admin-reservation-banner';
    banner.innerHTML = `
      <div>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
          <circle cx="12" cy="7" r="4"></circle>
        </svg>
        <div>
          <strong style="font-size: 16px;">Réservation pour : ${adminReservingFor.firstName} ${adminReservingFor.lastName}</strong>
        </div>
      </div>
      <button class="cancel-admin-reservation">Annuler</button>
    `;

    headerParagraph.parentElement.insertBefore(banner, headerParagraph);

    banner.querySelector('.cancel-admin-reservation').addEventListener('click', () => {
      if (confirm('Annuler la réservation pour cet utilisateur ?')) {
        sessionStorage.removeItem('adminReservationFor');
        adminReservingFor = null;
        banner.remove();
        window.location.href = '/account#users';
      }
    });

    const cancelBtn = banner.querySelector('.cancel-admin-reservation');
    cancelBtn.addEventListener('mouseenter', () => {
      cancelBtn.style.background = 'rgba(255, 255, 255, 0.3)';
    });

    cancelBtn.addEventListener('mouseleave', () => {
      cancelBtn.style.background = 'rgba(255, 255, 255, 0.2)';
    });
  }
}
