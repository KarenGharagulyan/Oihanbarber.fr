document.addEventListener("DOMContentLoaded", function() {
    // --- Éléments du DOM ---
    const calendarAvailability = document.getElementById("calendar-availability");
    const dayDetailsList = document.getElementById("day-details-list");
    const blockDayBtn = document.getElementById("block-day");
    const blockTimeBtn = document.getElementById("block-time");
    const addExtraBtn = document.getElementById("add-extra");
    const deleteSelectionBtn = document.getElementById("delete-selection");
    const setOpeningHoursBtn = document.getElementById("set-opening-hours-btn");

    // --- Variables globales ---
    const months = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
    const days = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const limitDate = new Date(today.getFullYear(), today.getMonth() + 5, 1);
    let currentMonth = today.getMonth();
    let currentYear = today.getFullYear();
    let selectedRanges = [];
    let isMouseDown = false;
    let tempSelection = null;
    let initialClickDate = null;
    let lastDisplayedMonthDuringSelection = null;
    let mobileSelectionState = { initialDay: null, clickCount: 0, isSelectingRange: false };

    // --- Fonctions utilitaires ---
    function normalizeDate(date) {
        const newDate = new Date(date);
        newDate.setHours(0, 0, 0, 0);
        return newDate;
    }

    function formatDateForAPI(date) {
        const d = new Date(date);
        let month = '' + (d.getMonth() + 1);
        let day = '' + d.getDate();
        const year = d.getFullYear();
        if (month.length < 2) month = '0' + month;
        if (day.length < 2) day = '0' + day;
        return [year, month, day].join('-');
    }

    // --- Appels API ---
    async function fetchBlockedPeriods(start, end) {
        const startDate = formatDateForAPI(start);
        const endDate = formatDateForAPI(end);
        try {
            const response = await fetch(`/api/blocked-periods?start_date=${startDate}&end_date=${endDate}`);
            if (!response.ok) throw new Error("Erreur lors de la récupération des périodes bloquées.");
            return await response.json();
        } catch (error) {
            console.error("Erreur:", error);
            return [];
        }
    }

    async function fetchExtraCharges(start, end) {
        const startDate = formatDateForAPI(start);
        const endDate = formatDateForAPI(end);
        try {
            const response = await fetch(`/api/extra-charges?start_date=${startDate}&end_date=${endDate}`);
            if (!response.ok) throw new Error("Erreur lors de la récupération des suppléments.");
            return await response.json();
        } catch (error) {
            console.error("Erreur:", error);
            return [];
        }
    }

    async function fetchCustomOpeningHours(start, end) {
        const startDate = formatDateForAPI(start);
        const endDate = formatDateForAPI(end);
        try {
            const response = await fetch(`/api/custom-opening-hours?start_date=${startDate}&end_date=${endDate}`);
            if (!response.ok) throw new Error("Erreur lors de la récupération des horaires personnalisés.");
            return await response.json();
        } catch (error) {
            console.error("Erreur:", error);
            return [];
        }
    }

    // --- Chargement des données ---
    async function loadDataForMonth(month, year) {
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const [blockedPeriods, extraCharges, customOpeningHours] = await Promise.all([
            fetchBlockedPeriods(firstDay, lastDay),
            fetchExtraCharges(firstDay, lastDay),
            fetchCustomOpeningHours(firstDay, lastDay)
        ]);

        selectedRanges = [
            ...blockedPeriods.map(b => ({
                start: new Date(b.date).getDate(),
                end: new Date(b.date).getDate(),
                month: new Date(b.date).getMonth(),
                year: new Date(b.date).getFullYear(),
                action: b.is_full_day ? "block-day" : "block-time",
                timeRange: b.is_full_day ? null : `${b.start_time}-${b.end_time}`,
                reason: b.reason,
                id: b.id,
                type: "blocked_periods"
            })),
            ...extraCharges.map(e => ({
                start: new Date(e.date).getDate(),
                end: new Date(e.date).getDate(),
                month: new Date(e.date).getMonth(),
                year: new Date(e.date).getFullYear(),
                action: "add-extra",
                extraAmount: e.amount,
                description: e.description,
                startTime: e.start_time,
                endTime: e.end_time,
                id: e.id,
                type: "extra_charges"
            })),
            ...customOpeningHours.map(h => ({
                start: new Date(h.date).getDate(),
                end: new Date(h.date).getDate(),
                month: new Date(h.date).getMonth(),
                year: new Date(h.date).getFullYear(),
                action: "opening-hours",
                hours: `${h.opening_time}-${h.closing_time}`,
                description: h.description,
                id: h.id,
                type: "custom_opening_hours"
            }))
        ];
    }

    // --- Gestion du calendrier ---
    function generateCalendar(month, year) {
        calendarAvailability.innerHTML = "";
        const monthYearContainer = document.createElement("div");
        monthYearContainer.className = "month-year";
        const prevMonthBtn = document.createElement("button");
        prevMonthBtn.className = "month-nav";
        prevMonthBtn.innerHTML = "<";
        prevMonthBtn.addEventListener("click", () => changeMonth(-1));
        const nextMonthBtn = document.createElement("button");
        nextMonthBtn.className = "month-nav";
        nextMonthBtn.innerHTML = ">";
        nextMonthBtn.addEventListener("click", () => changeMonth(1));
        const monthYearText = document.createElement("div");
        monthYearText.className = "month-year-text";
        monthYearText.textContent = `${months[month]} ${year}`;
        monthYearContainer.appendChild(prevMonthBtn);
        monthYearContainer.appendChild(monthYearText);
        monthYearContainer.appendChild(nextMonthBtn);

        const weekDaysContainer = document.createElement("div");
        weekDaysContainer.className = "week-days";
        days.forEach(day => {
            const dayElement = document.createElement("div");
            dayElement.className = "week-day";
            dayElement.textContent = day;
            weekDaysContainer.appendChild(dayElement);
        });

        const daysGrid = document.createElement("div");
        daysGrid.className = "days-grid";
        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const daysInPrevMonth = new Date(year, month, 0).getDate();
        const prevMonth = month === 0 ? 11 : month - 1;
        const prevYear = month === 0 ? year - 1 : year;

        for (let i = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1; i > 0; i--) {
            const prevDay = daysInPrevMonth - i + 1;
            const dayElement = createDayElement(prevDay, prevMonth, prevYear, "other-month");
            daysGrid.appendChild(dayElement);
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const dayElement = createDayElement(day, month, year);
            daysGrid.appendChild(dayElement);
        }

        const nextMonth = month === 11 ? 0 : month + 1;
        const nextYear = month === 11 ? year + 1 : year;
        let nextDay = 1;
        let dayCounter = firstDayOfMonth + daysInMonth;
        while (dayCounter % 7 !== 0 || dayCounter < 42) {
            if (dayCounter >= 42) break;
            const dayElement = createDayElement(nextDay, nextMonth, nextYear, "next-month");
            daysGrid.appendChild(dayElement);
            nextDay++;
            dayCounter++;
        }

        calendarAvailability.appendChild(monthYearContainer);
        calendarAvailability.appendChild(weekDaysContainer);
        calendarAvailability.appendChild(daysGrid);
        updateVisualSelection();
        updateDayIndicators();
    }

    function createDayElement(day, month, year, extraClass = "") {
        const dayElement = document.createElement("span");
        dayElement.className = "day";
        const currentDate = new Date(year, month, day);
        currentDate.setHours(0, 0, 0, 0);
        const dayNumber = document.createElement("span");
        dayNumber.textContent = day;
        dayElement.appendChild(dayNumber);
        dayElement.dataset.day = day;
        dayElement.dataset.month = month;
        dayElement.dataset.year = year;

        if (extraClass === "other-month") {
            dayElement.classList.add("disabled", "other-month");
            dayElement.addEventListener("click", () => {
                goToMonth(month, year);
                tempSelection = null;
                updateMenuButtons(false);
                showSelectionDetails();
                resetMobileSelection();
            });
        } else if (extraClass === "next-month") {
            dayElement.classList.add("next-month");
            dayElement.addEventListener("mousedown", handleDayMouseDown);
            dayElement.addEventListener("mouseenter", handleDayMouseEnter);
            dayElement.addEventListener("mouseup", handleDayMouseUp);
            dayElement.addEventListener("click", handleDayClick);
        } else {
            if (currentDate < today) {
                dayElement.classList.add("disabled");
            } else {
                dayElement.addEventListener("mousedown", handleDayMouseDown);
                dayElement.addEventListener("mouseenter", handleDayMouseEnter);
                dayElement.addEventListener("mouseup", handleDayMouseUp);
                dayElement.addEventListener("click", handleDayClick);
            }
        }
        return dayElement;
    }

    // --- Gestion des événements ---
    function handleDayClick(e) {
        e.preventDefault();
        const dayElement = e.target.closest(".day");
        if (!dayElement) return;
        const day = parseInt(dayElement.dataset.day);
        const month = parseInt(dayElement.dataset.month);
        const year = parseInt(dayElement.dataset.year);
        const currentDate = new Date(year, month, day);
        if (currentDate < today) return;
        const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        if (isMobile) {
            handleMobileDayClick(day, month, year);
        }
    }

    function handleMobileDayClick(day, month, year) {
        const currentDate = new Date(year, month, day);
        const dateKey = `${year}-${month}-${day}`;
        clearVisualSelection();
        document.querySelectorAll(".day.pre-selected").forEach(el => {
            el.classList.remove("pre-selected");
        });

        if (mobileSelectionState.clickCount === 0) {
            mobileSelectionState = {
                initialDay: dateKey,
                clickCount: 1,
                lastClickTime: Date.now(),
                isSelectingRange: false
            };
            tempSelection = {
                startDate: normalizeDate(currentDate),
                endDate: normalizeDate(currentDate)
            };
        } else if (dateKey === mobileSelectionState.initialDay && mobileSelectionState.clickCount === 1) {
            const now = Date.now();
            const timeSinceLastClick = now - mobileSelectionState.lastClickTime;
            if (timeSinceLastClick < 300) {
                document.querySelectorAll(`.day[data-day="${day}"][data-month="${month}"][data-year="${year}"]`).forEach(el => {
                    el.classList.add("pre-selected");
                });
                mobileSelectionState.clickCount = 2;
                mobileSelectionState.isSelectingRange = true;
                updateMenuButtons(true);
                showSelectionDetails();
            } else {
                resetMobileSelection();
                handleMobileDayClick(day, month, year);
            }
        } else if (mobileSelectionState.clickCount === 2 && dateKey !== mobileSelectionState.initialDay) {
            const endDate = normalizeDate(currentDate);
            if (endDate < today || endDate >= limitDate) {
                resetMobileSelection();
                return;
            }
            const startDate = normalizeDate(new Date(...mobileSelectionState.initialDay.split('-').map(Number)));
            tempSelection = {
                startDate: startDate <= endDate ? startDate : endDate,
                endDate: startDate <= endDate ? endDate : startDate
            };
            document.querySelectorAll(".day.pre-selected").forEach(el => {
                el.classList.remove("pre-selected");
            });
            updateVisualSelection();
            updateMenuButtons(true);
            showSelectionDetails();
            resetMobileSelection();
        } else {
            resetMobileSelection();
        }
    }

    function resetMobileSelection() {
        document.querySelectorAll(".day.pre-selected").forEach(el => {
            el.classList.remove("pre-selected");
        });
        mobileSelectionState = {
            initialDay: null,
            clickCount: 0,
            isSelectingRange: false
        };
    }

    function handleDayMouseDown(e) {
        e.preventDefault();
        const dayElement = e.target.closest(".day");
        if (!dayElement) return;
        const day = parseInt(dayElement.dataset.day);
        const month = parseInt(dayElement.dataset.month);
        const year = parseInt(dayElement.dataset.year);
        const currentDate = new Date(year, month, day);
        if (currentDate < today) return;
        const isMobile = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
        if (!isMobile) {
            clearVisualSelection();
            isMouseDown = true;
            const start = new Date(year, month, day);
            tempSelection = { startDate: normalizeDate(start), endDate: normalizeDate(start) };
            initialClickDate = normalizeDate(start);
            updateVisualSelection();
            updateMenuButtons(true);
        }
    }

    function handleDayMouseEnter() {
        if (!isMouseDown || !tempSelection) return;
        const dayElement = this;
        const day = parseInt(dayElement.dataset.day);
        const month = parseInt(dayElement.dataset.month);
        const year = parseInt(dayElement.dataset.year);
        const newEndDate = normalizeDate(new Date(year, month, day));
        if (newEndDate < today) return;
        if (dayElement.classList.contains("next-month")) {
            if (lastDisplayedMonthDuringSelection === null) {
                if (month !== currentMonth) {
                    goToMonth(month, year);
                    lastDisplayedMonthDuringSelection = month;
                }
            }
        } else {
            lastDisplayedMonthDuringSelection = null;
        }
        const start = initialClickDate;
        const end = newEndDate;
        tempSelection.startDate = start <= end ? start : end;
        tempSelection.endDate = start <= end ? end : start;
        updateVisualSelection();
        updateMenuButtons(true);
    }

    function handleDayMouseUp() {
        if (!isMouseDown) return;
        isMouseDown = false;
        initialClickDate = null;
        lastDisplayedMonthDuringSelection = null;
        if (!tempSelection) return;
        if (tempSelection.endDate >= limitDate || tempSelection.endDate < today) {
            tempSelection = null;
            clearVisualSelection();
            updateMenuButtons(false);
            showSelectionDetails();
            return;
        }
        updateMenuButtons(true);
        showSelectionDetails();
    }

    // --- Navigation du calendrier ---
    function goToMonth(month, year) {
        if (new Date(year, month, 1) >= limitDate) return;
        currentMonth = month;
        currentYear = year;
        loadDataForMonth(currentMonth, currentYear).then(() => {
            generateCalendar(currentMonth, currentYear);
        });
    }

    function changeMonth(delta) {
        let newMonth = currentMonth + delta;
        let newYear = currentYear;
        if (newMonth < 0) { newMonth = 11; newYear--; }
        else if (newMonth > 11) { newMonth = 0; newYear++; }
        if (delta > 0 && new Date(newYear, newMonth, 1) >= limitDate) return;
        if (delta < 0 && new Date(newYear, newMonth, 1) < new Date(today.getFullYear(), today.getMonth(), 1)) return;
        goToMonth(newMonth, newYear);
    }

    // --- Mise à jour visuelle ---
    function updateVisualSelection() {
        clearVisualSelection();
        if (!tempSelection) return;
        const selStart = tempSelection.startDate;
        const selEnd = tempSelection.endDate;
        document.querySelectorAll(".day").forEach(dayElement => {
            if (dayElement.classList.contains("disabled") || dayElement.classList.contains("other-month")) {
                return;
            }
            const d = parseInt(dayElement.dataset.day);
            const m = parseInt(dayElement.dataset.month);
            const y = parseInt(dayElement.dataset.year);
            const dayDate = normalizeDate(new Date(y, m, d));
            if (dayDate >= selStart && dayDate <= selEnd) {
                dayElement.classList.add("selected");
            }
        });
    }

    function clearVisualSelection() {
        document.querySelectorAll(".day").forEach(d => d.classList.remove("selected"));
    }

    function updateDayIndicators() {
        document.querySelectorAll(".day").forEach(dayElement => {
            if (dayElement.classList.contains("disabled") || dayElement.classList.contains("other-month")) {
                return;
            }
            const d = parseInt(dayElement.dataset.day);
            const m = parseInt(dayElement.dataset.month);
            const y = parseInt(dayElement.dataset.year);
            const currentDate = normalizeDate(new Date(y, m, d));
            dayElement.querySelectorAll(".day-indicator").forEach(indicator => indicator.remove());
            const matchingEntries = selectedRanges.filter(range => {
                const rangeStart = normalizeDate(new Date(range.year, range.month, range.start));
                const rangeEnd = normalizeDate(new Date(range.year, range.month, range.end));
                return currentDate >= rangeStart && currentDate <= rangeEnd;
            });
            if (matchingEntries.length > 0) {
                dayElement.classList.add("has-indicator");
                const hasBlockTime = matchingEntries.some(entry => entry.action === "block-time");
                if (hasBlockTime) {
                    const indicator = document.createElement("div");
                    indicator.className = "day-indicator block-time-indicator";
                    dayElement.appendChild(indicator);
                }
                matchingEntries.forEach(entry => {
                    if (entry.action !== "block-time") {
                        const indicator = document.createElement("div");
                        indicator.className = "day-indicator";
                        if (entry.action === "block-day") {
                            indicator.classList.add("block-day-indicator");
                        } else if (entry.action === "add-extra") {
                            if (entry.startTime) {
                                indicator.classList.add("extra-time-indicator");
                            } else {
                                indicator.classList.add("extra-indicator");
                            }
                        } else if (entry.action === "opening-hours") {
                            indicator.classList.add("opening-hours-indicator");
                        }
                        dayElement.appendChild(indicator);
                    }
                });
            }
        });
    }

    // --- Affichage des détails de la sélection ---
    function showSelectionDetails() {
        dayDetailsList.innerHTML = "";
        if (!tempSelection) {
            dayDetailsList.innerHTML = "<li>Aucune plage sélectionnée.</li>";
            return;
        }
        const start = normalizeDate(tempSelection.startDate);
        const end = normalizeDate(tempSelection.endDate);
        const loopDate = new Date(start);
        const groupedEntries = {};
        while (loopDate <= end) {
            const day = loopDate.getDate();
            const month = loopDate.getMonth();
            const year = loopDate.getFullYear();
            const entries = selectedRanges.filter(range => {
                const rangeStart = normalizeDate(new Date(range.year, range.month, range.start));
                const rangeEnd = normalizeDate(new Date(range.year, range.month, range.end));
                const current = normalizeDate(new Date(year, month, day));
                return current >= rangeStart && current <= rangeEnd;
            });
            if (entries.length > 0) {
                entries.forEach(entry => {
                    const entryKey = `${entry.action}_${entry.timeRange || ""}_${entry.extraAmount || ""}_${entry.hours || ""}_${entry.id}`;
                    if (!groupedEntries[entryKey]) {
                        groupedEntries[entryKey] = {
                            action: entry.action,
                            timeRange: entry.timeRange,
                            extraAmount: entry.extraAmount,
                            hours: entry.hours,
                            reason: entry.reason,
                            description: entry.description,
                            startDate: new Date(loopDate),
                            endDate: new Date(loopDate),
                            id: entry.id,
                            type: entry.type,
                            startTime: entry.startTime,
                            endTime: entry.endTime
                        };
                    } else {
                        const lastEndDate = groupedEntries[entryKey].endDate;
                        if (normalizeDate(new Date(lastEndDate.setDate(lastEndDate.getDate() + 1))) === normalizeDate(loopDate)) {
                            groupedEntries[entryKey].endDate = new Date(loopDate);
                        }
                    }
                });
            }
            loopDate.setDate(loopDate.getDate() + 1);
        }

        const formatRange = (str) => {
            if (!str) return "";
            const [start, end] = str.split('-');
            return `${start.slice(0,5)} à ${end.slice(0,5)}`;
        };

        for (const key in groupedEntries) {
            const entry = groupedEntries[key];
            const li = document.createElement("li");
            li.className = `entry-item entry-${entry.action}`;
            const startDisplay = `${entry.startDate.getDate()} ${months[entry.startDate.getMonth()]} ${entry.startDate.getFullYear()}`;
            const endDisplay = `${entry.endDate.getDate()} ${months[entry.endDate.getMonth()]} ${entry.endDate.getFullYear()}`;
            let entryTitle = "";
            let entryMeta = "";
            switch (entry.action) {
                case "block-day":
                    entryTitle = `Jour bloqué`;
                    entryMeta = startDisplay === endDisplay ? startDisplay : `Du ${startDisplay} au ${endDisplay}`;
                    break;
                case "block-time":
                    entryTitle = `Horaire bloqué de ${formatRange(entry.timeRange)}`;
                    entryMeta = startDisplay === endDisplay ? startDisplay : `Du ${startDisplay} au ${endDisplay}`;
                    break;
                case "add-extra":
                    if (entry.startTime) {
                        entryTitle = `Supplément (${entry.extraAmount} €) de ${entry.startTime} à ${entry.endTime}`;
                    } else {
                        entryTitle = `Supplément (${entry.extraAmount} €)`;
                    }
                    entryMeta = startDisplay === endDisplay ? startDisplay : `Du ${startDisplay} au ${endDisplay}`;
                    break;
                case "opening-hours":
                    entryTitle = `Heures de ${formatRange(entry.hours)}`;
                    entryMeta = startDisplay === endDisplay ? startDisplay : `Du ${startDisplay} au ${endDisplay}`;
                    break;
            }
            li.innerHTML = `
                <div class="entry-content">
                    <div class="entry-icon">
                        <span class="icon ${entry.action}"></span>
                    </div>
                    <div class="entry-text">
                        <div class="entry-title">${entryTitle}</div>
                        ${entry.description || entry.reason ?
                            `<div class="entry-description">${entry.description || entry.reason}</div>` : ''}
                        <div class="entry-meta">${entryMeta}</div>
                    </div>
                </div>
                <button class="delete-entry-btn" data-key="${key}" data-id="${entry.id}" data-type="${entry.type}" aria-label="Supprimer cette entrée">
                    <span class="delete-icon">✕</span>
                </button>
            `;
            dayDetailsList.appendChild(li);
        }

        document.querySelectorAll(".delete-entry-btn").forEach(deleteBtn => {
            deleteBtn.addEventListener("click", (e) => {
                e.stopPropagation();
                const id = e.currentTarget.getAttribute("data-id");
                const type = e.currentTarget.getAttribute("data-type");
                showDeleteConfirmationPopup(id, type, deleteSpecificEntry, () => {});
            });
        });

        if (Object.keys(groupedEntries).length === 0) {
            dayDetailsList.innerHTML = '<li class="empty-message">Aucune entrée pour cette plage.</li>';
        }
    }

    async function deleteSpecificEntry(id, type) {
        try {
            let endpoint = "";
            if (type === "blocked_periods") {
                endpoint = `/api/blocked-periods/${id}`;
            } else if (type === "extra_charges") {
                endpoint = `/api/extra-charges/${id}`;
            } else if (type === "custom_opening_hours") {
                endpoint = `/api/custom-opening-hours/${id}`;
            }
            const response = await fetch(endpoint, { method: "DELETE" });
            if (!response.ok) {
                throw new Error("Erreur lors de la suppression de l'entrée.");
            }
            await loadDataForMonth(currentMonth, currentYear);
            generateCalendar(currentMonth, currentYear);
            showSelectionDetails();
        } catch (error) {
            console.error("Erreur:", error);
            alert("Une erreur est survenue lors de la suppression de l'entrée.");
        }
    }

    function showDeleteConfirmationPopup(id, type, onConfirm, onCancel) {
        const oldPopup = document.getElementById("delete-confirmation-popup");
        if (oldPopup) oldPopup.remove();
        const popup = document.createElement("div");
        popup.id = "delete-confirmation-popup";
        popup.className = "popup-overlay";
        const popupContent = document.createElement("div");
        popupContent.className = "popup-content";
        const closeButton = document.createElement("button");
        closeButton.className = "close-popup";
        closeButton.innerHTML = "✕";
        closeButton.onclick = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        const popupHeader = document.createElement("div");
        popupHeader.className = "popup-header";
        popupHeader.innerHTML = `
            <div class="client-avatar">⚠️</div>
            <h3 class="popup-title">Supprimer l'entrée</h3>
        `;
        const popupBody = document.createElement("div");
        popupBody.className = "popup-body";
        const confirmationMessage = document.createElement("p");
        confirmationMessage.textContent = "Voulez-vous vraiment supprimer cette entrée ?";
        confirmationMessage.style.textAlign = "center";
        confirmationMessage.style.marginBottom = "20px";
        const buttonContainer = document.createElement("div");
        buttonContainer.style.display = "flex";
        buttonContainer.style.gap = "10px";
        buttonContainer.style.justifyContent = "center";
        const cancelButton = document.createElement("button");
        cancelButton.className = "cancel-button";
        cancelButton.textContent = "Annuler";
        cancelButton.onclick = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        const confirmButton = document.createElement("button");
        confirmButton.className = "confirm-button";
        confirmButton.textContent = "Supprimer";
        confirmButton.onclick = async () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onConfirm) await onConfirm(id, type);
        };
        buttonContainer.appendChild(cancelButton);
        buttonContainer.appendChild(confirmButton);
        popupBody.appendChild(confirmationMessage);
        popupBody.appendChild(buttonContainer);
        popupContent.appendChild(closeButton);
        popupContent.appendChild(popupHeader);
        popupContent.appendChild(popupBody);
        popup.appendChild(popupContent);
        document.body.appendChild(popup);
        const closePopup = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        popup.addEventListener("click", (e) => {
            if (e.target === popup) {
                closePopup();
            }
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                closePopup();
            }
        });
        popup.style.display = "flex";
    }

    // --- Gestion des boutons ---
    function updateMenuButtons(hasSelection) {
        let hasPassedDayInSelection = false;
        if (hasSelection && tempSelection) {
            const start = normalizeDate(tempSelection.startDate);
            const end = normalizeDate(tempSelection.endDate);
            if (end < today) hasPassedDayInSelection = true;
            let loopStart = new Date(start);
            while (loopStart <= end) {
                if (normalizeDate(loopStart) < today) {
                    hasPassedDayInSelection = true;
                    break;
                }
                loopStart.setDate(loopStart.getDate() + 1);
            }
        }
        deleteSelectionBtn.disabled = !hasSelection;
        blockDayBtn.disabled = !hasSelection || hasPassedDayInSelection;
        blockTimeBtn.disabled = !hasSelection || hasPassedDayInSelection;
        addExtraBtn.disabled = !hasSelection || hasPassedDayInSelection;
        setOpeningHoursBtn.disabled = !hasSelection || hasPassedDayInSelection;
    }

    // --- Ajout d'une action sur une plage ---
    async function addRangeAction(action, data = {}) {
        if (!tempSelection) return;
        const start = tempSelection.startDate;
        const end = tempSelection.endDate;
        const loopDate = new Date(start);
        while (loopDate <= end) {
            const date = formatDateForAPI(loopDate);
            try {
                let endpoint = "";
                let body = {};
                if (action === "block-day") {
                    endpoint = "/api/blocked-periods";
                    body = {
                        date: date,
                        is_full_day: true,
                        reason: data.reason || ""
                    };
                } else if (action === "block-time") {
                    const [startTime, endTime] = data.timeRange.split("-");
                    endpoint = "/api/blocked-periods";
                    body = {
                        date: date,
                        start_time: startTime,
                        end_time: endTime,
                        is_full_day: false,
                        reason: data.reason || ""
                    };
                } else if (action === "add-extra") {
                    endpoint = "/api/extra-charges";
                    body = {
                        date: date,
                        amount: data.extraAmount,
                        description: data.description || "",
                        start_time: data.startTime || null,
                        end_time: data.endTime || null
                    };
                } else if (action === "opening-hours") {
                    const [openingTime, closingTime] = data.hours.split("-");
                    endpoint = "/api/custom-opening-hours";
                    body = {
                        date: date,
                        opening_time: openingTime,
                        closing_time: closingTime,
                        description: data.description || ""
                    };
                }
                await fetch(endpoint, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body)
                });
                loopDate.setDate(loopDate.getDate() + 1);
            } catch (error) {
                console.error("Erreur:", error);
                alert(error.message || "Une erreur est survenue lors de l'ajout.");
                return;
            }
        }
        await loadDataForMonth(currentMonth, currentYear);
        tempSelection = null;
        generateCalendar(currentMonth, currentYear);
        updateMenuButtons(false);
        clearVisualSelection();
        showSelectionDetails();
    }

    async function deleteSelectedRange() {
        if (!tempSelection) return;
        const start = tempSelection.startDate;
        const end = tempSelection.endDate;
        try {
            const [blockedPeriods, extraCharges, customOpeningHours] = await Promise.all([
                fetchBlockedPeriods(start, end),
                fetchExtraCharges(start, end),
                fetchCustomOpeningHours(start, end)
            ]);

            for (const entry of blockedPeriods) {
                await fetch(`/api/blocked-periods/${entry.id}`, { method: "DELETE" });
            }

            for (const entry of extraCharges) {
                await fetch(`/api/extra-charges/${entry.id}`, { method: "DELETE" });
            }

            for (const entry of customOpeningHours) {
                await fetch(`/api/custom-opening-hours/${entry.id}`, { method: "DELETE" });
            }

            await loadDataForMonth(currentMonth, currentYear);
            tempSelection = null;
            generateCalendar(currentMonth, currentYear);
            updateMenuButtons(false);
            clearVisualSelection();
            dayDetailsList.innerHTML = `<li>Sélection supprimée.</li>`;
            resetMobileSelection();
        } catch (error) {
            console.error("Erreur:", error);
            alert("Une erreur est survenue lors de la suppression.");
        }
    }

    function showExtraChargePopup() {
        const oldPopup = document.getElementById("extra-charge-popup");
        if (oldPopup) oldPopup.remove();
        const popup = document.createElement("div");
        popup.id = "extra-charge-popup";
        popup.className = "popup-overlay";
        const popupContent = document.createElement("div");
        popupContent.className = "popup-content";
        const closeButton = document.createElement("button");
        closeButton.className = "close-popup";
        closeButton.innerHTML = "✕";
        closeButton.onclick = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
        };
        const popupHeader = document.createElement("div");
        popupHeader.className = "popup-header";
        popupHeader.innerHTML = `
            <div class="client-avatar">€</div>
            <h3 class="popup-title">Ajouter un supplément</h3>
        `;
        const popupBody = document.createElement("div");
        popupBody.className = "popup-body";
        const form = document.createElement("form");
        form.id = "extra-charge-form";
        const amountGroup = document.createElement("div");
        amountGroup.className = "form-group";
        amountGroup.innerHTML = `
            <label for="extra-amount">Montant (€)</label>
            <input type="number" id="extra-amount" placeholder="Ex: 50" required>
        `;
        const descriptionGroup = document.createElement("div");
        descriptionGroup.className = "form-group";
        descriptionGroup.innerHTML = `
            <label for="extra-description">Description</label>
            <input type="text" id="extra-description" placeholder="Ex: Supplément week-end">
        `;
        const timeGroup = document.createElement("div");
        timeGroup.className = "form-group";
        timeGroup.innerHTML = `
            <label for="extra-time-range">
                <input type="checkbox" id="use-time-range">
                Appliquer à une plage horaire spécifique
            </label>
            <div id="time-range-container" style="display: none; margin-top: 10px;">
                <div style="display: flex; gap: 10px;">
                    <div style="flex: 1;">
                        <label for="extra-start-time">Heure de début</label>
                        <input type="time" id="extra-start-time">
                    </div>
                    <div style="flex: 1;">
                        <label for="extra-end-time">Heure de fin</label>
                        <input type="time" id="extra-end-time">
                    </div>
                </div>
            </div>
        `;
        const submitButton = document.createElement("button");
        submitButton.type = "submit";
        submitButton.textContent = "Confirmer";
        form.appendChild(amountGroup);
        form.appendChild(descriptionGroup);
        form.appendChild(timeGroup);
        form.appendChild(submitButton);
        const useTimeRangeCheckbox = timeGroup.querySelector("#use-time-range");
        const timeRangeContainer = timeGroup.querySelector("#time-range-container");
        useTimeRangeCheckbox.addEventListener("change", () => {
            timeRangeContainer.style.display = useTimeRangeCheckbox.checked ? "block" : "none";
        });
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const amount = document.getElementById("extra-amount").value;
            const description = document.getElementById("extra-description").value;
            let startTime = null;
            let endTime = null;
            if (useTimeRangeCheckbox.checked) {
                startTime = document.getElementById("extra-start-time").value;
                endTime = document.getElementById("extra-end-time").value;
                if (!startTime || !endTime) {
                    alert("Veuillez sélectionner une heure de début et une heure de fin.");
                    return;
                }
            }
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            addRangeAction("add-extra", {
                extraAmount: amount,
                description: description,
                startTime: startTime,
                endTime: endTime
            });
        });
        popupBody.appendChild(form);
        popupContent.appendChild(closeButton);
        popupContent.appendChild(popupHeader);
        popupContent.appendChild(popupBody);
        popup.appendChild(popupContent);
        document.body.appendChild(popup);
        const closePopup = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
        };
        popup.addEventListener("click", (e) => {
            if (e.target === popup) {
                closePopup();
            }
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape") {
                closePopup();
            }
        });
        popup.style.display = "flex";
    }

    function showTimeInputPopup(title, onSubmit, onCancel) {
        const oldPopup = document.getElementById("time-input-popup");
        if (oldPopup) oldPopup.remove();
        const popup = document.createElement("div");
        popup.id = "time-input-popup";
        popup.className = "popup-overlay";
        const popupContent = document.createElement("div");
        popupContent.className = "popup-content";
        const closeButton = document.createElement("button");
        closeButton.className = "close-popup";
        closeButton.innerHTML = "✕";
        closeButton.onclick = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        const popupHeader = document.createElement("div");
        popupHeader.className = "popup-header";
        popupHeader.innerHTML = `
            <div class="client-avatar">⏰</div>
            <h3 class="popup-title">${title}</h3>
        `;
        const popupBody = document.createElement("div");
        popupBody.className = "popup-body";
        const form = document.createElement("form");
        form.id = "time-input-form";
        const startTimeGroup = document.createElement("div");
        startTimeGroup.className = "form-group";
        startTimeGroup.innerHTML = `
            <label for="start-time">Heure de début</label>
            <input type="time" id="start-time" required>
        `;
        const endTimeGroup = document.createElement("div");
        endTimeGroup.className = "form-group";
        endTimeGroup.innerHTML = `
            <label for="end-time">Heure de fin</label>
            <input type="time" id="end-time" required>
        `;
        const descriptionGroup = document.createElement("div");
        descriptionGroup.className = "form-group";
        descriptionGroup.innerHTML = `
            <label for="description-input">Description</label>
            <input type="text" id="description-input" placeholder="Ex: Horaires de fête">
        `;
        const submitButton = document.createElement("button");
        submitButton.type = "submit";
        submitButton.textContent = "Confirmer";
        form.appendChild(startTimeGroup);
        form.appendChild(endTimeGroup);
        form.appendChild(descriptionGroup);
        form.appendChild(submitButton);
        popupBody.appendChild(form);
        popupContent.appendChild(closeButton);
        popupContent.appendChild(popupHeader);
        popupContent.appendChild(popupBody);
        popup.appendChild(popupContent);
        document.body.appendChild(popup);
        const closePopup = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        setupPopupCloseHandlers(popup, closePopup);
        popup.style.display = "flex";
        form.addEventListener("submit", (e) => {
            e.preventDefault();
            const startTime = document.getElementById("start-time").value;
            const endTime = document.getElementById("end-time").value;
            const description = document.getElementById("description-input").value;
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onSubmit) onSubmit(`${startTime}-${endTime}`, description);
        });
    }

    function showConfirmationPopup(title, message, onConfirm, onCancel, actionType = null) {
        const oldPopup = document.getElementById("confirmation-popup");
        if (oldPopup) oldPopup.remove();
        const popup = document.createElement("div");
        popup.id = "confirmation-popup";
        popup.className = "popup-overlay";
        const popupContent = document.createElement("div");
        popupContent.className = "popup-content";
        const closeButton = document.createElement("button");
        closeButton.className = "close-popup";
        closeButton.innerHTML = "✕";
        closeButton.onclick = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        const popupHeader = document.createElement("div");
        popupHeader.className = "popup-header";
        popupHeader.innerHTML = `
            <div class="client-avatar">⚠️</div>
            <h3 class="popup-title">${title}</h3>
        `;
        const popupBody = document.createElement("div");
        popupBody.className = "popup-body";
        const confirmationMessage = document.createElement("p");
        confirmationMessage.textContent = message;
        confirmationMessage.style.textAlign = "center";
        confirmationMessage.style.marginBottom = "20px";
        const form = document.createElement("form");
        form.id = "confirmation-form";
        if (actionType === "block-day" || actionType === "block-time") {
            const reasonGroup = document.createElement("div");
            reasonGroup.className = "form-group";
            reasonGroup.innerHTML = `
                <label for="reason-input">Raison</label>
                <input type="text" id="reason-input" placeholder="Ex: Fermeture exceptionnelle">
            `;
            form.appendChild(reasonGroup);
        }
        const buttonContainer = document.createElement("div");
        buttonContainer.style.display = "flex";
        buttonContainer.style.gap = "10px";
        buttonContainer.style.justifyContent = "center";
        const cancelButton = document.createElement("button");
        cancelButton.className = "cancel-button";
        cancelButton.textContent = "Annuler";
        cancelButton.onclick = (e) => {
            e.preventDefault();
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        const confirmButton = document.createElement("button");
        confirmButton.className = "confirm-button";
        confirmButton.textContent = "Confirmer";
        confirmButton.onclick = (e) => {
            e.preventDefault();
            if (actionType === "block-day" || actionType === "block-time") {
                const reason = document.getElementById("reason-input").value;
                if (onConfirm) onConfirm(reason);
            } else {
                if (onConfirm) onConfirm();
            }
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
        };
        buttonContainer.appendChild(cancelButton);
        buttonContainer.appendChild(confirmButton);
        form.appendChild(buttonContainer);
        popupBody.appendChild(confirmationMessage);
        popupBody.appendChild(form);
        popupContent.appendChild(closeButton);
        popupContent.appendChild(popupHeader);
        popupContent.appendChild(popupBody);
        popup.appendChild(popupContent);
        document.body.appendChild(popup);
        const closePopup = () => {
            popup.style.animation = "fadeOut 0.3s ease-out forwards";
            setTimeout(() => popup.remove(), 300);
            if (onCancel) onCancel();
        };
        setupPopupCloseHandlers(popup, closePopup);
        popup.style.display = "flex";
    }

    // --- Écouteurs d'événements ---
    blockDayBtn.addEventListener("click", () => {
        if (!tempSelection) return;
        showConfirmationPopup(
            "Bloquer un jour",
            "Voulez-vous vraiment bloquer cette plage de jours ?",
            (reason) => addRangeAction("block-day", { reason }),
            () => {},
            "block-day"
        );
    });

    blockTimeBtn.addEventListener("click", () => {
        if (!tempSelection) return;
        showTimeInputPopup(
            "Bloquer une plage horaire",
            (timeRange, reason) => addRangeAction("block-time", { timeRange, reason }),
            () => {}
        );
    });

    addExtraBtn.addEventListener("click", () => {
        if (!tempSelection) return;
        showExtraChargePopup();
    });

    setOpeningHoursBtn.addEventListener("click", () => {
        if (!tempSelection) return;
        showTimeInputPopup(
            "Définir les heures d'ouverture",
            (hours, description) => addRangeAction("opening-hours", { hours, description }),
            () => {}
        );
    });

    deleteSelectionBtn.addEventListener("click", () => {
        if (!tempSelection) return;
        showConfirmationPopup(
            "Supprimer la sélection",
            "Voulez-vous vraiment supprimer cette sélection ?",
            deleteSelectedRange,
            () => {}
        );
    });

    // --- Initialisation ---
    loadDataForMonth(currentMonth, currentYear).then(() => {
        generateCalendar(currentMonth, currentYear);
        showSelectionDetails();
    });
});
