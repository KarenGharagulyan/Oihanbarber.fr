// reservation/main.js
import { renderStep1Options } from './steps/step1.js';
import { renderStep2Options } from './steps/step2.js';
import { initStep3Functionality } from './steps/step3.js';
import { initStep4Functionality } from './steps/step4.js';
import { initStep5Functionality, fetchSalonHours } from './steps/step5.js';
import { checkAdminReservation } from './admin.js';
import { restoreReservationState, loadUserReservations, updateCircleCursor, goToStep, canAccessStep, updateNextButtonState, showIntroductionOnly, updateButtonText } from './navigation.js';
import { updateEstimates, displayEstimatedDuration } from './estimation.js';
import { saveToLocalStorage, getFromLocalStorage, clearReservationStorage } from './storage.js';
import { buildStartEnd } from './utils.js';
import { showSystemPopup } from './popup.js';

// Variables globales
let introContainer = document.querySelector('.introduction-container');
let stepContainers = [
  document.querySelector('.step-1-container'),
  document.querySelector('.step-2-container'),
  document.querySelector('.step-3-container'),
  document.querySelector('.step-4-container'),
  document.querySelector('.step-5-container')
];
let stepView = document.querySelector('.step-view-container');
let btnRight = document.querySelector('#reservation-form .footer .right');
let horairesSalon = {};
let _reservationsCache = [];
let estimatedDuration = 0;
let estimatedPrice = 0;
let lastEstimationParams = null;
let adminReservingFor = null;

// Initialisation principale
document.addEventListener("DOMContentLoaded", async () => {
  if (window.__reservationBootstrapped) return;
  window.__reservationBootstrapped = true;

  if (stepView) stepView.style.display = "none";

  // Charger les horaires
  horairesSalon = await fetchSalonHours();

  // =========================================================================
  // 1. INITIALISATION DES ÉCOUTEURS D'ÉVÉNEMENTS (PRIORITAIRE)
  // =========================================================================
  // Cette section est placée en premier pour garantir que les boutons fonctionnent
  // même si le script s'arrête plus bas (ex: après une reconnexion auto).

  // A. Écouteur pour "Refaire cette prestation"
  document.addEventListener('click', (e) => {
    // On cherche le bouton le plus proche (gestion des icônes/span dans le bouton)
    const btn = e.target.closest('.repeat-btn');
    if (!btn) return;
    
    e.preventDefault();
    const id = btn.dataset.id;
    if (id) {
        repeatReservation(id);
    }
  });

  // B. Écouteur pour "Annuler" une prestation
  document.addEventListener('click', async (e) => {
    const cancelBtn = e.target.closest('.cancel-btn');
    if (!cancelBtn || cancelBtn.classList.contains('disabled')) return;
    e.preventDefault();
    
    const id = cancelBtn.dataset.id;
    if (!id) return;

    // Récupérer les infos de la réservation depuis le cache pour vérifier la date
    // Note: _reservationsCache doit être peuplé via loadUserReservations
    const reservation = _reservationsCache.find(r => String(r.id) === String(id));
    const now = new Date();
    let confirmTitle = "Annulation";
    let confirmMessage = "Voulez-vous vraiment annuler cette prestation ?";
    let icon = "🗑️";

    if (reservation) {
      // Reconstitution de la date de début pour vérifier les 24h
      // On utilise une fonction utilitaire ou on parse manuellement
      let start;
      if (reservation.meet_date && reservation.meet_hour) {
          const d = typeof reservation.meet_date === 'string' ? reservation.meet_date.split('T')[0] : reservation.meet_date.toISOString().split('T')[0];
          start = new Date(`${d}T${reservation.meet_hour}`);
      }

      if (start) {
        const diffHours = (start.getTime() - now.getTime()) / (1000 * 60 * 60);
        if (diffHours < 24 && diffHours >= 0) {
          confirmMessage = "⚠️ Vous annulez moins de 24 heures avant votre rendez-vous.\nUne facturation de 50% sera demandée lors de votre prochain passage.\n\nSouhaitez-vous quand même annuler ?";
          confirmTitle = "Annulation tardive";
          icon = "⚠️";
        } else if (diffHours < 0) {
          showSystemPopup({ title: "Impossible", message: "Ce rendez-vous est passé.", type: "error", icon: "🚫" });
          return;
        }
      }
    }

    showSystemPopup({
        title: confirmTitle,
        message: confirmMessage,
        icon: icon,
        type: 'confirm',
        onConfirm: async () => {
            try {
                const resp = await fetch(`/reservations-api/${id}`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
                });
                if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
                
                // Recharger la liste après suppression
                loadUserReservations();
            } catch (err) {
                console.error('Erreur annulation:', err);
                showSystemPopup({ title: "Erreur", message: "Impossible d'annuler. Réessayez plus tard.", type: "error" });
            }
        }
    });
  });

  // C. Écouteur pour le bouton Principal (Suivant / Réserver)
  if (btnRight) {
    btnRight.addEventListener('click', async e => {
      e.preventDefault();
      if (btnRight.classList.contains('disabled')) return;

      const btnText = btnRight.textContent.trim();

      // --- LOGIQUE "SUIVANT" ---
      if (btnText === "Suivant") {
        const service1 = getFromLocalStorage('service1');
        // Calcul de l'étape actuelle
        let currentStep = stepContainers.findIndex(step => step?.style.display === "flex") + 1;
        
        // Calcul de l'étape suivante en fonction du service (Design saute des étapes)
        let nextStep = (service1 === 'Design')
          ? (currentStep === 2 ? 5 : currentStep + 1)
          : currentStep + 1;

        if (nextStep <= 5 && canAccessStep(nextStep)) goToStep(nextStep);

      // --- LOGIQUE "RÉSERVER" ---
      } else if (btnText === "Réserver") {
        const sessionCheck = await window.checkUserSession();
        const selectedSlot = getFromLocalStorage('selected_slot');
        const selectedDate = getFromLocalStorage('selected_date');
        
        if (!selectedSlot || !selectedDate) {
            showSystemPopup({ title: "Info", message: "Veuillez choisir une date et une heure.", type: "error" });
            return;
        }
        
        // Formatage de l'heure
        const [hourString] = selectedSlot.split(' - ');
        const [hours, minutes] = hourString.split(':');
        const meetHour = `${hours.padStart(2, '0')}:${minutes.padStart(2, '0')}:00`;

        // Construction de l'objet de réservation
        const reservationData = {
          service1: getFromLocalStorage('service1'),
          service2: getFromLocalStorage('service2'),
          supplement_rasage_pres: getFromLocalStorage('supplement_rasage_pres') === 'true' ? 'true' : 'false',
          supplement_barbe_type: getFromLocalStorage('supplement_barbe_type'),
          supplement_design_type: getFromLocalStorage('supplement_design_type'),
          supplement_lastmeet: getFromLocalStorage('supplement_lastmeet') === 'true' ? 'true' : 'false',
          degrade_level: getFromLocalStorage('service1') === 'Design' ? null : getFromLocalStorage('degrade_level'),
          hair_color: getFromLocalStorage('service1') === 'Design' ? null : getFromLocalStorage('hair_color'),
          hair_density: getFromLocalStorage('service1') === 'Design' ? null : getFromLocalStorage('hair_density'),
          meet_date: getFromLocalStorage('selected_date'),
          meet_hour: meetHour
        };

        if (adminReservingFor && adminReservingFor.userId) reservationData.user_id_for_admin = adminReservingFor.userId;

        // -> CAS 1: NON CONNECTÉ
        if (!sessionCheck.isValid) {
          sessionStorage.setItem('pendingReservationData', JSON.stringify(reservationData));
          sessionStorage.setItem('redirectFromReservation', 'true');
          if (typeof window.openForm === "function") window.openForm('login');
          return;
        }

        // -> CAS 2: CONNECTÉ
        try {
          const response = await fetch('/reservations-api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(reservationData)
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
          }

          // Nettoyage admin
          sessionStorage.removeItem('adminReservationFor');
          adminReservingFor = null;

          if (reservationData.user_id_override) {
            window.location.href = '/account#users';
          } else {
            // Succès
            showSystemPopup({
                title: "Réservation confirmée !",
                message: "Votre réservation a été ajoutée avec succès.\nÀ bientôt au salon !",
                type: "success",
                icon: "✅",
                onConfirm: () => {
                    clearReservationStorage();
                    showIntroductionOnly(); 
                    loadUserReservations();
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }
            });
          }
        } catch (error) {
          console.error("Reservation error:", error);
          showSystemPopup({ title: "Oups !", message: error.message || "Échec de la réservation.", type: "error", icon: "❌" });
        }

      // --- LOGIQUE "RÉSERVER DÈS MAINTENANT" (Ecran d'accueil) ---
      } else {
        const startBooking = () => {
            if (introContainer) introContainer.style.display = "none";
            goToStep(1);
            if (btnRight) {
              btnRight.textContent = "Suivant";
              btnRight.style.width = "50%";
            }
        };

        // Vérification anti-spam (réservation récente)
        try {
          const sessionCheck = await window.checkUserSession();
          if (!sessionCheck.isValid) {
              startBooking();
              return;
          }

          const resp = await fetch('/reservations-api', {headers: {'Authorization': `Bearer ${localStorage.getItem('token')}`}});

          const data = await resp.json();
          const myReservations = Array.isArray(data) ? data : (data?.reservations || data?.data || []);
            const now = new Date();
            const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;

            const hasRecentCreation = myReservations.some(r => {
                if (r.is_canceled || r.is_canceled === 1) return false;
                const rawDate = r.created_at || r.createdAt || r.date_creation || r.date;
                if (!rawDate) return false;
                const creationDate = new Date(rawDate);
                const timeSinceCreation = now.getTime() - creationDate.getTime();
                return timeSinceCreation >= 0 && timeSinceCreation < threeDaysInMs;
            });

            if (hasRecentCreation) {
                showSystemPopup({
                    title: "Réservation récente",
                    message: "Vous avez déjà réservé il y a moins de 3 jours.\nEn créer une nouvelle ?",
                    type: "confirm",
                    icon: "📅",
                    onConfirm: () => startBooking()
                });
            } else {
                startBooking();
            }
        } catch (err) {
            startBooking();
        }
      }
    });
  }

  // =========================================================================
  // 2. LOGIQUE DE REPRISE APRÈS CONNEXION (PENDING RESERVATION)
  // =========================================================================
  const pendingDataRaw = sessionStorage.getItem('pendingReservationData');
  
  if (pendingDataRaw) {
      try {
          const sessionCheck = await window.checkUserSession();
          
          if (sessionCheck.isValid) {
              // L'utilisateur vient de se connecter pour valider sa réservation
              const reservationData = JSON.parse(pendingDataRaw);

              sessionStorage.removeItem('pendingReservationData');
              sessionStorage.removeItem('redirectFromReservation');

              const response = await fetch('/reservations-api', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(reservationData)
              });

              if (!response.ok) {
                  const errorData = await response.json();
                  throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
              }

              // On remet l'interface à zéro visuellement
              showIntroductionOnly(); 

              showSystemPopup({
                  title: "Connexion réussie & Réservation confirmée !",
                  message: "Merci de vous être connecté.\nVotre réservation a été finalisée automatiquement.",
                  type: "success",
                  icon: "✅",
                  onConfirm: () => {
                      clearReservationStorage();
                      showIntroductionOnly();
                      loadUserReservations();
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
              });

              // On arrête ici pour ne pas recharger l'état "classique" par dessus
              return; 
          }
      } catch (error) {
          console.error("Erreur lors de la finalisation automatique :", error);
          showSystemPopup({ 
              title: "Oups !", 
              message: "Une erreur est survenue lors de la finalisation après connexion.", 
              type: "error" 
          });
      }
  }

  // =========================================================================
  // 3. LOGIQUE STANDARD (ADMIN OU USER)
  // =========================================================================
  
  const stored = sessionStorage.getItem('adminReservationFor');

  if (stored) {
    // Mode Admin
    await checkAdminReservation();
  } else {
    // Mode Utilisateur Classique
    await restoreReservationState();
    updateCircleCursor();
    await renderStep1Options();
    await updateEstimates({ forceDuration: true });
    // IMPORTANT : On peuple le cache des réservations pour que "Annuler" et "Refaire" fonctionnent
    const reservationsData = await loadUserReservations(); 
    if(reservationsData) _reservationsCache = reservationsData;
  }
});

// =========================================================================
// FONCTIONS GLOBALES ET UTILITAIRES
// =========================================================================

/**
 * Fonction appelée quand on clique sur "Refaire cette prestation".
 * Récupère les données de la réservation passée, les injecte dans le localStorage
 * et saute directement à l'étape 5 (Date/Heure).
 */
window.repeatReservation = async function (reservationId) {
  try {
    // 1. Récupération des détails de la réservation
    const resp = await fetch(`/reservations-api/${reservationId}`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const raw = await resp.json();
    const r = raw?.reservation || raw?.data || raw;

    // 2. Normalisation des données (Mapping DB -> Frontend)
    const rawService = String(r.service1 ?? r.service ?? '').toLowerCase().trim();
    const service1 =
      rawService.startsWith('coup') ? 'Coupes' :
      rawService.startsWith('barb') ? 'Barbes' :
      'Design';

    let service2 = null;
    if (service1 === 'Coupes') {
      service2 = (r.coupe_service ?? r.service2 ?? r.type ?? null) || null;
    } else if (service1 === 'Barbes') {
      service2 = (r.barbe_service ?? r.service2 ?? r.type ?? null) || null;
    } else {
      service2 = (r.design_service ?? r.service2 ?? r.type ?? null) || null;
    }

    // Gestion des booléens stockés parfois en 0/1 ou string
    const asBoolOrNull = (v) => (v === undefined || v === null) ? null : (v === true || v === 1 || v === '1' || v === 'true');

    // Récupération des options
    const degrade_level = r.degrade_level ?? r.details_coupe_degrade_level ?? null;
    const hair_color = r.hair_color ?? r.details_coupe_hair_color ?? null;
    const hair_density = r.hair_density ?? r['details_coupe_épaisseur'] ?? r.details_coupe_epaisseur ?? null;
    const supplement_lastmeet = asBoolOrNull(r.supplement_lastmeet ?? r.suplement_lastmeet);
    const supplement_rasage_pres = asBoolOrNull(r.supplement_rasage_pres ?? r.suplement_rasage);
    const supplement_barbe_type = r.supplement_barbe_type ?? r.suplement_barbe_type ?? null;
    const supplement_design_type = r.supplement_design_type ?? r.suplement_design_type ?? null;

    const params = {
      service1, service2,
      supplement_rasage_pres, supplement_barbe_type, supplement_design_type, supplement_lastmeet,
      degrade_level, hair_color, hair_density
    };

    // 3. Vérification de l'intégrité des données
    if (service1 === 'Design' && (!params.service1 || !params.service2)) {
        showSystemPopup({ title: "Incomplet", message: "Données manquantes pour refaire cette prestation.", type: "error" });
        return;
    }
    if (service1 !== 'Design' && (!params.service1 || !params.service2 || !params.degrade_level)) {
        showSystemPopup({ title: "Incomplet", message: "Détails manquants pour refaire cette prestation.", type: "error" });
        return;
    }

    // 4. Estimation du prix/durée (Background)
    const estimationData = { ...params };
    try {
      const response = await fetch('/reservations-api/estimate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(estimationData)
      });

      if (response.ok) {
          const data = await response.json();
          estimatedDuration = Number(data.estimated_minutes || 0);
          estimatedPrice = Number(data.estimated_price || 0);
          lastEstimationParams = JSON.stringify(estimationData);
      }
    } catch (e) {
      console.warn("Erreur estimation silencieuse:", e);
    }

    // 5. Application et Saut à l'étape 5
    await applyParamsAndJumpToStep5(params);
    displayEstimatedDuration();

  } catch (error) {
    console.error("Erreur repeatReservation:", error);
    showSystemPopup({ title: "Erreur", message: "Impossible de charger la prestation.", type: "error" });
  }
};

/**
 * Applique les paramètres au LocalStorage et configure l'interface pour l'étape 5
 */
async function applyParamsAndJumpToStep5(params) {
  // Reset propre
  clearReservationStorage();
  
  // Sauvegarde
  saveToLocalStorage('service1', params.service1 || null);
  saveToLocalStorage('service2', params.service2 || null);
  saveToLocalStorage('supplement_lastmeet', params.supplement_lastmeet ?? null);
  saveToLocalStorage('supplement_rasage_pres', params.supplement_rasage_pres ?? null);
  saveToLocalStorage('supplement_barbe_type', params.supplement_barbe_type || null);
  saveToLocalStorage('supplement_design_type', params.supplement_design_type || null);
  saveToLocalStorage('degrade_level', params.degrade_level || null);
  saveToLocalStorage('hair_color', params.hair_color || null);
  saveToLocalStorage('hair_density', params.hair_density || null);
  saveToLocalStorage('selected_date', null);
  saveToLocalStorage('selected_slot', null);

  // Mise à jour de l'UI
  if (introContainer) introContainer.style.display = "none";
  
  // Re-rendu des étapes nécessaires en arrière-plan pour que le DOM existe
  await renderStep1Options();

  const typeMapping = { 'Coupes': 'coupe_service', 'Barbes': 'coupe_barbe', 'Design': 'coupe_design' };
  const mappedType = typeMapping[params.service1];
  if (mappedType) await renderStep2Options(mappedType);

  if (params.service1 !== 'Design') {
    await initStep3Functionality();
    await initStep4Functionality();
  } else {
    // Design saute l'étape 4
    await initStep3Functionality();
  }

  // Saut direct à l'étape 5
  goToStep(5);
  updateButtonText(5);
  updateNextButtonState(5);
  updateCircleCursor();
  
  // Petit délai pour l'affichage de l'estimation
  setTimeout(displayEstimatedDuration, 300);
}

// Vérification contextuelle
function checkReservationContext() {
  const { pathname, hash, search } = window.location;
  const isOnReservationRootHash =
    (pathname === '/' || pathname === '') &&
    hash === '#reservation' &&
    (search === '' || search === null);

  if (!isOnReservationRootHash) {
    clearReservationStorage();
  }
}

// Exports globaux pour accès depuis d'autres modules si besoin
window.loadUserReservations = loadUserReservations;
window.restoreReservationState = restoreReservationState;