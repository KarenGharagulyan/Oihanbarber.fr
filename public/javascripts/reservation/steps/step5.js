    // reservation/step5.js
    import { saveToLocalStorage, getFromLocalStorage } from '../storage.js';
    import { updateNextButtonState, updateCircleCursor } from '../navigation.js';
    import { updateEstimates, getTimeEstimation, getPriceEstimation, displayEstimatedDuration } from '../estimation.js';

    // --- VARIABLES GLOBALES ET CONFIGURATION ---
    let selectedDate = null;
    let selectedSlot = null;
    let horairesSalon = {};
    let estimatedDuration = 0;
    let estimatedPrice = 0;
    let currentDate = new Date();
    let calendarUpdateInterval = null;
    const POLLING_INTERVAL = 5000;
    const monthNames = [
      'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
      'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
    ];

    // --- UTILS DE GESTION DE DATE ---
    function getISODateString(date) {
      const d = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0, 0);
      return d.toISOString().split('T')[0];
    }

    function extractDateFromApiString(isoString) {
      return isoString.split('T')[0];
    }

    function getTodayMidnight() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return today;
    }

    // --- LOADER ---
    export function ensureSpinStyle() {
      if (!document.getElementById('loader-spin-style')) {
        const style = document.createElement('style');
        style.id = 'loader-spin-style';
        style.textContent = `
          @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
          .loader-overlay {
            position: absolute; inset: 0;
            display: flex; flex-direction: column; justify-content: center; align-items: center;
            padding: 40px; background: rgba(255,255,255,0.8); z-index: 9999;
          }
          .loader-spinner {
            border: 4px solid #f3f3f3; border-top: 4px solid #603AC4;
            border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite;
            margin-bottom: 16px;
          }
          .loader-text { color:#666; font-size:14px; }
        `;
        document.head.appendChild(style);
      }
    }

    export function showLoader(message = "Chargement en cours...") {
      const container = document.querySelector('.step-5-container');
      if (!container) return;
      ensureSpinStyle();
      const computedPos = window.getComputedStyle(container).position;
      if (computedPos === 'static' || !computedPos) {
        container.style.position = 'relative';
      }
      let overlay = container.querySelector('.loader-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'loader-overlay';
        overlay.innerHTML = `
          <div class="loader-spinner"></div>
          <p class="loader-text"></p>
        `;
        container.appendChild(overlay);
      }
      const textEl = overlay.querySelector('.loader-text');
      if (textEl) textEl.textContent = message;
      container.setAttribute('aria-busy', 'true');
    }

    export function hideLoader() {
      const container = document.querySelector('.step-5-container');
      if (!container) return;
      const overlay = container.querySelector('.loader-overlay');
      if (overlay) overlay.remove();
      container.removeAttribute('aria-busy');
    }

    // --- INITIALISATION ---
    export async function initStep5Functionality() {
      showLoader("Préparation du calendrier...");
      
      try {
        // Réinitialisation initiale
        saveToLocalStorage('selected_slot_extra', 0);

        // 1. Synchronisation de l'estimation
        const globalDuration = await getTimeEstimation();
        const globalPrice = await getPriceEstimation();
        estimatedDuration = globalDuration;
        estimatedPrice = globalPrice;

        horairesSalon = await fetchSalonHours(); 

        const savedDateStr = getFromLocalStorage('selected_date');
        const today = getTodayMidnight();

        if (savedDateStr) {
            const [year, month, day] = savedDateStr.split('-').map(Number);
            const savedDate = new Date(year, month - 1, day, 12, 0, 0, 0);

            if (savedDate < today) {
                selectedDate = null;
                saveToLocalStorage('selected_date', null); 
                const firstAvailable = await findFirstAvailableDay(today);
                if (firstAvailable) {
                    selectedDate = firstAvailable;
                    currentDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
                    saveToLocalStorage('selected_date', getISODateString(selectedDate));
                } else {
                    currentDate = new Date(today.getFullYear(), today.getMonth(), 1);
                }
            } else {
                selectedDate = savedDate;
                currentDate = new Date(year, month - 1, 1);
            }
        } else {
            const loaderText = document.querySelector('.loader-text');
            if (loaderText) loaderText.textContent = "Recherche de la prochaine disponibilité...";

            const firstAvailable = await findFirstAvailableDay(today);
            
            if (firstAvailable) {
                selectedDate = firstAvailable;
                currentDate = new Date(firstAvailable.getFullYear(), firstAvailable.getMonth(), 1);
                saveToLocalStorage('selected_date', getISODateString(selectedDate));
            } else {
                currentDate = new Date(today.getFullYear(), today.getMonth(), 1);
                selectedDate = null;
            }
        }

        initCalendar();
        
        if (selectedDate) {
            await initTimeSlots();
        }
        
        displayEstimatedDuration();

      } catch (err) {
        console.error("Erreur lors du chargement de l'étape 5 :", err);
      } finally {
        hideLoader();
        startCalendarPolling();
      }
    }

    export function cleanupStep5Functionality() {
        stopCalendarPolling();
    }

    // -------------------------------------------------------------------
    // --- POLLING EN TEMPS RÉEL ---
    // -------------------------------------------------------------------

    export function startCalendarPolling() {
      if (calendarUpdateInterval) {
        clearInterval(calendarUpdateInterval);
      }

      calendarUpdateInterval = setInterval(async () => {
        const step5Container = document.querySelector('.step-5-container');
        if (step5Container && currentDate && getComputedStyle(step5Container).display !== 'none') {
            await patchCalendarAvailability(); 
            if (selectedDate) {
                await renderTimeSlots(); 
            }
        } else {
            stopCalendarPolling();
        }
      }, POLLING_INTERVAL);
    }

    export function stopCalendarPolling() {
      if (calendarUpdateInterval) {
        clearInterval(calendarUpdateInterval);
        calendarUpdateInterval = null;
      }
    }

    export async function patchCalendarAvailability() {
        const calendar = document.querySelector('.calendar');
        if (!calendar) return;

        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        const today = getTodayMidnight();
        const thirtyDaysLater = new Date();
        thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
        thirtyDaysLater.setHours(0, 0, 0, 0);

        const daysData = new Map();
        const daysElements = calendar.querySelectorAll('.calendar-days .day');
        const loadPromises = [];

        daysElements.forEach(dayElement => {
            const dayNumber = parseInt(dayElement.textContent);
            if (isNaN(dayNumber) || dayElement.classList.contains('empty') || dayElement.classList.contains('next-month')) return;
            
            const dayDate = new Date(year, month, dayNumber, 12, 0, 0, 0);
            const dateKey = getISODateString(dayDate);
            
            if (dayDate.getMonth() !== month) return;

            const dayPromise = (async () => {
                try {
                    const isBlocked = await isDayBlocked(dayDate);
                    let availableSlots = { matin: [], aprem: [] };
                    if (dayDate >= today && !isBlocked) { 
                        availableSlots = await generateTimeSlots(dayDate);
                    }
                    daysData.set(dateKey, {
                        element: dayElement,
                        hasAnySlots: availableSlots.matin.length > 0 || availableSlots.aprem.length > 0,
                        isBlocked,
                    });
                } catch (err) {
                    console.warn(`Erreur chargement pour le patch ${dateKey}:`, err);
                }
            })();
            loadPromises.push(dayPromise);
        });

        await Promise.all(loadPromises);

        daysData.forEach((data, dateKey) => {
            const { element, hasAnySlots, isBlocked } = data;
            const [y, m, d] = dateKey.split('-').map(Number);
            const dayDate = new Date(y, m - 1, d, 12, 0, 0, 0);
            const dayOfWeek = dayDate.getDay();
            const hours = horairesSalon[dayOfWeek] || [];
            const isClosed = !hours || hours.length === 0;
            const isPast = dayDate < today;
            const isTooFar = dayDate > thirtyDaysLater;

            const isUnavailableNow = isPast || isClosed || !hasAnySlots || isTooFar || isBlocked;
            const wasFull = element.classList.contains('full');
            
            if (isUnavailableNow && !wasFull) {
                element.classList.add('full');
                element.style.pointerEvents = 'none';
                element.style.cursor = 'not-allowed';
                element.style.opacity = '0.5';
                element.style.backgroundColor = '#f0f0f0';
                
                if (selectedDate && dayDate.toDateString() === selectedDate.toDateString()) {
                    element.classList.remove('active');
                    selectedDate = null;
                    saveToLocalStorage('selected_date', null);
                    saveToLocalStorage('selected_slot_extra', 0); // Reset extra
                }
            } else if (!isUnavailableNow && wasFull) {
                element.classList.remove('full');
                element.style.pointerEvents = '';
                element.style.cursor = '';
                element.style.opacity = '';
                element.style.backgroundColor = '';
            }
        });
    }

    // -------------------------------------------------------------------
    // --- CALENDRIER ---
    // -------------------------------------------------------------------
    export function initCalendar() {
      const calendar = document.querySelector('.calendar');
      if (!calendar) return;
      const leftArrow = calendar.querySelector('.arrow:first-child');
      const rightArrow = calendar.querySelector('.arrow:last-child');
      
      if (leftArrow && !leftArrow.dataset.initialized) {
        leftArrow.dataset.initialized = 'true';
        leftArrow.addEventListener('click', () => {
          currentDate.setMonth(currentDate.getMonth() - 1);
          renderCalendar();
        });
      }
      if (rightArrow && !rightArrow.dataset.initialized) {
        rightArrow.dataset.initialized = 'true';
        rightArrow.addEventListener('click', () => {
          currentDate.setMonth(currentDate.getMonth() + 1);
          renderCalendar();
        });
      }
      renderCalendar();
    }

    export async function checkDayAvailability(date) {
      try {
        const dayOfWeek = date.getDay();
        const hours = horairesSalon[dayOfWeek] || [];
        if (!Array.isArray(hours) || hours.length === 0) return false;

        const isBlocked = await isDayBlocked(date);
        if (isBlocked) return false;

        const slots = await generateTimeSlots(date);
        return (slots.matin.length > 0 || slots.aprem.length > 0);
      } catch (err) {
        console.error("checkDayAvailability() error:", err);
        return false;
      }
    }

    export async function findFirstAvailableDay(startDate) {
      const maxDaysToCheck = 30;
      let checkDate = new Date(startDate);
      for (let i = 0; i < maxDaysToCheck; i++) {
        const today = getTodayMidnight();
        if (checkDate >= today) {
          const isAvailable = await checkDayAvailability(checkDate);
          if (isAvailable) return new Date(checkDate);
        }
        checkDate.setDate(checkDate.getDate() + 1);
      }
      return null;
    }

    async function isDayBlocked(date) {
      const dateStr = getISODateString(date);
      const { blockedPeriods } = await fetchBlockedPeriods(date);
      const isFullyBlocked = blockedPeriods.some(period => {
        const blockedDateStr = extractDateFromApiString(period.date);
        return blockedDateStr === dateStr && period.is_full_day === 1;
      });
      return isFullyBlocked;
    }

    export async function renderCalendar() {
      const calendar = document.querySelector('.calendar');
      if (!calendar) return;

      const monthSpan = calendar.querySelector('.calendar-header span:nth-child(2)');
      const daysContainer = calendar.querySelector('.calendar-days');

      if (monthSpan) {
        const monthName = monthNames[currentDate.getMonth()];
        const year = currentDate.getFullYear();
        monthSpan.textContent = `${monthName} ${year}`;
      }
      if (!daysContainer) return;

      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const today = getTodayMidnight();
      
      const thirtyDaysLater = new Date();
      thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);
      thirtyDaysLater.setHours(0, 0, 0, 0);

      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);

      daysContainer.innerHTML = '';
      ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach(day => {
        const dayHeader = document.createElement('div');
        dayHeader.className = 'day-title';
        dayHeader.textContent = day;
        daysContainer.appendChild(dayHeader);
      });

      let startDay = firstDay.getDay();
      if (startDay === 0) startDay = 7;
      for (let i = 1; i < startDay; i++) {
        const empty = document.createElement('div');
        empty.className = 'empty';
        daysContainer.appendChild(empty);
      }

      for (let d = 1; d <= lastDay.getDate(); d++) {
        const dayDate = new Date(year, month, d, 12, 0, 0, 0);
        const dateKey = getISODateString(dayDate);
        const dayElement = document.createElement('div');
        dayElement.textContent = d;
        dayElement.className = 'day';

        const isPast = dayDate < today;
        const isTooFar = dayDate > thirtyDaysLater;
        const dayOfWeek = dayDate.getDay();
        const hours = horairesSalon[dayOfWeek] || [];
        const isClosedOfWeek = !hours || hours.length === 0;

        if (isPast || isTooFar || isClosedOfWeek) {
            dayElement.classList.add('full');
            dayElement.style.pointerEvents = 'none';
            dayElement.style.cursor = 'not-allowed';
            dayElement.style.opacity = '0.5';
            dayElement.style.backgroundColor = '#f0f0f0';
            
            if(isPast) dayElement.title = "Date passée";
            else if(isTooFar) dayElement.title = "Réservation trop éloignée";
            else if(isClosedOfWeek) dayElement.title = "Fermé ce jour";
        } else {
            dayElement.addEventListener('click', async () => {
                if (dayElement.classList.contains('full')) return;

                document.querySelectorAll('.calendar .day.active').forEach(d => d.classList.remove('active'));
                dayElement.classList.add('active');
                
                selectedDate = dayDate;
                saveToLocalStorage('selected_date', dateKey);
                
                // IMPORTANT : Changement de jour = Reset du slot ET de l'extra
                selectedSlot = null;
                saveToLocalStorage('selected_slot', null);
                saveToLocalStorage('selected_slot_extra', 0); // RESET PRIX
                
                await renderTimeSlots();
                updateNextButtonState(5);
                updateCircleCursor();
                
                // Mise à jour de l'estimation (le prix redescendra à la normale)
                updateEstimates({ 
                    forceDuration: true 
                });
            });
        }

        if (selectedDate && dayDate.toDateString() === selectedDate.toDateString()) {
          dayElement.classList.add('active');
        }

        daysContainer.appendChild(dayElement);
      }

      // Jours du mois suivant
      const totalCells = daysContainer.querySelectorAll('div').length;
      const extraDays = (7 - (totalCells % 7)) % 7;
      for (let d = 1; d <= extraDays; d++) {
        const nextMonthDate = new Date(year, month + 1, d, 12, 0, 0, 0);
        const dayElement = document.createElement('div');
        dayElement.textContent = d;
        dayElement.className = 'day next-month';
        dayElement.addEventListener('click', async () => {
          currentDate.setMonth(currentDate.getMonth() + 1);
          selectedDate = nextMonthDate;
          const dateStr = getISODateString(nextMonthDate);
          saveToLocalStorage('selected_date', dateStr);
          saveToLocalStorage('selected_slot_extra', 0); // Reset
          
          await renderCalendar();
          await renderTimeSlots();
          updateNextButtonState(5);
          updateCircleCursor();
          
          updateEstimates({ 
              forceDuration: true
          });
        });
        daysContainer.appendChild(dayElement);
      }

      await patchCalendarAvailability();
    }

    // -------------------------------------------------------------------
    // --- GESTION DES CRÉNEAUX & EXTRAS ---
    // -------------------------------------------------------------------

    // Fonction utilitaire pour trouver le montant de l'extra pour un slot précis
    function getExtraAmountForSlot(slotTime, extraCharges) {
        if (!extraCharges || extraCharges.length === 0) return 0;
        
        const [startStr] = slotTime.split(' - ');
        // On normalise "14:00" en "14:00:00" pour la comparaison lexicale si nécessaire,
        // ou on compare tel quel selon le format de start_time dans la DB.
        // Dans indexRoutes.js, la requête compare string vs string. 
        // Assurons-nous que le format est cohérent (HH:MM vs HH:MM:SS).
        // Le plus simple est de comparer HH:MM.
        
        const applicableExtra = extraCharges.find(extra => {
            // Cas journée entière
            if (!extra.start_time && !extra.end_time) return true; 
            
            // Cas plage horaire
            if (extra.start_time && extra.end_time) {
                // On prend les 5 premiers chars pour comparer HH:MM
                const slotStart = startStr.substring(0, 5);
                const extraStart = extra.start_time.substring(0, 5);
                const extraEnd = extra.end_time.substring(0, 5);
                
                return slotStart >= extraStart && slotStart < extraEnd;
            }
            return false;
        });

        return applicableExtra ? parseFloat(applicableExtra.amount) : 0;
    }

    export async function renderTimeSlots() {
      const container = document.querySelector('.slots-container');
      if (!container) return;

      if (!selectedDate) {
        container.style.display = 'none';
        return;
      }
      
      container.style.display = 'flex';
      
      try {
        const availableData = await generateTimeSlots(selectedDate);
        const allNewSlots = [...availableData.matin, ...availableData.aprem];
        const extraCharges = availableData.extraCharges || [];

        // Désélection si le slot n'existe plus
        if (selectedSlot && !allNewSlots.includes(selectedSlot)) {
            selectedSlot = null;
            saveToLocalStorage('selected_slot', null);
            saveToLocalStorage('selected_slot_extra', 0);
            updateNextButtonState(5);
            updateEstimates({ forceDuration: true }); // Recalcul sans l'extra
        }
        
        if (allNewSlots.length === 0) {
            container.innerHTML = '<p style="padding: 10px; color: #e74c3c; font-size: 12px; width: 100%;">Aucun créneau disponible pour cette date.</p>';
            return;
        }

        patchSlotContainer(container, allNewSlots, extraCharges);
        
      } catch (error) {
        console.error('Error rendering time slots:', error);
        container.innerHTML = '<p style="color: #e74c3c; padding: 10px;">Erreur de chargement des créneaux.</p>';
      }
    }

    function patchSlotContainer(container, newSlots, extraCharges) {
        const currentSlots = Array.from(container.querySelectorAll('.slot'));
        const newSlotsSet = new Set(newSlots);
        const currentSlotsMap = new Map();
        
        const p = container.querySelector('p');
        if (p) p.remove();

        currentSlots.forEach(slotEl => {
            const timeAttr = slotEl.getAttribute('data-slot-time');
            if (timeAttr) currentSlotsMap.set(timeAttr, slotEl);
        });

        // 1. Suppression
        currentSlotsMap.forEach((slotEl, timeAttr) => {
            if (!newSlotsSet.has(timeAttr)) {
                slotEl.remove();
            }
        });

        // 2. Ajout / Mise à jour
        let lastNode = null;

        newSlots.forEach(slotTime => {
            let element;
            
            if (currentSlotsMap.has(slotTime)) {
                element = currentSlotsMap.get(slotTime);
                // On met à jour le badge visuel au cas où les extras ont changé
                updateSlotBadge(element, slotTime, extraCharges);
            } else {
                element = createSlotElement(slotTime, extraCharges);
            }

            if (slotTime === selectedSlot) {
                element.classList.add('active');
            } else {
                element.classList.remove('active');
            }

            if (lastNode) {
                if (element.previousElementSibling !== lastNode) {
                    lastNode.after(element);
                }
            } else {
                if (container.firstElementChild !== element) {
                    container.prepend(element);
                }
            }
            lastNode = element;
        });
    }

    export async function initTimeSlots() {
      await renderTimeSlots();
    }

    function updateSlotBadge(slotElement, slotTime, extraCharges) {
        slotElement.classList.remove('has-extra');
        const existingBadge = slotElement.querySelector('.slot-extra-badge');
        if (existingBadge) existingBadge.remove();

        const amount = getExtraAmountForSlot(slotTime, extraCharges);

        if (amount > 0) {
            slotElement.classList.add('has-extra');
            const badge = document.createElement('div');
            badge.className = 'slot-extra-badge';
            badge.textContent = `+${Math.round(amount)}€`;
            slotElement.appendChild(badge);
        }
    }

    export function createSlotElement(slot, extraCharges = []) {
      const slotElement = document.createElement('span');
      slotElement.className = 'slot';
      slotElement.textContent = slot;
      slotElement.setAttribute('data-slot-time', slot); 
      
      updateSlotBadge(slotElement, slot, extraCharges);
      
      slotElement.addEventListener('click', () => {
        document.querySelectorAll('.slot.active').forEach(s => s.classList.remove('active'));
        slotElement.classList.add('active');
        
        selectedSlot = slot;
        saveToLocalStorage('selected_slot', selectedSlot);

        // --- MISE À JOUR DU PRIX ---
        // 1. On récupère le montant de l'extra pour ce créneau spécifique
        const extraAmount = getExtraAmountForSlot(slot, extraCharges);
        // 2. On le sauvegarde
        saveToLocalStorage('selected_slot_extra', extraAmount);

        updateNextButtonState(5);
        updateCircleCursor();
        
        // 3. On déclenche la mise à jour de l'estimation
        // estimation.js va lire 'selected_slot_extra' et l'ajouter au total
        updateEstimates({ 
            forceDuration: true
        });
      });
      return slotElement;
    }

    export async function generateTimeSlots(date, customSlotDuration = null) {
      const dateStr = getISODateString(date);
      const slots = { matin: [], aprem: [], extraCharges: [] };
      
      // 1. Durée du service
      const slotDuration = customSlotDuration || await getTimeEstimation();
      if (!slotDuration || slotDuration <= 0) {
        return slots;
      }

      // 2. Chargement des données (Réservations + Blocages + Extras)
      // IMPORTANT : On récupère occupiedSlots ICI pour l'avoir dans tous les cas
      const { blockedPeriods, customHours, extraCharges } = await fetchBlockedPeriods(date);
      const occupiedSlots = await fetchOccupiedSlots(date); 
      
      slots.extraCharges = extraCharges || [];

      // 3. CAS A : Horaires Personnalisés (ex: votre journée du 06/12)
      if (customHours.length > 0) {
        for (const customHour of customHours) {
          const { opening_time, closing_time } = customHour;
          const [startH, startM] = opening_time.split(':').map(Number);
          const [endH, endM] = closing_time.split(':').map(Number);
          
          // On passe occupiedSlots à la fonction de calcul
          const availableSlots = generateAvailableSlotsForPeriod(
            startH, startM, endH, endM, slotDuration, occupiedSlots, date, blockedPeriods
          );
          
          availableSlots.forEach(slot => {
            const [slotStartStr] = slot.split(' - ');
            const [slotH] = slotStartStr.split(':').map(Number);
            if (slotH < 14) slots.matin.push(slot);
            else slots.aprem.push(slot);
          });
        }
        return slots;
      }

      // 4. CAS B : Horaires Classiques
      const dayOfWeek = date.getDay();
      const hours = horairesSalon[dayOfWeek] || [];

      const isFullyBlocked = blockedPeriods.some(period => {
        const blockedDateStr = extractDateFromApiString(period.date);
        return blockedDateStr === dateStr && period.is_full_day === 1;
      });

      if (isFullyBlocked) {
        return slots;
      }

      for (const period of hours) {
        const { start_time, end_time } = period;
        const [startH, startM] = start_time.split(':').map(Number);
        const [endH, endM] = end_time.split(':').map(Number);
        
        const availableSlots = generateAvailableSlotsForPeriod(
          startH, startM, endH, endM, slotDuration, occupiedSlots, date, blockedPeriods
        );
        
        availableSlots.forEach(slot => {
          const [slotStartStr] = slot.split(' - ');
          const [slotH] = slotStartStr.split(':').map(Number);
          if (slotH < 14) slots.matin.push(slot);
          else slots.aprem.push(slot);
        });
      }

      return slots;
    }

    function generateAvailableSlotsForPeriod(
      startH, startM, endH, endM, slotDuration, occupiedSlots, date, blockedPeriods
    ) {
      const availableSlots = [];
      let currentH = startH;
      let currentM = startM;
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();

      // Boucle tant que le créneau rentre dans la plage horaire
      while (currentH < endH || (currentH === endH && currentM < endM)) {
        // Calcul de la fin du créneau potentiel
        const nextM = currentM + slotDuration;
        const nextH = currentH + Math.floor(nextM / 60);
        const finalM = nextM % 60;

        // Si ça dépasse l'heure de fermeture, on arrête
        if (nextH > endH || (nextH === endH && finalM > endM)) break;

        const slot = `${currentH.toString().padStart(2, '0')}:${currentM.toString().padStart(2, '0')} - ${nextH.toString().padStart(2, '0')}:${finalM.toString().padStart(2, '0')}`;

        // Si c'est aujourd'hui, on vérifie que l'heure n'est pas passée
        if (isToday) {
          const slotStart = new Date(date);
          slotStart.setHours(currentH, currentM, 0, 0);
          if (slotStart <= now) {
            // On avance au prochain créneau
            currentH = nextH;
            currentM = finalM;
            continue;
          }
        }

        // Vérification des conflits
        if (isSlotAvailable(slot, occupiedSlots, date, blockedPeriods)) {
          availableSlots.push(slot);
          // Si libre, on avance de la durée du service
          currentH = nextH;
          currentM = finalM;
        } else {
          // Si occupé, on saute DIRECTEMENT à la fin du conflit
          const conflictEndTime = findConflictEndTime(currentH, currentM, slotDuration, occupiedSlots, date, blockedPeriods);
          currentH = conflictEndTime.hours;
          currentM = conflictEndTime.minutes;
        }
      }

      return availableSlots;
    }

    function isSlotAvailable(slot, occupiedSlots, selectedDate, blockedPeriods) {
      const [startStr, endStr] = slot.split(' - ');
      const [startH, startM] = startStr.split(':').map(Number);
      const [endH, endM] = endStr.split(':').map(Number);

      const slotStart = new Date(selectedDate);
      slotStart.setHours(startH, startM, 0, 0);
      
      const slotEnd = new Date(selectedDate);
      slotEnd.setHours(endH, endM, 0, 0);

      // Vérification des réservations
      for (let occupied of occupiedSlots) {
        const occupiedStart = new Date(occupied.start);
        const occupiedEnd = new Date(occupied.end);
        
        // CORRECTION MAJEURE : Utilisation de getHours() (Local) au lieu de getUTCHours()
        const occupiedStartLocal = new Date(selectedDate);
        occupiedStartLocal.setHours(occupiedStart.getHours(), occupiedStart.getMinutes(), 0, 0);
        
        const occupiedEndLocal = new Date(selectedDate);
        occupiedEndLocal.setHours(occupiedEnd.getHours(), occupiedEnd.getMinutes(), 0, 0);
        
        // Chevauchement strict
        const hasOverlap = (slotStart < occupiedEndLocal && occupiedStartLocal < slotEnd);
        if (hasOverlap) return false;
      }

      // Vérification des périodes bloquées (ex: pause déjeuner)
      for (let blocked of blockedPeriods) {
        if (blocked.is_full_day === 0 && blocked.start_time && blocked.end_time) {
          const [blockedStartH, blockedStartM] = blocked.start_time.split(':').map(Number);
          const [blockedEndH, blockedEndM] = blocked.end_time.split(':').map(Number);
          
          const blockedStart = new Date(selectedDate);
          blockedStart.setHours(blockedStartH, blockedStartM, 0, 0);
          
          const blockedEnd = new Date(selectedDate);
          blockedEnd.setHours(blockedEndH, blockedEndM, 0, 0);
          
          const hasOverlap = (slotStart < blockedEnd && blockedStart < slotEnd);
          if (hasOverlap) return false;
        }
      }

      return true;
    }

    function findConflictEndTime(currentH, currentM, slotDuration, occupiedSlots, selectedDate, blockedPeriods) {
      // On calcule la fin théorique du créneau qu'on essayait de poser
      const nextM = currentM + slotDuration;
      const nextH = currentH + Math.floor(nextM / 60);
      const finalM = nextM % 60;
      
      const slotStart = new Date(selectedDate);
      slotStart.setHours(currentH, currentM, 0, 0);
      
      const slotEnd = new Date(selectedDate);
      slotEnd.setHours(nextH, finalM, 0, 0);
      
      // Par défaut, si on ne trouve pas mieux, on avance juste d'un créneau (sécurité)
      let latestEndTime = slotEnd;
      let foundConflict = false;

      // On cherche la réservation qui cause le conflit et QUAND elle finit
      for (let occupied of occupiedSlots) {
        const occupiedStart = new Date(occupied.start);
        const occupiedEnd = new Date(occupied.end);
        
        // CORRECTION : getHours() pour l'heure locale exacte
        const occupiedStartLocal = new Date(selectedDate);
        occupiedStartLocal.setHours(occupiedStart.getHours(), occupiedStart.getMinutes(), 0, 0);
        
        const occupiedEndLocal = new Date(selectedDate);
        occupiedEndLocal.setHours(occupiedEnd.getHours(), occupiedEnd.getMinutes(), 0, 0);
        
        const hasOverlap = (slotStart < occupiedEndLocal && occupiedStartLocal < slotEnd);
        
        // Si chevauchement, on regarde quand finit cette réservation
        if (hasOverlap) {
          // On prend la fin la plus tardive (cas de RDV qui s'enchaînent ou se chevauchent)
          if (!foundConflict || occupiedEndLocal > latestEndTime) {
            latestEndTime = occupiedEndLocal;
            foundConflict = true;
          }
        }
      }

      // Même chose pour les périodes bloquées
      for (let blocked of blockedPeriods) {
        if (blocked.is_full_day === 0 && blocked.start_time && blocked.end_time) {
          const [blockedStartH, blockedStartM] = blocked.start_time.split(':').map(Number);
          const [blockedEndH, blockedEndM] = blocked.end_time.split(':').map(Number);
          
          const blockedStart = new Date(selectedDate);
          blockedStart.setHours(blockedStartH, blockedStartM, 0, 0);
          
          const blockedEnd = new Date(selectedDate);
          blockedEnd.setHours(blockedEndH, blockedEndM, 0, 0);
          
          const hasOverlap = (slotStart < blockedEnd && blockedStart < slotEnd);
          
          if (hasOverlap) {
            if (!foundConflict || blockedEnd > latestEndTime) {
                latestEndTime = blockedEnd;
                foundConflict = true;
            }
          }
        }
      }

      return {
        hours: latestEndTime.getHours(),
        minutes: latestEndTime.getMinutes()
      };
    }

    // -------------------------------------------------------------------
    // --- API & DATA ---
    // -------------------------------------------------------------------
    export async function fetchBlockedPeriods(date) {
      try {
        const dateStr = getISODateString(date);
        const response = await fetch(`/reservations-api/blocked-periods?date=${dateStr}`);
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        return {
          blockedPeriods: data.blockedPeriods || [],
          customHours: data.customHours || [],
          extraCharges: data.extraCharges || []
        };
      } catch (error) {
        console.error('Error fetching blocked periods:', error);
        return { blockedPeriods: [], customHours: [], extraCharges: [] };
      }
    }

    export async function fetchOccupiedSlots(date) {
      try {
        const dateStr = getISODateString(date);
        const response = await fetch(`/reservations-api/slots?date=${dateStr}`);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const data = await response.json();
        return data.occupiedSlots || [];
      } catch (error) {
        console.error('Error fetching occupied slots:', error);
        return [];
      }
    }

    export async function fetchSalonHours() {
      try {
        const response = await fetch('/api/hours-api');
        if (!response.ok) throw new Error('Erreur lors du fetch des horaires');
        const data = await response.json();
        if (!data || typeof data !== 'object') {
          console.warn('Format de données horaires invalide:', data);
          return {0:[],1:[],2:[],3:[],4:[],5:[],6:[]};
        }
        const cleanedData = {};
        for (let day = 0; day <= 6; day++) {
          cleanedData[day] = Array.isArray(data[day]) ? data[day] : [];
        }
        return cleanedData;
      } catch (err) {
        console.error('Erreur fetchSalonHours:', err);
        return {0:[],1:[],2:[],3:[],4:[],5:[],6:[]};
      }
    }

    export function resetTimeEstimation() {
      estimatedDuration = 0;
      estimatedPrice = 0;
    }