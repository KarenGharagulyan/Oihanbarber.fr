// reservation/estimation.js
import { saveToLocalStorage, getFromLocalStorage } from './storage.js';
import { numPrice } from './utils.js';

let estimatedDuration = 0;
let estimatedPrice = 0;
let lastEstimationParams = null;
const introContainer = document.querySelector('.introduction-container');

export async function updateEstimates({ forceDuration } = {}) {
  if (forceDuration) {
    estimatedDuration = await getTimeEstimation();
  } else if (estimatedDuration == null) {
    estimatedDuration = await getTimeEstimation();
  }

  estimatedPrice = await getPriceEstimation();
  displayEstimatedDuration();
}

export function hideEstimation() {
    const estimation = document.querySelector('.duration-display');
    if (estimation) estimation.remove();
}   

export function displayEstimatedDuration() {
    const sv = document.querySelector('.step-view-container');
    const isIntroVisible = introContainer && getComputedStyle(introContainer).display !== 'none';
    const isStepViewVisible = sv && getComputedStyle(sv).display !== 'none';

    if (isIntroVisible || !isStepViewVisible) {
        hideEstimation();
        return;
    }

    let display = document.querySelector('.duration-display');
    if (!display) {
        display = document.createElement('div');
        display.className = 'duration-display';
        display.style.cssText = `
            text-align:center;
            padding: clamp(4px, 1vw, 8px) clamp(8px, 2vw, 16px);
            margin: 0 auto 0;
            color: #603AC4;
            font-size: clamp(11px, 2vw, 14px);
            font-weight: 500;
            width: fit-content;
        `;
        sv.insertAdjacentElement('afterend', display);
    }

    const duration = Number.isFinite(estimatedDuration) ? estimatedDuration : 0;
    const priceStr = Number.isFinite(estimatedPrice) ? `${estimatedPrice} €` : '0 €';

    // --- LOGIQUE D'AFFICHAGE INTELLIGENTE ---
    // Si aucun service n'est sélectionné mais qu'on a une durée positive,
    // c'est qu'il s'agit uniquement de l'ajustement client.
    const service1 = getFromLocalStorage('service1');
    let durationLabel = "Durée estimée :";
    let durationValue = `<strong>${duration} min</strong>`;

    if (!service1 && duration > 0) {
        durationLabel = "Ajustement temps :";
        durationValue = `<strong>${duration} min</strong>`;
    }
    // -----------------------------------------

    display.innerHTML = `
        <span class="metric">
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12,20A8,8 0 0,0 20,12A8,8 0 0,0 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20M12,2A10,10 0 0,1 22,12A10,10 0 0,1 12,22C6.47,22 2,17.5 2,12A10,10 0 0,1 12,2M12.5,7V12.25L17,14.92L16.25,16.15L11,13V7H12.5Z"></path>
        </svg>
        ${durationLabel} ${durationValue}
        </span>
        <span class="dot">•</span>
        <span class="metric">
        <span class="euro" aria-hidden="true">€</span>
        Prix estimé : <strong>${priceStr}</strong>
        </span>
    `;
}

export async function getPriceEstimation() {
  try {
    const service1 = getFromLocalStorage('service1');
    // On garde la logique de prix : pas de service = 0€ (sauf si on veut afficher des frais fixes, mais ici on reste à 0)
    if (!service1) return 0; 
    
    const service2 = getFromLocalStorage('service2');
    // Si service1 est choisi mais pas service2, on continue quand même pour afficher le range ou min si possible,
    // mais votre logique actuelle requiert souvent service2.
    // Pour l'instant on laisse le calcul de prix tel quel.
    if (!service2 && service1 !== 'Design') return 0; 

    const typeMap = { 'Coupes': 'coupe_service', 'Barbes': 'coupe_barbe', 'Design': 'coupe_design' };
    const baseType = typeMap[service1];
    const baseOptions = await fetchData(baseType);
    const baseItem = pickByName(baseOptions, service2);

    let total = numPrice(baseItem?.price);
    const supplementList = await fetchData('supplement');

    if (getFromLocalStorage('supplement_lastmeet') === 'true') {
      total += numPrice(pickByName(supplementList, 'Rattrapage ou +2 mois')?.price);
    }

    if (getFromLocalStorage('supplement_rasage_pres') === 'true') {
      total += numPrice(pickByName(supplementList, 'Rasage de près')?.price);
    }

    const barbeType = getFromLocalStorage('supplement_barbe_type');
    if (barbeType) {
      const barbeOpts = await fetchData('coupe_barbe');
      total += numPrice(pickByName(barbeOpts, barbeType)?.price);
    }

    const designType = getFromLocalStorage('supplement_design_type');
    if (designType) {
      const designOpts = await fetchData('coupe_design');
      total += numPrice(pickByName(designOpts, designType)?.price);
    }

    if (service1 !== 'Design') {
      const detailGroups = [
        { key: 'degrade_level', type: 'detail_degrade' },
        { key: 'hair_color',    type: 'detail_color'  },
        { key: 'hair_density',  type: 'detail_density'}
      ];

      for (const g of detailGroups) {
        const chosen = getFromLocalStorage(g.key);
        if (chosen) {
          const opts = await fetchData(g.type);
          total += numPrice(pickByName(opts, chosen)?.price);
        }
      }
    }

    const slotExtra = parseFloat(getFromLocalStorage('selected_slot_extra')) || 0;
    total += slotExtra;

    return total;
  } catch (e) {
    console.warn('getPriceEstimation() error:', e);
    return 0;
  }
}

export async function getTimeEstimation() {
  const selectedSlot = getFromLocalStorage('selected_slot');
  let time = null;
  if (selectedSlot) {
      time = selectedSlot.split(' - ')[0]; 
  }

  let userId = null;
  const adminData = sessionStorage.getItem('adminReservationFor');
  if (adminData) {
      try {
          const parsed = JSON.parse(adminData);
          userId = parsed.userId;
      } catch (e) {
          console.error("Erreur parsing adminReservationFor", e);
      }
  }

  if (!userId && typeof window.checkUserSession === 'function') {
      try {
          const session = await window.checkUserSession();
          if (session && session.isValid && session.user) {
              userId = session.user.id;
          }
      } catch (e) {}
  }

  const estimationData = {
    userId: userId, 
    service1: getFromLocalStorage('service1'),
    service2: getFromLocalStorage('service2'),
    supplement_rasage_pres: getFromLocalStorage('supplement_rasage_pres'),
    supplement_barbe_type: getFromLocalStorage('supplement_barbe_type'),
    supplement_design_type: getFromLocalStorage('supplement_design_type'),
    supplement_lastmeet: getFromLocalStorage('supplement_lastmeet'),
    degrade_level: getFromLocalStorage('degrade_level'),
    hair_color: getFromLocalStorage('hair_color'),
    hair_density: getFromLocalStorage('hair_density'),
    date: getFromLocalStorage('selected_date'),
    time: time
  };

  // --- MODIFICATION MAJEURE ---
  // On supprime la condition stricte : if (!estimationData.service1 ...) return 0;
  // Cela permet d'envoyer la requête même si aucun service n'est choisi,
  // pour récupérer uniquement l'ajustement utilisateur.
  // ----------------------------

  const currentParams = JSON.stringify(estimationData);
  if (lastEstimationParams === currentParams) {
    return estimatedDuration;
  }

  try {
    const response = await fetch('/reservations-api/estimate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(estimationData)
    });

    if (!response.ok) {
      // Si le backend renvoie 400 parce qu'il manque des champs, on retourne 0 silencieusement
      // mais idéalement le backend doit accepter des services nuls pour renvoyer juste l'ajustement.
      return 0;
    }

    const data = await response.json();
    
    estimatedDuration = data.estimated_minutes || 0;
    estimatedPrice = data.estimated_price || 0;
    
    lastEstimationParams = currentParams;

    return estimatedDuration;
  } catch (error) {
    console.error('Erreur lors de l\'estimation du temps:', error);
    return 0;
  }
}

function pickByName(options, name) {
  if (!options || !name) return null;
  return options.find(o => (o?.name || '').trim() === name.trim()) || null;
}

export async function fetchData(type, serviceLabel = null) {
  try {
    const res = await fetch(`/api/prestations-data?type=${type}`);
    const data = await res.json();
    if (serviceLabel) return data.find(item => item.name === serviceLabel);
    return data;
  } catch (err) {
    console.error(`Error fetching ${type}:`, err);
    return serviceLabel ? null : [];
  }
}