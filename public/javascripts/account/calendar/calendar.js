// ===== CONSTANTES =====
const calendar = document.querySelector(".calendar-day");
const calendarList = document.querySelector(".calendar-list");
const viewToggleSvgs = document.querySelectorAll(".view-toggle svg.toggle-view");
const toggleViewSvg = document.querySelector(".toggle-view");
const lockSvg = document.querySelector(".lock");
const activeTimers = new Map();
let reservationsData = [];
let startHour = 9;
let endHour = 15;
let isListView = localStorage.getItem("isListView") !== "false";
let isLocked = localStorage.getItem("isLocked") === "true";
let calendarRendered = false;
let currentDate = new Date().toISOString().split('T')[0];
// Mapping des services
const serviceMapping = {
    "Dégradé + haut au ciseaux": "Dégradé + haut",
    "Dégradé sans couper le haut": "Dégradé seulement",
    "Coupe aux ciseaux seulement": "Coupe ciseaux",
    "Barbe courte-moyenne": "Barbe",
    "Barbe longue": "Barbe longue",
    "Bouc + moustache": "Bouc + moustache",
    "Moustache": "Moustache",
    "Cheveux Épais et/ou Dense": "Épais",
    "Cheveux Fins et/ou peu de masse": "Fins",
    "Dégradé à blanc": "À blanc",
    "Dégradé à gris": "À gris",
    "Couleur de cheveux Clair": "Clairs",
    "Couleur de cheveux Foncé": "Foncés",
    "Design": "Design",
    "Petit design": "Petit design",
    "Moyen design": "Moyen design",
    "Grand design": "Grand design",
    "Design sur mesure": "Design sur mesure",
    "Rasage de près": "Rasage",
    "+2 mois": "+2 mois",
};

// ===== FONCTIONS UTILITAIRES =====
function timeToMinutes(timeStr) {
    const [h, m] = timeStr.split(":").map(Number);
    return h * 60 + m;
}
function minutesToTime(minutes) {
    const h = Math.floor(minutes / 60).toString().padStart(2, '0');
    const m = (minutes % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
}
function formatDuration(minutes) {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}min` : `${hours}h`;
}
function formatDate(dateStr) {
    const date = new Date(dateStr);
    const options = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    return date.toLocaleDateString('fr-FR', options);
}
function formatFrenchPhoneNumber(phoneNumber) {
    if (!phoneNumber) return "";
    const cleaned = phoneNumber.replace(/\D/g, '');
    let formatted = cleaned;
    if (cleaned.startsWith('33')) {
        formatted = '0' + cleaned.substring(2);
    } else if (cleaned.startsWith('+33')) {
        formatted = '0' + cleaned.substring(3);
    }
    const match = formatted.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    if (match) {
        return `${match[1]} ${match[2]} ${match[3]} ${match[4]} ${match[5]}`;
    }
    return formatted;
}

function formatDateTime(dateString) {
    if (!dateString) return "Jamais";
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0'); // Les mois commencent à 0
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function formatDateBirthday(dateString) {
    if (!dateString) return "Non renseigné";
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0'); // Les mois commencent à 0
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
}

function getDaysUntilBirthday(birthday) {
    if (!birthday) return null;
    const today = new Date();
    const birthDate = new Date(birthday);

    birthDate.setFullYear(today.getFullYear());

    if (birthDate < today) {
        birthDate.setFullYear(today.getFullYear() + 1);
    }

    const diffTime = birthDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
}

function isBookingInFuture(booking) {
    const now = new Date();
    const [bookingHour, bookingMinute] = booking.meet_hour.split(':').map(Number);
    const bookingDateTime = new Date(booking.meet_date);
    bookingDateTime.setHours(bookingHour, bookingMinute, 0, 0);
    return bookingDateTime > now;
}
function isBookingNow(booking) {
    const now = new Date();
    const [startHour, startMinute] = booking.meet_hour.split(':').map(Number);
    const endMinutes = startMinute + booking.total_minutes;
    const endHour = startHour + Math.floor(endMinutes / 60);
    const endMinute = endMinutes % 60;
    const startTime = new Date(booking.meet_date);
    startTime.setHours(startHour, startMinute, 0, 0);
    const endTime = new Date(booking.meet_date);
    endTime.setHours(endHour, endMinute, 0, 0);
    return now >= startTime && now <= endTime;
}
function getSupplementsAndDetails(booking) {
    const supplementsList = [];
    if (booking.supplement_service) supplementsList.push(serviceMapping[booking.supplement_service] || booking.supplement_service);
    if (booking.suplement_lastmeet) supplementsList.push("+2 mois");
    if (booking.supplement_1) supplementsList.push(serviceMapping[booking.supplement_1] || booking.supplement_1);
    if (booking.supplement_2) supplementsList.push(serviceMapping[booking.supplement_2] || booking.supplement_2);
    if (booking.supplement_3) supplementsList.push(serviceMapping[booking.supplement_3] || booking.supplement_3);
    const detailsCoupe = [];
    if (booking.details_coupe_degrade_level) detailsCoupe.push(serviceMapping[booking.details_coupe_degrade_level] || booking.details_coupe_degrade_level);
    if (booking.details_coupe_hair_color) detailsCoupe.push(serviceMapping[booking.details_coupe_hair_color] || booking.details_coupe_hair_color);
    if (booking.details_coupe_épaisseur) detailsCoupe.push(serviceMapping[booking.details_coupe_épaisseur] || booking.details_coupe_épaisseur);
    return {
        supplementsList,
        supplements: supplementsList.join(", "),
        detailsCoupe: detailsCoupe.join(", ")
    };
}
function getBookingDescription(booking) {
    const { supplements, detailsCoupe } = getSupplementsAndDetails(booking);
    const descParts = [];
    if (booking.coupe_service && serviceMapping[booking.coupe_service]) {
        descParts.push(serviceMapping[booking.coupe_service]);
    }
    if (booking.barbe_service && serviceMapping[booking.barbe_service]) {
        descParts.push(serviceMapping[booking.barbe_service]);
    }
    if (booking.design_service && serviceMapping[booking.design_service]) {
        descParts.push(serviceMapping[booking.design_service]);
    }
    if (detailsCoupe) descParts.push(detailsCoupe);
    if (supplements) descParts.push(`${supplements}`);
    descParts.push(`${booking.total_minutes} min • ${booking.total_price}€`);
    return descParts.join(" • ");
}
// ===== GESTION DES TIMERS =====
function startTimer(bookingId, durationMinutes) {
    const timerElement = document.querySelector(`.timer-circle[data-booking-id="${bookingId}"]`);
    if (!timerElement) return;

    // 1. Création ou récupération des éléments
    let timerIcon = timerElement.querySelector('.timer-icon');
    if (!timerIcon) {
        timerIcon = document.createElement('div');
        timerIcon.className = 'timer-icon';
        timerElement.appendChild(timerIcon);
    }
    
    // IMPORTANT : Quand le timer tourne, on affiche l'icône PAUSE (||)
    timerIcon.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`;

    let timerTime = timerElement.querySelector('.timer-time');
    if (!timerTime) {
        timerTime = document.createElement('div');
        timerTime.className = 'timer-time';
        timerElement.appendChild(timerTime);
    }

    const progressCircle = timerElement.querySelector('.timer-progress');

    // 2. Logique temporelle (inchangée pour la précision)
    let savedTimer = JSON.parse(localStorage.getItem(`timer_${bookingId}`));
    let remainingSeconds;

    if (savedTimer && savedTimer.isPaused) {
        remainingSeconds = savedTimer.remainingSeconds;
    } else if (savedTimer && !savedTimer.isPaused && savedTimer.endTime) {
        const secondsLeft = Math.ceil((savedTimer.endTime - Date.now()) / 1000);
        remainingSeconds = Math.max(0, secondsLeft);
    } else {
        remainingSeconds = durationMinutes * 60;
    }

    const endTime = Date.now() + (remainingSeconds * 1000);

    if (activeTimers.has(bookingId)) {
        clearInterval(activeTimers.get(bookingId).intervalId);
        activeTimers.delete(bookingId);
    }

    function updateTimer() {
        const now = Date.now();
        const secondsLeft = Math.ceil((endTime - now) / 1000);
        const displaySeconds = Math.max(0, secondsLeft);

        const minutes = Math.floor(displaySeconds / 60);
        const seconds = displaySeconds % 60;
        timerTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;

        const circumference = 62.83;
        const totalSeconds = durationMinutes * 60;
        // Barre qui diminue
        const progress = circumference - ((displaySeconds / totalSeconds) * circumference);
        progressCircle.style.strokeDashoffset = (displaySeconds / totalSeconds) * circumference;

        // Gestion des couleurs
        if (displaySeconds <= totalSeconds * 0.33) {
            progressCircle.style.stroke = '#F44336'; 
            timerElement.classList.add('ended');
        } else if (displaySeconds <= totalSeconds * 0.66) {
            progressCircle.style.stroke = '#FF9800'; 
            timerElement.classList.remove('ended');
        } else {
            progressCircle.style.stroke = '#4CAF50'; 
            timerElement.classList.remove('ended');
        }

        if (displaySeconds <= 0) {
            clearInterval(intervalId);
            activeTimers.delete(bookingId);
            localStorage.removeItem(`timer_${bookingId}`);
            timerElement.classList.remove('paused');
            timerTime.textContent = "0:00";
            // À la fin, on peut enlever l'icône ou laisser une croix
            timerIcon.remove(); 
            return;
        }

        localStorage.setItem(`timer_${bookingId}`, JSON.stringify({
            endTime: endTime,
            remainingSeconds: displaySeconds,
            isPaused: false
        }));
    }

    const intervalId = setInterval(updateTimer, 100);
    activeTimers.set(bookingId, { intervalId, endTime });
    
    timerElement.classList.remove('paused');
    updateTimer();
}

function pauseTimer(bookingId) {
    const timerData = activeTimers.get(bookingId);
    if (!timerData) return;

    clearInterval(timerData.intervalId);
    activeTimers.delete(bookingId);

    const now = Date.now();
    const remainingSeconds = Math.max(0, Math.ceil((timerData.endTime - now) / 1000));

    const timerElement = document.querySelector(`.timer-circle[data-booking-id="${bookingId}"]`);
    if (timerElement) {
        timerElement.classList.add('paused');
        
        // IMPORTANT : En pause, on met l'icône PLAY (▶)
        const timerIcon = timerElement.querySelector('.timer-icon');
        if (timerIcon) {
            timerIcon.innerHTML = `<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>`;
        }
    }

    localStorage.setItem(`timer_${bookingId}`, JSON.stringify({
        remainingSeconds: remainingSeconds,
        isPaused: true,
        endTime: null
    }));
}

function resumeTimer(bookingId) {
    const timerElement = document.querySelector(`.timer-circle[data-booking-id="${bookingId}"]`);
    if (!timerElement) return;
    
    const durationMinutes = parseInt(timerElement.getAttribute('data-duration'), 10);
    // startTimer va lire le localStorage, voir le "remainingSeconds" et relancer le calcul
    startTimer(bookingId, durationMinutes);
}

function restoreTimers() {
    const timerCircles = document.querySelectorAll('.timer-circle');
    const visibleBookingIds = new Set();

    // Récupérer les IDs des réservations visibles
    if (isListView) {
        document.querySelectorAll('.reservation-content').forEach(el => {
            const bookingId = el.getAttribute('data-booking-id');
            if (bookingId) visibleBookingIds.add(bookingId);
        });
    } else {
        document.querySelectorAll('.booking').forEach(el => {
            const bookingId = el.getAttribute('data-booking-id');
            if (bookingId) visibleBookingIds.add(bookingId);
        });
    }

    // Ne restaurer que les timers des réservations visibles
    timerCircles.forEach(timerCircle => {
        const bookingId = timerCircle.getAttribute('data-booking-id');
        if (!visibleBookingIds.has(bookingId)) return;

        const durationMinutes = parseInt(timerCircle.getAttribute('data-duration'), 10);
        const savedTimer = JSON.parse(localStorage.getItem(`timer_${bookingId}`));
        if (savedTimer) {
            if (savedTimer.isPaused) {
                // Logique pour l'état en pause
                const remaining = savedTimer.remainingSeconds;
                const minutes = Math.floor(remaining / 60);
                const seconds = remaining % 60;
                const timerTime = timerCircle.querySelector('.timer-time') || document.createElement('div');
                timerTime.className = 'timer-time';
                if (!timerCircle.contains(timerTime)) timerCircle.appendChild(timerTime);
                timerTime.textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;
                const progressCircle = timerCircle.querySelector('.timer-progress');
                const circumference = 62.83;
                progressCircle.style.strokeDashoffset = (remaining / (durationMinutes * 60)) * circumference;
                timerCircle.classList.add('paused');
            } else {
                // Relancer le timer
                startTimer(bookingId, durationMinutes);
            }
        }
    });
}


// ===== RENDU DE LA VUE LISTE =====
function renderCalendarList() {
    calendarList.innerHTML = '';
    const todayReservations = reservationsData.filter(res =>
        res.meet_date.split('T')[0] === currentDate && !res.is_canceled
    );
    if (todayReservations.length === 0) {
        calendarList.innerHTML = `
            <div class="no-reservations">
                <svg viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="currentColor"/>
                    <path d="M12.5 7H11v6l5.25 3.15.75-1.23-4.5-2.67z" fill="currentColor"/>
                </svg>
                <p>Aucune réservation pour ce jour.</p>
            </div>
        `;
        return;
    }
    let filteredBookings = [...todayReservations];
    if (isLocked) {
        filteredBookings = filteredBookings.filter(booking => isBookingInFuture(booking) || isBookingNow(booking));
    }
    if (filteredBookings.length === 0) {
        calendarList.innerHTML = `
            <div class="no-reservations">
                <svg viewBox="0 0 24 24" fill="none">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="currentColor"/>
                    <path d="M12.5 7H11v6l5.25 3.15.75-1.23-4.5-2.67z" fill="currentColor"/>
                </svg>
                <p>Aucune réservation à venir pour aujourd'hui.</p>
            </div>
        `;
        return;
    }
    const dayTitle = document.createElement("div");
    dayTitle.className = "day-title";
    dayTitle.innerHTML = `
        <h4>${formatDate(currentDate)}</h4>
        <p>${filteredBookings.length} ${filteredBookings.length > 1 ? 'réservations' : 'réservation'}</p>
    `;
    calendarList.appendChild(dayTitle);
    const reservationsContainer = document.createElement("div");
    reservationsContainer.className = "reservations-container";
    filteredBookings.forEach(booking => {
        const [startHour, startMinute] = booking.meet_hour.split(':').map(Number);
        const endMinutes = startMinute + booking.total_minutes;
        const endHour = startHour + Math.floor(endMinutes / 60);
        const endMinute = endMinutes % 60;
        const endTime = `${endHour.toString().padStart(2, '0')}:${endMinute.toString().padStart(2, '0')}`;
        booking.desc = getBookingDescription(booking);
        booking.name = `${booking.first_name} ${booking.last_name}`;
        booking.start = booking.meet_hour;
        booking.end = endTime;
        const reservationContent = document.createElement("div");
        reservationContent.className = "reservation-content";
        if (isBookingNow(booking)) {
            reservationContent.classList.add("active");
        }
        reservationContent.innerHTML = `
            <div class="title">
                <div class="logo-pdp">${booking.first_name[0].toUpperCase()}${booking.last_name[0].toUpperCase()}</div>
                <div class="info">
                    <h6 class="hour">${booking.start} - ${booking.end}</h6>
                    <div class="name-indicators">
                        <h5 class="name" data-booking-id="${booking.id}">${booking.name}</h5>
                        <div class="indicators">
                            ${booking.indicators.hasDebt ? '<span class="indicator debt"></span>' : ''}
                            ${booking.indicators.hasNote ? '<span class="indicator note"></span>' : ''}
                            ${booking.indicators.hasAdjustment ? '<span class="indicator adjustment"></span>' : ''}
                        </div>
                    </div>
                </div>
            </div>
            <p class="desc">${booking.desc}</p>
            <div class="end">
                <div class="phone-container">
                    <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M8.89397 7.72522L8.57133 8.04595C8.57133 8.04595 7.80449 8.80848 5.71136 6.72718C3.61825 4.64596 4.38508 3.88348 4.38508 3.88348L4.58823 3.68147C5.08874 3.18384 5.13591 2.38489 4.69922 1.80163L3.80606 0.608513C3.26561 -0.113392 2.2213 -0.208755 1.60186 0.407169L0.490059 1.51266C0.182912 1.81806 -0.0229159 2.21396 0.00204581 2.65314C0.0659021 3.7767 0.574252 6.19416 3.41088 9.01467C6.41899 12.0057 9.24148 12.1245 10.3957 12.0169C10.7608 11.9829 11.0783 11.797 11.3341 11.5426L12.3404 10.5421C13.0196 9.86672 12.8281 8.70888 11.959 8.2365L10.6057 7.50082C10.0351 7.19064 9.33994 7.28173 8.89397 7.72522Z" fill="#603AC4"/></svg>
                    <span>${formatFrenchPhoneNumber(booking.phone)}</span>
                </div>
                <div class="more-and-timer">
                    <div class="timer-circle" data-booking-id="${booking.id}" data-duration="${booking.total_minutes}">
                        <svg viewBox="0 0 24 24" width="24" height="24">
                            <circle class="timer-background" cx="12" cy="12" r="10" fill="none" stroke="#e0e0e0" stroke-width="2"></circle>
                            <circle class="timer-progress" cx="12" cy="12" r="10" fill="none" stroke="#4CAF50" stroke-width="2" stroke-dasharray="62.83" stroke-dashoffset="62.83" transform="rotate(-90 12 12)"></circle>
                        </svg>
                    </div>
                    <div class="more">
                        <span></span><span></span><span></span>
                        <div class="dropdown-menu">
                            <div class="menu-item" data-action="view-details">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                                    <circle cx="12" cy="12" r="3"></circle>
                                </svg>
                                Voir plus
                            </div>
                            <div class="menu-item" data-action="add-time">
                                ${booking.indicators.hasAdjustment ? '<span class="indicator adjustment"></span>' : ''}
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="10"></circle>
                                    <polyline points="12 6 12 12 16 14"></polyline>
                                </svg>
                                Ajuster du temps
                            </div>
                            <div class="menu-item" data-action="client-debt">
                                ${booking.indicators.hasDebt ? '<span class="indicator debt"></span>' : ''}
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                    <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
                                    <path d="M10 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-6z"></path>
                                </svg>
                                Ajouter une dette
                            </div>
                            <div class="menu-item" data-action="client-note">
                                ${booking.indicators.hasNote ? '<span class="indicator note"></span>' : ''}
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                                    <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
                                    <path d="M10 15H8v-2h2v2z"></path>
                                    <path d="M14 15h-4v2h4v-2z"></path>
                                </svg>
                                Ajouter une note
                            </div>
                            <div class="menu-item" data-action="reschedule">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="16" y1="2" x2="16" y2="6"></line>
                                    <line x1="8" y1="2" x2="8" y2="6"></line>
                                    <line x1="3" y1="10" x2="21" y2="10"></line>
                                </svg>
                                Reprogrammer
                            </div>
                            <div class="menu-item danger" data-action="delete">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="3 6 5 6 21 6"></polyline>
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                    <line x1="10" y1="11" x2="10" y2="17"></line>
                                    <line x1="14" y1="11" x2="14" y2="17"></line>
                                </svg>
                                Supprimer
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        reservationsContainer.appendChild(reservationContent);
        reservationContent.querySelector('.phone-container').setAttribute('data-tel', 'tel:' + booking.phone);
        reservationContent.querySelector('.name').addEventListener('click', (e) => {
            e.stopPropagation();
            const bookingId = e.target.getAttribute('data-booking-id');
            const booking = reservationsData.find(b => b.id == bookingId);
            if (booking && typeof showReservationPopup === 'function') {
                showReservationPopup(booking);
            }
        });
        reservationContent.setAttribute('data-booking-id', booking.id);
    });
    calendarList.appendChild(reservationsContainer);
    setupDropdownEvents();
    setupTimerEvents();
    restoreTimers();
}
// ===== RENDU DE LA VUE CALENDRIER =====
function renderCalendar() {
    calendar.innerHTML = '';
    const todayReservations = reservationsData.filter(res =>
        res.meet_date.split('T')[0] === currentDate && !res.is_canceled
    );
    const totalHours = endHour - startHour;
    const dayStart = startHour * 60;
    const dayEnd = endHour * 60;
    for (let h = startHour; h < endHour; h++) {
        const hourBlock = document.createElement("div");
        hourBlock.className = "hour-block";
        hourBlock.style.top = `${((h - startHour) / totalHours) * 100}%`;
        hourBlock.style.height = `${(1 / totalHours) * 100}%`;
        const label = document.createElement("div");
        label.className = "hour-label";
        label.textContent = `${h}h`;
        hourBlock.appendChild(label);
        calendar.appendChild(hourBlock);
    }
    let filteredReservations = todayReservations
        .map(res => {
            const [startHourStr, startMinute] = res.meet_hour.split(':').map(Number);
            const resStart = timeToMinutes(res.meet_hour);
            const resEnd = resStart + res.total_minutes;
            const displayEnd = Math.min(resEnd, dayEnd);
            return {
                ...res,
                start: res.meet_hour,
                end: minutesToTime(displayEnd),
                displayEnd: minutesToTime(displayEnd),
                endMin: displayEnd,
                name: `${res.first_name} ${res.last_name}`,
                desc: getBookingDescription(res)
            };
        })
        .filter(res => {
            const resStart = timeToMinutes(res.start);
            return res.endMin > dayStart && resStart < dayEnd;
        })
        .sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));
    if (filteredReservations.length > 0) {
        const firstStart = timeToMinutes(filteredReservations[0].start);
        if (firstStart > dayStart) {
            addEmptySlot(dayStart, firstStart);
        }
    }
    filteredReservations.forEach((res, index) => {
        const resStart = timeToMinutes(res.start);
        const offsetPercent = ((resStart - dayStart) / (totalHours * 60)) * 100;
        const heightPercent = ((res.endMin - resStart) / (totalHours * 60)) * 100;
        addBooking(res, offsetPercent, heightPercent);
        if (index < filteredReservations.length - 1) {
            const nextStart = timeToMinutes(filteredReservations[index + 1].start);
            if (nextStart > res.endMin) {
                addEmptySlot(res.endMin, nextStart);
            }
        }
    });
    if (filteredReservations.length > 0) {
        const lastEnd = filteredReservations[filteredReservations.length - 1].endMin;
        if (lastEnd < dayEnd) {
            addEmptySlot(lastEnd, dayEnd);
        }
    }
    updateCurrentTimeLine();
    if (window.calendarInterval) clearInterval(window.calendarInterval);
    window.calendarInterval = setInterval(updateCurrentTimeLine, 60000);
    calendarRendered = true;
}
function addEmptySlot(startMin, endMin) {
    const gapDuration = endMin - startMin;
    const totalHours = endHour - startHour;
    const gapOffsetPercent = ((startMin - startHour * 60) / (totalHours * 60)) * 100;
    const gapHeightPercent = (gapDuration / (totalHours * 60)) * 100;
    const emptySlot = document.createElement("div");
    emptySlot.className = "booking empty-slot";
    emptySlot.style.top = `${gapOffsetPercent}%`;
    emptySlot.style.left = `60px`;
    emptySlot.style.right = `10px`;
    emptySlot.style.height = `${gapHeightPercent}%`;
    emptySlot.innerHTML = `
        <div class="empty-content">
            <span class="pause-duration">${formatDuration(gapDuration)}</span>
        </div>
    `;
    calendar.appendChild(emptySlot);
}
function addBooking(res, offsetPercent, heightPercent) {
    const booking = document.createElement("div");
    booking.className = "booking";
    booking.style.top = `${offsetPercent}%`;
    booking.style.left = `60px`;
    booking.style.right = `10px`;
    booking.style.height = `${heightPercent}%`;
    booking.innerHTML = `
        <div class="title">
            <div class="time">${res.start} - ${res.displayEnd}</div>
            <div class="name-indicators">
                <div class="name">${res.name}</div>
                <div class="indicators">
                    ${res.indicators.hasDebt ? '<span class="indicator debt"></span>' : ''}
                    ${res.indicators.hasNote ? '<span class="indicator note"></span>' : ''}
                    ${res.indicators.hasAdjustment ? '<span class="indicator adjustment"></span>' : ''}
                </div>
            </div>
        </div>
        <div class="desc">${res.desc}</div>
        <div class="more-and-timer">
            <div class="timer-circle" data-booking-id="${res.id}" data-duration="${res.total_minutes}">
                <svg viewBox="0 0 24 24" width="24" height="24">
                    <circle class="timer-background" cx="12" cy="12" r="10" fill="none" stroke="#e0e0e0" stroke-width="2"></circle>
                    <circle class="timer-progress" cx="12" cy="12" r="10" fill="none" stroke="#4CAF50" stroke-width="2" stroke-dasharray="62.83" stroke-dashoffset="62.83" transform="rotate(-90 12 12)"></circle>
                </svg>
            </div>
            <div class="dots">
                <span></span><span></span><span></span>
                <div class="dropdown-menu">
                    <div class="menu-item" data-action="view-details">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                            <circle cx="12" cy="12" r="3"></circle>
                        </svg>
                        Voir plus
                    </div>
                    <div class="menu-item" data-action="add-time">
                        ${res.indicators.hasAdjustment ? '<span class="indicator adjustment"></span>' : ''}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10"></circle>
                            <polyline points="12 6 12 12 16 14"></polyline>
                        </svg>
                        Ajuster du temps
                    </div>
                    <div class="menu-item" data-action="client-debt">
                        ${res.indicators.hasDebt ? '<span class="indicator debt"></span>' : ''}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
                            <path d="M10 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-6z"></path>
                        </svg>
                        Ajouter une dette
                    </div>
                    <div class="menu-item" data-action="client-note">
                        ${res.indicators.hasNote ? '<span class="indicator note"></span>' : ''}
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
                            <path d="M10 15H8v-2h2v2z"></path>
                            <path d="M14 15h-4v2h4v-2z"></path>
                        </svg>
                        Ajouter une note
                    </div>
                    <div class="menu-item" data-action="reschedule">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                            <line x1="16" y1="2" x2="16" y2="6"></line>
                            <line x1="8" y1="2" x2="8" y2="6"></line>
                            <line x1="3" y1="10" x2="21" y2="10"></line>
                        </svg>
                        Reprogrammer
                    </div>
                    <div class="menu-item danger" data-action="delete">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                        Supprimer
                    </div>
                </div>
            </div>
        </div>
    `;
    calendar.appendChild(booking);
    booking.setAttribute('data-booking-id', res.id);
    setupDropdownEvents();
    setupTimerEvents();
    restoreTimers();
}
function updateCurrentTimeLine() {
    const oldLines = document.querySelectorAll(".current-time-line, .current-time-label");
    oldLines.forEach(el => el.remove());
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const totalHours = endHour - startHour;
    const dayStart = startHour * 60;
    const dayEnd = endHour * 60;
    if (currentMinutes >= dayStart && currentMinutes <= dayEnd) {
        const currentTimeLine = document.createElement("div");
        currentTimeLine.className = "current-time-line";
        const offsetPercent = ((currentMinutes - dayStart) / (totalHours * 60)) * 100;
        currentTimeLine.style.top = `${offsetPercent}%`;
        const timeLabel = document.createElement("div");
        timeLabel.className = "current-time-label";
        timeLabel.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
        timeLabel.style.position = "absolute";
        timeLabel.style.left = "10px";
        timeLabel.style.top = `${offsetPercent - 1.5}%`;
        calendar.appendChild(currentTimeLine);
        calendar.appendChild(timeLabel);
    }
}
// ===== ÉCOUTEURS D'ÉVÉNEMENTS POUR LES TIMERS =====
function setupTimerEvents() {
    const timerCircles = document.querySelectorAll('.timer-circle');
    timerCircles.forEach(timerCircle => {
        const bookingId = timerCircle.getAttribute('data-booking-id');
        timerCircle.addEventListener('click', (e) => {
            e.stopPropagation();
            const timer = activeTimers.get(bookingId);
            const savedTimer = JSON.parse(localStorage.getItem(`timer_${bookingId}`));
            if (timer) {
                if (timer.isPaused) {
                    resumeTimer(bookingId);
                } else {
                    pauseTimer(bookingId);
                }
            } else if (savedTimer && savedTimer.isPaused) {
                resumeTimer(bookingId);
            } else {
                const durationMinutes = parseInt(timerCircle.getAttribute('data-duration'), 10);
                startTimer(bookingId, durationMinutes);
            }
        });
        timerCircle.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            resetTimer(bookingId);
        });
    });
}


function resetTimerUI(bookingId) {
    const timerElement = document.querySelector(`.timer-circle[data-booking-id="${bookingId}"]`);
    if (!timerElement) return;

    // Reset visuel du cercle
    timerElement.classList.remove('paused', 'ended');
    const progressCircle = timerElement.querySelector('.timer-progress');
    if (progressCircle) {
        progressCircle.style.strokeDashoffset = '62.83';
        progressCircle.style.stroke = '#4CAF50';
    }

    // Suppression des éléments centraux
    const timerTime = timerElement.querySelector('.timer-time');
    if (timerTime) timerTime.remove();

    const timerIcon = timerElement.querySelector('.timer-icon');
    if (timerIcon) timerIcon.remove();
}


function resetTimer(bookingId) {
    // 1. Vérifier si un timer est actif ou enregistré
    const timerElement = document.querySelector(`.timer-circle[data-booking-id="${bookingId}"]`);
    const savedTimer = JSON.parse(localStorage.getItem(`timer_${bookingId}`));

    // 2. Si aucun timer n'est actif ou enregistré, ne pas afficher la pop-up
    if (!timerElement || (!savedTimer && !activeTimers.has(bookingId))) {
        // Supprimer directement le timer sans afficher de pop-up
        resetTimerUI(bookingId);
        return;
    }

    // 3. Arrêter le timer s'il est actif
    if (activeTimers.has(bookingId)) {
        clearInterval(activeTimers.get(bookingId).intervalId);
        activeTimers.delete(bookingId);
    }

    // 4. Récupérer le temps restant
    let remainingSeconds = 0;
    if (savedTimer) {
        if (savedTimer.isPaused) {
            remainingSeconds = savedTimer.remainingSeconds;
        } else if (savedTimer.endTime) {
            const secondsLeft = Math.ceil((savedTimer.endTime - Date.now()) / 1000);
            remainingSeconds = Math.max(0, secondsLeft);
        }
    }

    // 5. Afficher la pop-up de confirmation uniquement si un timer existe
    showResetTimerConfirmation(bookingId, remainingSeconds);
}


// ===== MISE À JOUR DE L'INTERFACE =====
function updateToggleViewSvg() {
    toggleViewSvg.classList.remove("redus");
    if (isListView) {
        toggleViewSvg.innerHTML = `
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
                <path d="M1 25.375H14.125" stroke="#603AC4" stroke-width="2" stroke-linecap="round"/>
                <path d="M1 16H14.125" stroke="#603AC4" stroke-width="2" stroke-linecap="round"/>
                <path d="M1 6.625H14.125" stroke="#603AC4" stroke-width="2" stroke-linecap="round"/>
                <path d="M25.375 1V31M25.375 1L19.75 8.5M25.375 1L31 8.5M25.375 31L31 23.5M25.375 31L19.75 23.5" stroke="#603AC4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
    } else {
        toggleViewSvg.classList.add("redus");
        toggleViewSvg.innerHTML = `
            <svg width="51" height="30" viewBox="0 0 51 30" fill="none">
                <path d="M21.25 4.875H4.25" stroke="#603AC4" stroke-width="3" stroke-linecap="round"/>
                <path d="M17 15.5H4.25" stroke="#603AC4" stroke-width="3" stroke-linecap="round"/>
                <path d="M21.25 26.125H4.25" stroke="#603AC4" stroke-width="3" stroke-linecap="round"/>
                <path d="M36.125 26.125C41.993 26.125 46.75 21.368 46.75 15.5C46.75 9.63197 41.993 4.875 36.125 4.875C30.257 4.875 25.5 9.63197 25.5 15.5C25.5 21.368 30.257 26.125 36.125 26.125Z" stroke="#603AC4" stroke-width="3"/>
                <path d="M36.125 11.25V15.1732L38.25 17.625" stroke="#603AC4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`;
    }
}
// ===== TOGGLE VUE LISTE/CALENDRIER =====
function toggleCalendarView() {
    isListView = !isListView;
    localStorage.setItem("isListView", isListView);
    updateToggleViewSvg();
    if (isListView) {
        calendarList.style.display = "flex";
        calendar.style.display = "none";
        lockSvg.style.display = "block";
        renderCalendarList();
    } else {
        calendarList.style.display = "none";
        calendar.style.display = "block";
        lockSvg.style.display = "none";
        renderCalendar();
    }
}
// ===== TOGGLE VERROUILLAGE =====
function toggleLock() {
    if (!isListView) return;
    isLocked = !isLocked;
    lockSvg.style.opacity = isLocked ? "1" : "0.5";
    localStorage.setItem("isLocked", isLocked);
    renderCalendarList();
}
// ===== NAVIGATION ENTRE LES JOURS =====
async function navigateDay(direction) {
    let newDate = new Date(currentDate);
    newDate.setDate(newDate.getDate() + direction);
    let newDateStr = newDate.toISOString().split('T')[0];
    while (!(await isDayOpen(newDateStr))) {
        newDate.setDate(newDate.getDate() + direction);
        newDateStr = newDate.toISOString().split('T')[0];
    }
    currentDate = newDateStr;
    calendarRendered = false;
    document.querySelector(".select-date h3").textContent = formatDate(currentDate);
    await updateOpeningHours();
    fetchReservationsForDay(currentDate);
}
// ===== ÉCOUTEURS D'ÉVÉNEMENTS =====
viewToggleSvgs.forEach(svg => {
    svg.addEventListener("click", toggleCalendarView);
    svg.style.cursor = "pointer";
});
lockSvg.addEventListener("click", toggleLock);
document.querySelector(".select-date .back").addEventListener("click", () => navigateDay(-1));
document.querySelector(".select-date .next").addEventListener("click", () => navigateDay(1));
// ===== INITIALISATION =====
async function initCalendar() {
    updateToggleViewSvg();
    lockSvg.style.opacity = isLocked ? "1" : "0.5";
    if (!(await isDayOpen(currentDate))) {
        currentDate = await findNextOpenDay(currentDate, 1);
    }
    const header = document.querySelector(".select-date h3");
    header.textContent = formatDate(currentDate);
    await updateOpeningHours();
    await fetchReservationsForDay(currentDate);
    if (isListView) {
        calendarList.style.display = "flex";
        calendar.style.display = "none";
        lockSvg.style.display = "block";
        renderCalendarList();
    } else {
        calendarList.style.display = "none";
        calendar.style.display = "block";
        lockSvg.style.display = "none";
        renderCalendar();
    }
}
// ===== FONCTIONS API =====
async function fetchReservationsForDay(date) {
    try {
        const response = await fetch(`/api/reservations-day?date=${date}`);
        if (!response.ok) {
            throw new Error("Erreur lors de la récupération des réservations.");
        }
        reservationsData = await response.json();
        if (isListView) {
            renderCalendarList();
        } else {
            renderCalendar();
        }
    } catch (error) {
        console.error("Erreur :", error);
    }
}
async function fetchOpeningHoursForDay(date) {
    const dayOfWeek = new Date(date).getDay();
    try {
        const response = await fetch(`/api/opening-hour-day?day=${dayOfWeek}`);
        if (!response.ok) {
            throw new Error("Erreur lors de la récupération des horaires.");
        }
        const data = await response.json();
        return data;
    } catch (error) {
        console.error("Erreur :", error);
        return { open: false };
    }
}
async function updateOpeningHours() {
    const openingHours = await fetchOpeningHoursForDay(currentDate);
    if (openingHours.open) {
        startHour = parseInt(openingHours.start_time.split(':')[0], 10);
        endHour = parseInt(openingHours.end_time.split(':')[0], 10);
    } else {
        startHour = 9;
        endHour = 15;
    }
}
async function isDayOpen(date) {
    const dayOfWeek = new Date(date).getDay();
    try {
        const response = await fetch(`/api/opening-hour-day?day=${dayOfWeek}`);
        if (!response.ok) throw new Error("Erreur API");
        const data = await response.json();
        return data.open;
    } catch (error) {
        console.error("[isDayOpen] Error:", error);
        return false;
    }
}
async function findNextOpenDay(startDate, direction = 1) {
    let date = new Date(startDate);
    let dateStr = date.toISOString().split('T')[0];
    let maxAttempts = 7;
    while (maxAttempts-- > 0 && !(await isDayOpen(dateStr))) {
        date.setDate(date.getDate() + direction);
        dateStr = date.toISOString().split('T')[0];
    }
    if (await isDayOpen(dateStr)) {
        return dateStr;
    } else {
        return startDate;
    }
}
// ===== DROPDOWN MENU =====
function setupDropdownEvents() {
    const dotsElements = document.querySelectorAll('.dots, .more');
    dotsElements.forEach(dots => {
        const dropdown = dots.querySelector('.dropdown-menu');
        const menuItems = dropdown.querySelectorAll('.menu-item');
        dots.onclick = (e) => {
            e.stopPropagation();
            document.querySelectorAll('.dropdown-menu').forEach(menu => {
                if (menu !== dropdown) {
                    menu.style.display = 'none';
                }
            });
            const isClosed = dropdown.style.display === 'none' || dropdown.style.display === '';
            dropdown.style.display = isClosed ? 'flex' : 'none';
        };
        menuItems.forEach(item => {
            item.onclick = (e) => {
                e.stopPropagation();
                const action = item.getAttribute('data-action');
                const bookingElement = item.closest('.reservation-content, .booking');
                const bookingId = bookingElement ? bookingElement.getAttribute('data-booking-id') : null;
                const booking = reservationsData.find(b => b.id == bookingId);
                if (booking || bookingId) {
                    switch (action) {
                        case 'view-details':
                            if (typeof showReservationPopup === 'function') showReservationPopup(booking);
                            break;
                        case 'add-time':
                            if (typeof showAdjustTimePopup === 'function') showAdjustTimePopup(booking.user_id);
                            break;
                        case 'client-debt':
                            if (typeof showAddDebtPopup === 'function') showAddDebtPopup(booking.user_id, booking.total_price);
                            break;
                        case 'client-note':
                            if (typeof showAddNotePopup === 'function') showAddNotePopup(booking.user_id);
                            break;
                        case 'reschedule':
                            if (typeof showReschedulePopup === 'function') showReschedulePopup(booking);
                            break;
                        case 'delete':
                            if (typeof showDeleteConfirmation === 'function') showDeleteConfirmation(booking);
                            break;
                    }
                }
                dropdown.style.display = 'none';
            };
        });
    });
}
document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu').forEach(menu => {
        menu.style.display = 'none';
    });
});
// ===== INITIALISATION =====
initCalendar();
