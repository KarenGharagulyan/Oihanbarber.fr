// reservation/navigation.js
import { saveToLocalStorage, getFromLocalStorage, clearReservationStorage, getParam } from './storage.js';
import { updateEstimates, displayEstimatedDuration } from './estimation.js';
import { displayAdminReservationBanner } from './admin.js';
import { renderStep1Options } from './steps/step1.js';
import { renderStep2Options } from './steps/step2.js';
import { initStep3Functionality } from './steps/step3.js';
import { initStep4Functionality } from './steps/step4.js';
import { initStep5Functionality } from './steps/step5.js';

// Variables globales
let selectedSlot = null;
let _reservationsCache = [];
let _pastItems = [];
let _pastIndex = 0;
const PAST_CHUNK = 4;
let introContainer = document.querySelector('.introduction-container');
let stepContainers = [
  document.querySelector('.step-1-container'),
  document.querySelector('.step-2-container'),
  document.querySelector('.step-3-container'),
  document.querySelector('.step-4-container'),
  document.querySelector('.step-5-container')
];
let stepView = document.querySelector('.step-view-container');
let headerParagraph = document.querySelector('#reservation-form .header p.description');
let footerContainer = document.querySelector('#reservation-form .footer');
let btnRight = document.querySelector('#reservation-form .footer .right');
let btnLeft = null;
let selectedDate = null;

// Dans reservation/navigation.js

// Affiche uniquement l'introduction (Version Robuste)
export function showIntroductionOnly() {
  // 1. On re-sélectionne les éléments pour être sûr qu'ils existent
  const intro = document.querySelector('.introduction-container');
  const steps = [
      document.querySelector('.step-1-container'),
      document.querySelector('.step-2-container'),
      document.querySelector('.step-3-container'),
      document.querySelector('.step-4-container'),
      document.querySelector('.step-5-container')
  ];
  const sv = document.querySelector('.step-view-container');
  const btn = document.querySelector('#reservation-form .footer .right');
  const headerP = document.querySelector('#reservation-form .header p.description');

  // 2. Afficher l'intro
  if (intro) intro.style.display = "flex";

  // 3. Cacher toutes les étapes
  steps.forEach(step => {
      if (step) step.style.display = "none";
  });

  // 4. Cacher la barre de progression
  if (sv) sv.style.display = "none";

  // 5. Nettoyage technique
  hideEstimation();
  removeBackButton();
  saveToLocalStorage('current_step', '0');

  // 6. Reset du bouton "Réserver dès maintenant"
  if (btn) {
    btn.textContent = "Réserver dès maintenant";
    btn.style.width = ""; // Enlever le 50%
    btn.classList.remove('disabled');
  }

  // 7. Reset du texte d'en-tête
  if (headerP) {
    headerP.textContent = "Choisissez le service qui vous convient.";
  }

  // 8. Remonter en haut de page
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Crée un bouton "Précédent"
export function createBackButton() {
  if (!btnLeft && footerContainer) {
    btnLeft = document.createElement('button');
    btnLeft.className = 'left';
    btnLeft.textContent = 'Précédent';
    btnLeft.style.width = '50%';
    footerContainer.insertBefore(btnLeft, btnRight);
    
    btnLeft.addEventListener('click', (e) => {
      e.preventDefault();
      
      // Calcul de l'étape courante
      let currentStep = stepContainers.findIndex(step => step?.style.display === "flex") + 1;
      
      if (!currentStep) {
        const saved = parseInt(getFromLocalStorage('current_step') || '0', 10);
        currentStep = Number.isFinite(saved) && saved >= 1 && saved <= 5 ? saved : 0;
      }

      // --- MODIFICATION ICI ---
      if (currentStep === 1) {
        // On vide le stockage car on retourne à l'accueil (abandon de la réservation)
        clearReservationStorage(); 
        showIntroductionOnly(); 
        return;
      }
      // ------------------------

      const service1 = getFromLocalStorage('service1');
      let prevStep;
      
      if (service1 === 'Design') {
        prevStep = (currentStep === 5) ? 2 : currentStep - 1;
      } else {
        prevStep = currentStep - 1;
      }
      
      if (prevStep >= 1) {
        goToStep(prevStep);
      }
    });
  }
}

// Supprime le bouton "Précédent"
export function removeBackButton() {
  if (btnLeft && footerContainer) {
    footerContainer.removeChild(btnLeft);
    btnLeft = null;
  }
}

export function resetDownstreamSteps(changedStep) {
  const clear = (keys) => keys.forEach(k => saveToLocalStorage(k, null));
  const removeAllActives = (scope) => scope && scope.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
  const step3El = document.querySelector('.step-3-container');
  const step4El = document.querySelector('.step-4-container');
  const matinContainer = document.querySelector('.matin-container');
  const apremContainer = document.querySelector('.aprem-container');
  if (changedStep <= 1) {
    clear([
      'service2',
      'supplement_rasage_pres','supplement_barbe_type','supplement_design_type','supplement_lastmeet',
      'degrade_level','hair_color','hair_density',
      'selected_date','selected_slot'
    ]);
    const step2El = document.querySelector('.step-2-container');
    step2El && (step2El.innerHTML = '');
    if (step3El) { step3El.innerHTML = ''; }
    if (step4El) { step4El.innerHTML = ''; }
    if (matinContainer) matinContainer.innerHTML = '<h4>Matin</h4>';
    if (apremContainer) apremContainer.innerHTML = '<h4>Après-midi</h4>';
    selectedDate = null;
    selectedSlot = null;
  } else if (changedStep === 2) {
    clear([
      'supplement_rasage_pres','supplement_barbe_type','supplement_design_type','supplement_lastmeet',
      'degrade_level','hair_color','hair_density',
      'selected_date','selected_slot'
    ]);
    if (step3El) { step3El.innerHTML = ''; }
    if (step4El) { step4El.innerHTML = ''; }
    if (matinContainer) matinContainer.innerHTML = '<h4>Matin</h4>';
    if (apremContainer) apremContainer.innerHTML = '<h4>Après-midi</h4>';
    selectedDate = null;
    selectedSlot = null;
  } else if (changedStep === 3) {
    clear(['degrade_level','hair_color','hair_density','selected_date','selected_slot']);
    if (step4El) { step4El.innerHTML = ''; }
    if (matinContainer) matinContainer.innerHTML = '<h4>Matin</h4>';
    if (apremContainer) apremContainer.innerHTML = '<h4>Après-midi</h4>';
    selectedDate = null;
    selectedSlot = null;
  } else if (changedStep === 4) {
    clear(['additional_details','selected_date','selected_slot']);
    if (matinContainer) matinContainer.innerHTML = '<h4>Matin</h4>';
    if (apremContainer) apremContainer.innerHTML = '<h4>Après-midi</h4>';
    selectedDate = null;
    selectedSlot = null;
  }
  if (changedStep <= 2 && step3El) removeAllActives(step3El);
  if (changedStep <= 3 && step4El) removeAllActives(step4El);
  updateNextButtonState(changedStep);
  updateCircleCursor();
  updateEstimates({ forceDuration: true });
  displayEstimatedDuration();
}

// Met à jour la vue des étapes
export function updateStepView(service1) {
  if (!stepView) return;
  const steps = service1 === 'Design'
    ? ['Services', 'Coupes', 'Réserver']
    : ['Services', 'Coupes', 'Suppléments', 'Détails', 'Réserver'];
  stepView.innerHTML = steps.map((step, i) =>
    `<div class="circle${i === 0 ? ' active' : ''}">
      ${i + 1}<span>${step}</span>
    </div>${i < steps.length - 1 ? '<div class="line"></div>' : ''}`
  ).join('');
  attachCircleListeners();
}

// Récupère l'étape réelle
export function getActualStep(displayStep, service1) {
  if (service1 === 'Design') {
    const mapping = { 1: 1, 2: 2, 3: 5 };
    return mapping[displayStep] || displayStep;
  }
  return displayStep;
}

// Récupère l'étape d'affichage
export function getDisplayStep(actualStep, service1) {
  if (service1 === 'Design') {
    const mapping = { 1: 1, 2: 2, 5: 3 };
    return mapping[actualStep] || actualStep;
  }
  return actualStep;
}

// Attache les écouteurs aux cercles
export function attachCircleListeners() {
  document.querySelectorAll('.step-view-container .circle').forEach((circle, i) => {
    circle.addEventListener('click', () => {
      const service1 = getFromLocalStorage('service1');
      const displayStep = i + 1;
      const actualStep = getActualStep(displayStep, service1);
      if (canAccessStep(actualStep)) {
        goToStep(actualStep);
        updateButtonText(actualStep);
      }
    });
  });
}

// Vérifie si une étape est valide
export function isStepValid(stepNumber) {
  const service1 = getFromLocalStorage('service1');
  switch (stepNumber) {
    case 1:
      return !!document.querySelector('.step-1-container .checkbox-container.active');
    case 2:
      return !!document.querySelector('.step-2-container .checkbox-container.active');
    case 3:
      return true;
    case 4:
      if (service1 === 'Design') return true;
      const step4Container = document.querySelector('.step-4-container');
      if (!step4Container) return false;
      return [...step4Container.querySelectorAll('.select-container')]
        .every(container => container.querySelector('.select-inside-container.active'));
    case 5:
      return selectedDate && selectedSlot;
    default:
      return false;
  }
}

// Vérifie si on peut accéder à une étape
export function canAccessStep(targetStep) {
  const service1 = getFromLocalStorage('service1');
  if (targetStep === 1) return true;
  for (let i = 1; i < targetStep; i++) {
    if (service1 === 'Design' && i === 4) continue;
    if (!isStepValid(i)) return false;
  }
  return true;
}

// Réinitialise le formulaire de réservation
export function resetReservationForm() {
  if (window.location.hash.includes('reservation')) return;
  
  // NOUVEAU : On enregistre l'étape 0
  saveToLocalStorage('current_step', '0');

  if (introContainer) introContainer.style.display = "flex";
  stepContainers.forEach(step => step && (step.style.display = "none"));
  if (stepView) stepView.style.display = "none";
  hideEstimation();
  removeBackButton();
  if (btnRight) {
    btnRight.textContent = "Réserver dès maintenant";
    btnRight.style.width = "";
  }
  if (headerParagraph) headerParagraph.textContent = "Choisissez le service qui vous convient.";
  document.querySelectorAll('.active').forEach(el => el.classList.remove('active'));
  selectedDate = null;
  selectedSlot = null;
}

// Annule la réservation
export function cancelReservation() {
  resetReservationForm();
  clearReservationStorage();
}

// Passe à une étape donnée
export function goToStep(stepNumber, updateStorage = true) {
  const service1 = getFromLocalStorage('service1');
  createBackButton();
  stepContainers.forEach((step, index) => {
    if (step) step.style.display = (index === stepNumber - 1) ? "flex" : "none";
  });
  if (stepView) stepView.style.display = "flex";
  if (stepView) {
    stepView.style.display = "flex";
    displayAdminReservationBanner();
  }
  const circles = document.querySelectorAll('.step-view-container .circle');
  const displayStep = getDisplayStep(stepNumber, service1);
  circles.forEach((circle, i) => {
    circle.classList.toggle('active', i === displayStep - 1);
  });
  const stepTexts = service1 === 'Design' ? [
    "Étape 1 sur 3 : choisissez le service qui vous convient.",
    "Étape 2 sur 3 : Choisissez la coupe qui vous convient.",
    "Étape 3 sur 3 : Choisissez la date de votre rendez-vous."
  ] : [
    "Étape 1 sur 5 : choisissez le service qui vous convient.",
    "Étape 2 sur 5 : Choisissez la coupe qui vous convient.",
    "Étape 3 sur 5 : Choisissez les suppléments qui vous conviennent.",
    "Étape 4 sur 5 : Indiquez les détails qui vous sont propres.",
    "Étape 5 sur 5 : Choisissez la date de votre rendez-vous."
  ];
  if (headerParagraph) {
    headerParagraph.textContent = stepTexts[displayStep - 1] || stepTexts[stepNumber - 1];
  }
  if (stepNumber === 3 && service1 !== 'Design') {
    initStep3Functionality();
  } else if (stepNumber === 4 && service1 !== 'Design') {
    initStep4Functionality();
  } else if (stepNumber === 5 || (stepNumber === 4 && service1 === 'Design')) {
    initStep5Functionality();
  }
  if (updateStorage) saveToLocalStorage('current_step', stepNumber);
  updateNextButtonState(stepNumber);
  updateCircleCursor();
  updateEstimates({ forceDuration: true });
  updateButtonText(stepNumber);
  if (btnRight) btnRight.style.width = "50%";
}

// Met à jour l'état du bouton "Suivant"
export function updateNextButtonState(step) {
  const nextButton = document.querySelector('.next-button');
  if (!nextButton) return;
  if (step === 5) {
    nextButton.disabled = !(selectedDate && selectedSlot);
  }
}

// Met à jour le curseur des cercles
export function updateCircleCursor() {
  document.querySelectorAll('.step-view-container .circle').forEach((circle, i) => {
    const canAccess = canAccessStep(i + 1);
    circle.style.cursor = canAccess ? 'pointer' : 'not-allowed';
    circle.style.opacity = canAccess ? '1' : '0.5';
  });
}

// Met à jour le texte du bouton
export function updateButtonText(stepNumber) {
  if (!btnRight) return;
  const service1 = getFromLocalStorage('service1');
  const isLastStep = (service1 === 'Design') ? (stepNumber === 3) : (stepNumber === 5);
  btnRight.textContent = isLastStep ? "Réserver" : "Suivant";
}

// Cache l'estimation
export function hideEstimation() {
  const estimation = document.querySelector('.duration-display');
  if (estimation) estimation.remove();
}

// Charge les réservations de l'utilisateur
export async function loadUserReservations() {
  hideEstimation();
  if (!introContainer) return;
  try {
    introContainer.innerHTML = `
      <div style="display: flex; justify-content: center; align-items: center; padding: 40px;">
        <div style="text-align: center;">
          <div style="border: 4px solid #f3f3f3; border-top: 4px solid #603AC4; border-radius: 50%; width: 40px; height: 40px; animation: spin 2s linear infinite; margin: 0 auto;"></div>
          <p style="color: #666; margin-top: 20px;">Vérification de la connexion...</p>
        </div>
      </div>
      <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
    `;
    const sessionCheck = await window.checkUserSession();
    if (!sessionCheck.isValid) {
      introContainer.innerHTML = `
        <div class="no-reservations">
          <div class="icon-container">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          </div>
          <h3>Connectez-vous pour voir vos réservations</h3>
          <p>Pour afficher vos réservations et pouvoir réserver par rapport à celles-ci, veuillez vous connecter.</p>
        </div>
      `;
      return;
    }
    introContainer.innerHTML = `
      <div style="display: flex; justify-content: center; align-items: center; padding: 40px;">
        <div style="text-align: center;">
          <div style="border: 4px solid #f3f3f3; border-top: 4px solid #603AC4; border-radius: 50%; width: 40px; height: 40px; animation: spin 2s linear infinite; margin: 0 auto;"></div>
          <p style="color: #666; margin-top: 20px;">Chargement de vos réservations...</p>
        </div>
      </div>
      <style>@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }</style>
    `;
    const response = await fetch('/reservations-api');
    if (!response.ok) {
      throw new Error(`Erreur HTTP: ${response.status}`);
    }
    const data = await response.json();
    const reservations = Array.isArray(data) ? data : (data?.reservations || data?.data || []);
    renderReservations(reservations);
    _reservationsCache = reservations;
  } catch (error) {
    console.error('Erreur lors du chargement des réservations:', error);
    introContainer.innerHTML = `
      <div style="text-align: center; padding: 40px;">
        <div style="color: #e74c3c; font-size: 48px; margin-bottom: 20px;">⚠️</div>
        <h3 style="color: #e74c3c; margin-bottom: 10px;">Erreur de chargement</h3>
        <p style="color: #666; margin-bottom: 20px;">Impossible de charger vos réservations.</p>
        <button onclick="loadUserReservations()" style="background: #603AC4; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">Réessayer</button>
      </div>
    `;
  }
}

// Affiche les réservations
export function renderReservations(reservations) {
  if (!introContainer) return;
  // Filtrer les réservations annulées
  const activeReservations = Array.isArray(reservations)
    ? reservations.filter(r => !r.is_canceled && r.is_canceled !== 1)
    : [];
  if (!activeReservations.length) {
    introContainer.innerHTML = `
      <div class="no-reservations">
        <div class="icon-container">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
            <line x1="16" y1="2" x2="16" y2="6"></line>
            <line x1="8" y1="2" x2="8" y2="6"></line>
            <line x1="3" y1="10" x2="21" y2="10"></line>
          </svg>
        </div>
        <h3>Aucune réservation</h3>
        <p>Vous n'avez pas de réservations actives. Créez votre première réservation pour commencer !</p>
      </div>
    `;
    return;
  }
  const getDateTime = (r) => {
    if (!r?.meet_date) return null;
    const iso = r.meet_hour ? `${r.meet_date}T${r.meet_hour}` : `${r.meet_date}T12:00:00`;
    const dt = new Date(iso);
    return isNaN(dt.getTime()) ? (r.meet_date ? new Date(r.meet_date) : null) : dt;
  };
  const now = new Date();
  const upcoming = [];
  const past = [];
  activeReservations.forEach(r => {
    const dt = getDateTime(r);
    if (!dt) return;
    const { start, end } = buildStartEnd(r);
    const compareDate = end || dt;
    if (compareDate.getTime() < now.getTime()) {
      past.push({ r, dt: compareDate });
    } else {
      upcoming.push({ r, dt: compareDate });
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
  const formatName = (category, key) => {
    if (!key) return 'Non spécifié';
    return mappings[category]?.[key] || (key.charAt ? key.charAt(0).toUpperCase() + key.slice(1) : key);
  };
  const fmtDateFR = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    timeZone: 'Europe/Paris'
  });
  const fmtTimeFR = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/Paris'
  });
  const cardHTML = (reservation, dt) => {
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
      supplements.push(formatName('barbe_service', reservation.suplement_barbe || 'courtemoyenne'));
    }
    if (reservation.suplement_design && reservation.suplement_design !== "aucune") {
      supplements.push(formatName('design_service', reservation.suplement_design || ''));
    }
    if (reservation.suplement_rasage === 1) supplements.push('Rasage de près');
    if (reservation.suplement_lastmeet === 1) supplements.push('+2 mois');
    const now = new Date();
    const isCancelable = start && (start.getTime() - now.getTime()) > 8 * 60 * 60 * 1000;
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
            <li>📅 Service : ${formatName('service', reservation.service)}</li>
            ${reservation.coupe_service ? `<li>✂️ Type : ${reservation.coupe_service}</li>` : ""}
            ${detailsItems.length ? detailsItems.join("") : ""}
            ${supplements.length ? `<li>✨ Suppléments : ${supplements.join(", ")}</li>` : ""}
            ${reservation.total_price ? `<li>💵 Prix : ${reservation.total_price}€</li>` : ""}
            ${reservation.total_minutes ? `<li>⏱️ Durée : ${reservation.total_minutes} minutes</li>` : ""}
            ${reservation.additional_details ? `<li>📋 Notes : ${reservation.additional_details}</li>` : ""}
          </ul>
          <div class="reservation-actions">
            <button type="button" class="repeat-btn" data-id="${reservation.id}">Refaire cette prestation</button>
            ${
              (!isPast)
              ? `<button
                  type="button"
                  class="cancel-btn${!isCancelable ? ' disabled' : ''}"
                  data-id="${reservation.id}"
                  title="${!isCancelable ? 'Impossible d\'annuler moins de 8h avant le rendez-vous' : ''}">
                      Annuler
              </button>`
              : ''
            }
          </div>
        </div>
      </div>
    `;
  };
  const upcomingHTML = upcoming.length
    ? upcoming.map(({ r, dt }) => cardHTML(r, dt)).join('')
    : `<p>Aucun rendez-vous à venir.</p>`;
  const pastHTML = past.length > 0
    ? past.slice(0, 4).map(({ r, dt }) => cardHTML(r, dt)).join('')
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
  const firstUpcoming = introContainer.querySelector('.reservations-group.upcoming .select-container');
  if (firstUpcoming) firstUpcoming.classList.add('active');
  const firstPast = introContainer.querySelector('.reservations-group.past .select-container');
  if (firstPast) firstPast.classList.add('active');
  initializeSelectContainers(introContainer.querySelector('.upcoming'));
  _pastItems = past;
  _pastIndex = 0;
  renderNextPastChunk(cardHTML);
}

// Restaure l'état de la réservation
export async function restoreReservationState() {
  const savedStep = getFromLocalStorage('current_step');

  if (savedStep === '0') {
    showIntroductionOnly();
    return;
  }

  if (savedStep && parseInt(savedStep) >= 1 && parseInt(savedStep) <= 5) {
    const stepNumber = parseInt(savedStep);
    const savedService1 = getParam('service1');
    
    if (savedService1) {
      if (introContainer) introContainer.style.display = "none";
      await renderStep1Options();
      
      const savedService2 = getParam('service2');
      if (savedService2 && savedService1) {
        const typeMapping = {
          'Coupes': 'coupe_service',
          'Barbes': 'coupe_barbe',
          'Design': 'coupe_design'
        };
        await renderStep2Options(typeMapping[savedService1]);
      }
      goToStep(stepNumber, false);
      updateButtonText(stepNumber);
    } else {
      resetReservationForm();
    }
  } else {
    resetReservationForm();
  }
}

// Initialise les conteneurs sélectionnables
function initializeSelectContainers(root = document) {
  root.querySelectorAll('.select-header').forEach(header => {
    if (!header.dataset.dynamicInit) {
      header.dataset.dynamicInit = 'true';
      header.addEventListener('click', () => {
        const container = header.parentElement;
        const intro = container.closest('.introduction-container');
        if (intro) {
          intro.querySelectorAll('.select-container').forEach(el => {
            if (el !== container) el.classList.remove('active');
          });
          const isOpening = !container.classList.contains('active');
          container.classList.toggle('active');
          if (isOpening) {
            setTimeout(() => {
              container.scrollIntoView({
                behavior: "smooth",
                block: "start"
              });
            }, 250);
          }
        }
      });
    }
  });
}

// Charge les prochains anciens rendez-vous
function renderNextPastChunk(cardHTML) {
  const pastGroup = introContainer.querySelector('.reservations-group.past');
  if (!pastGroup) return;
  const existingLink = pastGroup.querySelector('.load-more-link');
  if (existingLink) existingLink.remove();
  let rendered = 0;
  while (_pastIndex < _pastItems.length && rendered < PAST_CHUNK) {
    const { r, dt } = _pastItems[_pastIndex++];
    pastGroup.insertAdjacentHTML('beforeend', cardHTML(r, dt));
    rendered++;
  }
  initializeSelectContainers(pastGroup);
  if (_pastIndex < _pastItems.length) {
    const loadMoreLink = document.createElement('p');
    loadMoreLink.className = 'load-more-link';
    loadMoreLink.textContent = 'Voir plus';
    loadMoreLink.style.alignSelf = 'center';
    loadMoreLink.style.cursor = 'pointer';
    loadMoreLink.addEventListener('click', () => renderNextPastChunk(cardHTML));
    pastGroup.appendChild(loadMoreLink);
  }
}

function buildStartEnd(reservation) {
    // Vérification : meet_date et meet_hour DOIVENT exister
    if (!reservation.meet_date || !reservation.meet_hour) {
        console.error('❌ Réservation invalide (date/heure manquante):', reservation);
        return { start: null, end: null };
    }
    
    // Normaliser meet_date (Date object ou string ISO)
    let dateStr;
    if (reservation.meet_date instanceof Date) {
        dateStr = reservation.meet_date.toISOString().split('T')[0];
    } else {
        dateStr = String(reservation.meet_date).split('T')[0];
    }
    
    // Normaliser meet_hour (HH:mm ou HH:mm:ss)
    const timeParts = String(reservation.meet_hour).split(':');
    const hours = parseInt(timeParts[0]) || 0;
    const minutes = parseInt(timeParts[1]) || 0;
    
    // Créer la date de début (fuseau local Europe/Paris)
    const [year, month, day] = dateStr.split('-').map(Number);
    const start = new Date(year, month - 1, day, hours, minutes, 0, 0);
    
    // Vérifier que la date est valide
    if (isNaN(start.getTime())) {
        console.error('❌ Date invalide:', { dateStr, hours, minutes });
        return { start: null, end: null };
    }
    
    // Calculer la fin avec total_minutes
    const totalMinutes = parseInt(reservation.total_minutes) || 60;
    const end = new Date(start.getTime() + totalMinutes * 60 * 1000);
    
    return { start, end };
}

const nameMapping = {
    "Dégradé à blanc": "À blanc",
    "Dégradé à gris": "À gris",
    "Couleur de cheveux Clair": "Clair",
    "Couleur de cheveux Foncé": "Foncé",
    "Cheveux Épais et/ou Dense": "Épais",
    "Cheveux Fins et/ou peu de masse": "Fins"
};