function showReservationPopup(booking) {
    if (booking.is_canceled) {
        alert("Cette réservation a été annulée.");
        return;
    }

    let popup = document.getElementById("reservation-popup");
    if (!popup) {
        popup = document.createElement("div");
        popup.id = "reservation-popup";
        popup.className = "popup-overlay";
        document.body.appendChild(popup);
    }

    const popupContent = document.createElement("div");
    popupContent.className = "popup-content";

    const closeButton = document.createElement("button");
    closeButton.className = "close-popup";
    closeButton.innerHTML = "✕";
    closeButton.addEventListener("click", () => {
        popup.style.display = "none";
    });

    const popupHeader = document.createElement("div");
    popupHeader.className = "popup-header";
    popupHeader.innerHTML = `
        <div class="client-avatar">${booking.first_name[0]}${booking.last_name[0]}</div>
        <h3 class="popup-title">Réservation</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    const clientSection = document.createElement("div");
    clientSection.className = "info-section";
    const daysUntilBirthday = getDaysUntilBirthday(booking.birthday);
    clientSection.innerHTML = `
        <div class="info-section-title">👤 Client</div>
        <div class="info-row">
            <span class="info-label">Nom</span>
            <span class="info-value">${booking.first_name} ${booking.last_name}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Téléphone</span>
            <span class="info-value">${formatFrenchPhoneNumber(booking.phone)}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Inscrit le</span>
            <span class="info-value">${formatDateTime(booking.user_created_at)}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Anniversaire</span>
            <span class="info-value">${booking.birthday ? formatDateBirthday(booking.birthday) : "Non renseigné"} (${daysUntilBirthday !== null ? daysUntilBirthday : ""} jours)</span>
        </div>
        <div class="info-row">
            <span class="info-label">Nombre de réservations</span>
            <span class="info-value">${booking.total_reservations}</span>
        </div>
    `;
    popupBody.appendChild(clientSection);


    const reservationSection = document.createElement("div");
    reservationSection.className = "info-section";
    let reservationHTML = `
        <div class="info-section-title">📅 Réservation</div>
        <div class="info-row">
            <span class="info-label">Date</span>
            <span class="info-value">${formatDate(booking.meet_date)}</span>
        </div>
        <div class="info-row">
            <span class="info-label">Heure</span>
            <span class="info-value">${booking.meet_hour} - ${booking.end}</span>
        </div>
    `;

    if (booking.coupe_service) {
        reservationHTML += `
            <div class="info-row">
                <span class="info-label">Coupe</span>
                <span class="info-value">${booking.coupe_service}</span>
            </div>
        `;
    }
    if (booking.barbe_service) {
        reservationHTML += `
            <div class="info-row">
                <span class="info-label">Barbe</span>
                <span class="info-value">${booking.barbe_service}</span>
            </div>
        `;
    }
    if (booking.design_service) {
        reservationHTML += `
            <div class="info-row">
                <span class="info-label">Design</span>
                <span class="info-value">${booking.design_service}</span>
            </div>
        `;
    }

    reservationHTML += `
        <div class="info-row">
            <span class="info-label">Réservé le</span>
            <span class="info-value">${formatDateTime(booking.reservation_created_at )}</span>
        </div>
    `;

    reservationSection.innerHTML = reservationHTML;
    popupBody.appendChild(reservationSection);

    const details = [];
    if (booking.details_coupe_degrade_level) details.push(booking.details_coupe_degrade_level);
    if (booking.details_coupe_hair_color) details.push(booking.details_coupe_hair_color);
    if (booking.details_coupe_épaisseur) details.push(booking.details_coupe_épaisseur);

    if (details.length > 0) {
        const detailsSection = document.createElement("div");
        detailsSection.className = "info-section";
        detailsSection.innerHTML = `
            <div class="info-section-title">🔍 Détails</div>
            ${details.map(detail => `
                <div class="list-item">${detail}</div>
            `).join("")}
        `;
        popupBody.appendChild(detailsSection);
    }

    const supplements = [];
    if (booking.supplement_service) supplements.push(booking.supplement_service);
    if (booking.suplement_lastmeet) supplements.push("+2 mois");
    if (booking.supplement_1) supplements.push(booking.supplement_1);
    if (booking.supplement_2) supplements.push(booking.supplement_2);
    if (booking.supplement_3) supplements.push(booking.supplement_3);

    if (supplements.length > 0) {
        const supplementsSection = document.createElement("div");
        supplementsSection.className = "info-section";
        supplementsSection.innerHTML = `
            <div class="info-section-title">➕ Suppléments</div>
            ${supplements.map(sup => `
                <div class="list-item">${sup}</div>
            `).join("")}
        `;
        popupBody.appendChild(supplementsSection);
    }

    const footerSection = document.createElement("div");
    footerSection.className = "info-section";
    footerSection.innerHTML = `
        <div class="info-row">
            <span class="info-label">⏱️ Durée</span>
            <span class="info-value">${booking.total_minutes} min</span>
        </div>
        <div class="info-row">
            <span class="info-label">💰 Prix</span>
            <span class="info-value">${booking.total_price} €</span>
        </div>
    `;
    popupBody.appendChild(footerSection); // AJOUTÉ : Durée & Prix

    // Assemblage final
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    // Toutes les sections sont déjà dans popupBody, nous l'ajoutons
    popupContent.appendChild(popupBody);
    
    popup.innerHTML = "";
    popup.appendChild(popupContent);

    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => {
            popup.remove();
        }, 300);
    };

    setupPopupCloseHandlers(popup, closePopup);

    // Affiche la popup
    popup.style.display = "flex";
}

async function showAdjustTimePopup(userId) {
    const existingAdjustments = await fetchExistingAdjustments(userId);

    // Supprimer toute popup existante avant d'en créer une nouvelle
    const oldPopup = document.getElementById("adjust-time-popup");
    if (oldPopup) {
        oldPopup.remove();
    }

    const popup = document.createElement("div");
    popup.id = "adjust-time-popup";
    popup.className = "popup-overlay";
    document.body.appendChild(popup);

    const popupContent = document.createElement("div");
    popupContent.className = "popup-content";

    const closeButton = document.createElement("button");
    closeButton.className = "close-popup";
    closeButton.innerHTML = "✕";
    closeButton.onclick = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => { 
            popup.remove(); 
        }, 300);
    };

    const popupHeader = document.createElement("div");
    popupHeader.className = "popup-header";
    popupHeader.innerHTML = `
        <div class="client-avatar">⏱</div>
        <h3 class="popup-title">Ajuster le temps</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    const form = document.createElement("form");
    form.id = "adjust-time-form";
    form.dataset.userId = userId;

    const minutesGroup = document.createElement("div");
    minutesGroup.className = "form-group";
    minutesGroup.innerHTML = `
        <label for="adjust-minutes">Minutes à ajuster</label>
        <input type="number" id="adjust-minutes" placeholder="Ex: +15 ou -10" required>
    `;

    const reasonGroup = document.createElement("div");
    reasonGroup.className = "form-group";
    reasonGroup.innerHTML = `
        <label for="adjust-reason">Raison (optionnelle)</label>
        <textarea id="adjust-reason" placeholder="Ex: travail supplémentaire..."></textarea>
    `;

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Enregistrer l'ajustement";

    form.appendChild(minutesGroup);
    form.appendChild(reasonGroup);
    form.appendChild(submitButton);

    if (existingAdjustments && existingAdjustments.length > 0) {
        const existingAdjustmentsDiv = document.createElement("div");
        existingAdjustmentsDiv.className = "existing-adjustments"; // Changement ici
        existingAdjustments.forEach(adjustment => {
            const adjustmentItem = document.createElement("div");
            adjustmentItem.className = "adjustment-item";
            const date = new Date(adjustment.created_at);
            const formattedDate = date.toLocaleString('fr-FR', {
                day: '2-digit',
                month: '2-digit',
                year: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
            adjustmentItem.innerHTML = `
                <div class="adjustment-info">
                    <p><strong>${adjustment.adjustment_minutes} min</strong> – ${adjustment.reason || 'Aucune raison'}</p>
                    <small>${formattedDate}</small>
                </div>
                <button type="button" class="delete-adjustment" data-adjustment-id="${adjustment.id}">×</button>
            `;
            existingAdjustmentsDiv.appendChild(adjustmentItem);
        });
        popupBody.appendChild(existingAdjustmentsDiv);
        existingAdjustmentsDiv.querySelectorAll('.delete-adjustment').forEach(button => {
            button.addEventListener('click', async (e) => {
                const adjustmentId = e.target.getAttribute('data-adjustment-id');
                try {
                    const response = await fetch('/api/delete-adjustment', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ adjustment_id: adjustmentId })
                    });
                    if (response.ok) {
                        const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                        if (booking) {
                            const remainingAdjustments = await fetch(`/api/get-adjustments?user_id=${userId}`);
                            const adjustments = await remainingAdjustments.json();
                            booking.indicators.hasAdjustment = adjustments.length > 0;
                            updateBookingIndicators(booking.id);
                            refreshDropdownMenu(booking.id);
                        }
                        popup.style.animation = "fadeOut 0.3s ease-out forwards";
                        setTimeout(() => {
                            popup.remove();
                            showAdjustTimePopup(userId);
                        }, 300);
                    } else {
                        alert("Erreur lors de la suppression de l'ajustement.");
                    }
                } catch (error) {
                    console.error("Erreur :", error);
                    alert("Erreur réseau. Veuillez réessayer.");
                }
            });

        });
    }

    popupBody.appendChild(form);

    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);

    popup.appendChild(popupContent);
    popup.style.display = "flex";

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const adjustmentMinutes = parseInt(form.querySelector('#adjust-minutes').value);
        const reason = form.querySelector('#adjust-reason').value.trim();
        try {
            const response = await fetch('/api/adjust-time', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    user_id: userId,
                    adjustment_minutes: adjustmentMinutes,
                    reason: reason
                })
            });
            if (response.ok) {
                const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                if (booking) {
                    booking.indicators.hasAdjustment = true;
                    updateBookingIndicators(booking.id);
                    refreshDropdownMenu(booking.id);
                }
                popup.style.animation = "fadeOut 0.3s ease-out forwards";
                setTimeout(() => {
                    popup.remove();
                    showAdjustTimePopup(userId);
                }, 300);
            } else {
                alert("Erreur lors de l'ajustement du temps.");
            }
        } catch (error) {
            console.error("Erreur :", error);
            alert("Erreur réseau. Veuillez réessayer.");
        }
    });

    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => {
            popup.remove();
        }, 300);
    };

    setupPopupCloseHandlers(popup, closePopup);

    popup.style.display = "flex";
}

async function fetchExistingAdjustments(userId) {
    try {
        const response = await fetch(`/api/get-adjustments?user_id=${userId}`);
        if (response.ok) {
            return await response.json();
        }
    } catch (error) {
        console.error("Erreur lors de la récupération des ajustements :", error);
    }
    return null;
}

async function showAddDebtPopup(userId, prestationPrice) {
    // 1. Supprimer toute popup existante
    const oldPopup = document.getElementById("add-debt-popup");
    if (oldPopup) {
        oldPopup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => oldPopup.remove(), 300);
    }

    // 2. Récupérer les dettes existantes
    let existingDebts = [];
    try {
        const response = await fetch(`/api/get-debts?user_id=${userId}`);
        if (response.ok) existingDebts = await response.json();
    } catch (error) {
        console.error("Erreur lors de la récupération des dettes :", error);
    }

    // 3. Créer la popup
    const popup = document.createElement("div");
    popup.id = "add-debt-popup";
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
        <h3 class="popup-title">Gérer les dettes</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    // 4. Bouton "Client non venu"
    if (prestationPrice) {
        const noShowButton = document.createElement("button");
        noShowButton.type = "button";
        noShowButton.className = "no-show-button";
        noShowButton.textContent = `Client non venu : Appliquer 50% (${(prestationPrice / 2).toFixed(2)} €)`;
        noShowButton.onclick = async () => {
            try {
                const response = await fetch('/api/add-debt', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        user_id: userId,
                        amount: prestationPrice / 2,
                        reason: "Client non venu"
                    })
                });
                if (response.ok) {
                    const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                    if (booking) {
                        booking.indicators.hasDebt = true;
                        updateBookingIndicators(booking.id);
                        refreshDropdownMenu(booking.id);
                    }
                    // Réouvrir la popup pour afficher la nouvelle dette
                    showAddDebtPopup(userId, prestationPrice);
                } else {
                    alert("Erreur lors de l'ajout de la dette.");
                }
            } catch (error) {
                console.error("Erreur :", error);
                alert("Erreur réseau.");
            }
        };
        popupBody.appendChild(noShowButton);
    }

    // 5. Liste des dettes existantes
    if (existingDebts.length > 0) {
        const debtsList = document.createElement("div");
        debtsList.className = "debts-list";
        existingDebts.forEach(debt => {
            const debtItem = document.createElement("div");
            debtItem.className = "debt-item";
            debtItem.innerHTML = `
                <div class="debt-info">
                    <p><strong>${debt.amount} €</strong> – ${debt.reason || 'Aucune raison'}</p>
                    <small>${new Date(debt.created_at).toLocaleString('fr-FR')}</small>
                </div>
                <button class="delete-debt-button" data-debt-id="${debt.id}">×</button>
            `;
            debtsList.appendChild(debtItem);
        });
        popupBody.appendChild(debtsList);
    } else {
        const noDebtMessage = document.createElement("p");
        noDebtMessage.className = "no-debts";
        noDebtMessage.textContent = "Aucune dette enregistrée pour ce client.";
        popupBody.appendChild(noDebtMessage);
    }

    // 6. Formulaire d'ajout de dette
    const form = document.createElement("form");
    form.id = "add-debt-form";
    form.dataset.userId = userId;

    const amountGroup = document.createElement("div");
    amountGroup.className = "form-group";
    amountGroup.innerHTML = `
        <label for="debt-amount">Montant (€)</label>
        <input type="number" id="debt-amount" placeholder="Ex: 10" step="0.01" required>
    `;

    const reasonGroup = document.createElement("div");
    reasonGroup.className = "form-group";
    reasonGroup.innerHTML = `
        <label for="debt-reason">Raison (optionnelle)</label>
        <textarea id="debt-reason" placeholder="Ex: Retard de paiement..."></textarea>
    `;

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Ajouter la dette";

    form.appendChild(amountGroup);
    form.appendChild(reasonGroup);
    form.appendChild(submitButton);
    popupBody.appendChild(form);

    // 7. Assemblage final
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);

    // 8. Gestion de la fermeture
    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    // 9. Écouteurs d'événements
    popup.addEventListener("click", (e) => {
        if (e.target === popup) closePopup();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closePopup();
    });

    // 10. Gestion de la suppression des dettes
    const deleteDebtButtons = popupBody.querySelectorAll('.delete-debt-button');
    deleteDebtButtons.forEach(button => {
        button.addEventListener('click', async (e) => {
            const debtId = e.target.getAttribute('data-debt-id');
            try {
                const response = await fetch('/api/delete-debt', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ debt_id: debtId })
                });
                if (response.ok) {
                    const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                    if (booking) {
                        const remainingDebts = await fetch(`/api/get-debts?user_id=${userId}`);
                        const debts = await remainingDebts.json();
                        booking.indicators.hasDebt = debts.length > 0;
                        updateBookingIndicators(booking.id);
                        refreshDropdownMenu(booking.id);
                    }
                    // Réouvrir la popup pour rafraîchir la liste
                    showAddDebtPopup(userId, prestationPrice);
                } else {
                    alert("Erreur lors de la suppression de la dette.");
                }
            } catch (error) {
                console.error("Erreur :", error);
                alert("Erreur réseau.");
            }
        });
    });

    // 11. Soumission du formulaire
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const amount = parseFloat(form.querySelector('#debt-amount').value);
        const reason = form.querySelector('#debt-reason').value.trim();
        try {
            const response = await fetch('/api/add-debt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, amount, reason })
            });
            if (response.ok) {
                const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                if (booking) {
                    booking.indicators.hasDebt = true;
                    updateBookingIndicators(booking.id);
                    refreshDropdownMenu(booking.id);
                }
                // Réouvrir la popup pour afficher la nouvelle dette
                showAddDebtPopup(userId, prestationPrice);
            } else {
                alert("Erreur lors de l'ajout de la dette.");
            }
        } catch (error) {
            console.error("Erreur :", error);
            alert("Erreur réseau.");
        }
    });

    // 12. Afficher la popup
    document.body.appendChild(popup);
    popup.style.display = "flex";
}

async function showAddNotePopup(userId) {
    // Supprimer toute popup existante
    const oldPopup = document.getElementById("add-note-popup");
    if (oldPopup) oldPopup.remove();

    // Création de la popup
    const popup = document.createElement("div");
    popup.id = "add-note-popup";
    popup.className = "popup-overlay";
    document.body.appendChild(popup);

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
        <div class="client-avatar">📝</div>
        <h3 class="popup-title">Ajouter une note</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    // --- Liste des notes existantes ---
    let existingNotes = [];
    try {
        const response = await fetch(`/api/get-notes?user_id=${userId}`);
        if (response.ok) existingNotes = await response.json();
    } catch (error) {
        console.error("Erreur :", error);
    }

    if (existingNotes.length > 0) {
        const notesList = document.createElement("div");
        notesList.className = "notes-list";
        existingNotes.forEach(note => {
            const noteItem = document.createElement("div");
            noteItem.className = "note-item";
            noteItem.innerHTML = `
                <div class="note-info">
                    <p><strong>${note.note}</strong></p>
                    <small>${new Date(note.created_at).toLocaleString('fr-FR')}</small>
                </div>
                <button class="delete-note-button" data-note-id="${note.id}">×</button>
            `;
            notesList.appendChild(noteItem);
        });
        popupBody.appendChild(notesList);

        // Gestion des suppressions
        notesList.querySelectorAll('.delete-note-button').forEach(button => {
            button.addEventListener('click', async (e) => {
                const noteId = e.target.getAttribute('data-note-id');
                try {
                    const response = await fetch('/api/delete-note', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ note_id: noteId })
                    });
                    if (response.ok) {
                        const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                        if (booking) {
                            const remainingNotes = await fetch(`/api/get-notes?user_id=${userId}`);
                            const notes = await remainingNotes.json();
                            booking.indicators.hasNote = notes.length > 0;
                            updateBookingIndicators(booking.id);
                            refreshDropdownMenu(booking.id);
                        }
                        e.target.closest('.note-item').remove();
                        if (notesList.children.length === 0) {
                            notesList.innerHTML = `<p class="no-notes">Aucune note enregistrée.</p>`;
                        }
                    } else {
                        alert("Erreur lors de la suppression de la note.");
                    }
                } catch (error) {
                    console.error("Erreur :", error);
                    alert("Erreur réseau.");
                }
            });

        });
    } else {
        const noNoteMessage = document.createElement("p");
        noNoteMessage.className = "no-notes";
        noNoteMessage.textContent = "Aucune note enregistrée pour ce client.";
        popupBody.appendChild(noNoteMessage);
    }

    // --- Formulaire d'ajout ---
    const form = document.createElement("form");
    form.id = "add-note-form";
    form.dataset.userId = userId;

    const noteGroup = document.createElement("div");
    noteGroup.className = "form-group";
    noteGroup.innerHTML = `
        <label for="note-content">Contenu de la note</label>
        <textarea id="note-content" placeholder="Ex: Préfère les rendez-vous le matin..." required></textarea>
    `;

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Ajouter la note";

    form.appendChild(noteGroup);
    form.appendChild(submitButton);
    popupBody.appendChild(form);

    // --- Assemblage final ---
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);

    // Gestion de la fermeture
    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    setupPopupCloseHandlers(popup, closePopup);
    popup.style.display = "flex";

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const noteContent = form.querySelector('#note-content').value.trim();
        try {
            const response = await fetch('/api/add-note', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_id: userId, note: noteContent })
            });
            if (response.ok) {
                const booking = reservationsData.find(b => b.user_id == userId && !b.is_canceled);
                if (booking) {
                    booking.indicators.hasNote = true;
                    updateBookingIndicators(booking.id);
                    refreshDropdownMenu(booking.id);
                }
                form.reset();
                showAddNotePopup(userId);
            } else {
                alert("Erreur lors de l'ajout de la note.");
            }
        } catch (error) {
            console.error("Erreur :", error);
            alert("Erreur réseau.");
        }
    });
}

async function showReschedulePopup(booking) {
    // Supprimer toute popup existante
    const oldPopup = document.getElementById("reschedule-popup");
    if (oldPopup) oldPopup.remove();

    // Création de la popup
    const popup = document.createElement("div");
    popup.id = "reschedule-popup";
    popup.className = "popup-overlay";
    document.body.appendChild(popup);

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
        <div class="client-avatar">📅</div>
        <h3 class="popup-title">Reprogrammer le rendez-vous</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    // Formulaire de reprogrammation
    const form = document.createElement("form");
    form.id = "reschedule-form";
    form.dataset.bookingId = booking.id;

    // Champ pour la nouvelle date (pré-rempli avec la date actuelle de la réservation)
    const meetDate = new Date(booking.meet_date);
    const formattedDate = meetDate.toISOString().split('T')[0];

    const dateGroup = document.createElement("div");
    dateGroup.className = "form-group";
    dateGroup.innerHTML = `
        <label for="new-date">Nouvelle date</label>
        <input type="date" id="new-date" value="${formattedDate}" required>
    `;

    // Champ pour la nouvelle heure (pré-rempli avec l'heure actuelle de la réservation)
    const timeGroup = document.createElement("div");
    timeGroup.className = "form-group";
    timeGroup.innerHTML = `
        <label for="new-time">Nouvelle heure</label>
        <input type="time" id="new-time" value="${booking.meet_hour}" required>
    `;

    // Bouton de soumission
    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.textContent = "Reprogrammer";

    form.appendChild(dateGroup);
    form.appendChild(timeGroup);
    form.appendChild(submitButton);
    popupBody.appendChild(form);

    // Assemblage final
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);

    // Gestion de la fermeture
    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    setupPopupCloseHandlers(popup, closePopup);
    popup.style.display = "flex";

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const newDate = form.querySelector('#new-date').value;
        const newTime = form.querySelector('#new-time').value;

        try {
            const response = await fetch('/api/reschedule-booking', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    booking_id: booking.id,
                    new_date: newDate,
                    new_time: newTime
                })
            });

            if (response.ok) {
                closePopup();
                await fetchReservationsForDay(currentDate);
                if (isListView) {
                    renderCalendarList();
                } else {
                    renderCalendar();
                }
            } else {
                const errorData = await response.json();
                alert(`Erreur : ${errorData.error || "Impossible de reprogrammer le rendez-vous."}`);
            }
        } catch (error) {
            console.error("Erreur :", error);
            alert("Erreur réseau. Veuillez réessayer.");
        }
    });
}

function showDeleteConfirmation(booking) {
    // Supprimer toute popup existante
    const oldPopup = document.getElementById("delete-confirmation-popup");
    if (oldPopup) oldPopup.remove();

    // Création de la popup de confirmation
    const popup = document.createElement("div");
    popup.id = "delete-confirmation-popup";
    popup.className = "popup-overlay";
    document.body.appendChild(popup);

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
        <div class="client-avatar">⚠️</div>
        <h3 class="popup-title">Confirmer la suppression</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    // Message de confirmation
    const confirmationMessage = document.createElement("p");
    confirmationMessage.textContent = `Êtes-vous sûr de vouloir supprimer le rendez-vous de ${booking.first_name} ${booking.last_name} ?`;
    confirmationMessage.style.textAlign = "center";
    confirmationMessage.style.marginBottom = "20px";

    // Boutons de confirmation
    const buttonContainer = document.createElement("div");
    buttonContainer.style.display = "flex";
    buttonContainer.style.gap = "10px";
    buttonContainer.style.justifyContent = "center";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.textContent = "Annuler";
    cancelButton.style.padding = "10px 20px";
    cancelButton.style.backgroundColor = "var(--surface-color)";
    cancelButton.style.color = "var(--text-main)";
    cancelButton.style.border = "1px solid var(--border-color)";
    cancelButton.style.borderRadius = "10px";
    cancelButton.style.cursor = "pointer";
    cancelButton.onclick = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    const confirmButton = document.createElement("button");
    confirmButton.type = "button";
    confirmButton.textContent = "Supprimer";
    confirmButton.style.padding = "10px 20px";
    confirmButton.style.backgroundColor = "#ff4d4f";
    confirmButton.style.color = "white";
    confirmButton.style.border = "none";
    confirmButton.style.borderRadius = "10px";
    confirmButton.style.cursor = "pointer";
    confirmButton.onclick = async () => {
        try {
            const response = await fetch('/api/delete-booking', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ booking_id: booking.id })
            });

            if (response.ok) {
                popup.style.animation = "fadeOut 0.3s ease-out forwards";
                setTimeout(() => popup.remove(), 300);
                await fetchReservationsForDay(currentDate);
                if (isListView) {
                    renderCalendarList();
                } else {
                    renderCalendar();
                }
            } else {
                const errorData = await response.json();
                alert(`Erreur : ${errorData.error || "Impossible de supprimer le rendez-vous."}`);
            }
        } catch (error) {
            console.error("Erreur :", error);
            alert("Erreur réseau. Veuillez réessayer.");
        }
    };

    buttonContainer.appendChild(cancelButton);
    buttonContainer.appendChild(confirmButton);

    popupBody.appendChild(confirmationMessage);
    popupBody.appendChild(buttonContainer);

    // Assemblage final
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);

    // Gestion de la fermeture
    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    setupPopupCloseHandlers(popup, closePopup);
    popup.style.display = "flex";
}



function showResetTimerConfirmation(bookingId, remainingSeconds) {
    // Supprimer toute popup existante
    const oldPopup = document.getElementById("reset-timer-confirmation-popup");
    if (oldPopup) oldPopup.remove();

    // Création de la popup de confirmation
    const popup = document.createElement("div");
    popup.id = "reset-timer-confirmation-popup";
    popup.className = "popup-overlay";
    document.body.appendChild(popup);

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
        <div class="client-avatar">⏱</div>
        <h3 class="popup-title">Supprimer le timer</h3>
    `;

    const popupBody = document.createElement("div");
    popupBody.className = "popup-body";

    // Message de confirmation
    const confirmationMessage = document.createElement("p");
    confirmationMessage.textContent = "Que souhaitez-vous faire avec le temps restant ?";
    confirmationMessage.style.textAlign = "center";
    confirmationMessage.style.marginBottom = "20px";

    // Conteneur pour les boutons (style en ligne)
    const buttonContainer = document.createElement("div");
    buttonContainer.style.display = "flex";
    buttonContainer.style.gap = "10px";
    buttonContainer.style.justifyContent = "center";

    // Bouton "Supprimer" (supprime sans enregistrer)
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Supprimer";
    deleteButton.style.padding = "10px 20px";
    deleteButton.style.backgroundColor = "rgb(255, 77, 79)";
    deleteButton.style.color = "white";
    deleteButton.style.border = "none";
    deleteButton.style.borderRadius = "10px";
    deleteButton.style.cursor = "pointer";
    deleteButton.onclick = () => {
        localStorage.removeItem(`timer_${bookingId}`);
        resetTimerUI(bookingId);
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    // Bouton "Enregistrer et supprimer" (enregistre puis supprime)
    const saveAndDeleteButton = document.createElement("button");
    saveAndDeleteButton.type = "button";
    saveAndDeleteButton.textContent = "Enregistrer et supprimer";
    saveAndDeleteButton.style.padding = "10px 20px";
    saveAndDeleteButton.style.backgroundColor = "var(--surface-color)";
    saveAndDeleteButton.style.color = "var(--text-main)";
    saveAndDeleteButton.style.border = "1px solid var(--border-color)";
    saveAndDeleteButton.style.borderRadius = "10px";
    saveAndDeleteButton.style.cursor = "pointer";
    saveAndDeleteButton.onclick = async () => {
    try {
            const response = await fetch('/api/booking-timers', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    reservation_id: bookingId,  // Utilise reservation_id au lieu de booking_id
                    remaining_seconds: remainingSeconds
                })
            });

            if (!response.ok) {
                throw new Error("Erreur lors de l'enregistrement du temps restant.");
            }
        } catch (error) {
            console.error("Erreur :", error);
            // Optionnel : afficher un message d'erreur à l'utilisateur
        }

        // Supprimer le timer localement
        localStorage.removeItem(`timer_${bookingId}`);
        resetTimerUI(bookingId);

        // Fermer la popup
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    // Ajout des boutons au conteneur
    buttonContainer.appendChild(deleteButton);
    buttonContainer.appendChild(saveAndDeleteButton);

    // Ajout des éléments au corps de la pop-up
    popupBody.appendChild(confirmationMessage);
    popupBody.appendChild(buttonContainer);

    // Assemblage final de la pop-up
    popupContent.appendChild(closeButton);
    popupContent.appendChild(popupHeader);
    popupContent.appendChild(popupBody);
    popup.appendChild(popupContent);

    // Gestion de la fermeture
    const closePopup = () => {
        popup.style.animation = "fadeOut 0.3s ease-out forwards";
        setTimeout(() => popup.remove(), 300);
    };

    popup.addEventListener("click", (e) => {
        if (e.target === popup) closePopup();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closePopup();
    });

    popup.style.display = "flex";
}

/**
 * Aggiorna gli indicatori visivi (pallini) sulla card della prenotazione
 * in base ai dati aggiornati in reservationsData.
 */
function updateBookingIndicators(bookingId) {
    // 1. Trova i dati della prenotazione
    const booking = reservationsData.find(b => b.id == bookingId);
    if (!booking) return;

    // 2. Seleziona tutti gli elementi DOM che rappresentano questa prenotazione
    // (copre sia la vista lista .reservation-content che la vista calendario .booking)
    const bookingElements = document.querySelectorAll(`[data-booking-id="${bookingId}"]`);

    // 3. Aggiorna l'HTML degli indicatori per ogni istanza trovata
    bookingElements.forEach(element => {
        const indicatorsContainer = element.querySelector('.indicators');
        if (indicatorsContainer) {
            let html = '';
            
            // Ordine degli indicatori come nel render originale
            if (booking.indicators.hasDebt) {
                html += '<span class="indicator debt"></span>';
            }
            if (booking.indicators.hasNote) {
                html += '<span class="indicator note"></span>';
            }
            if (booking.indicators.hasAdjustment) {
                html += '<span class="indicator adjustment"></span>';
            }

            indicatorsContainer.innerHTML = html;
        }
    });
}

/**
 * Aggiorna gli indicatori all'interno del menu a tendina (i tre puntini)
 * per riflettere lo stato attuale (es. pallino rosso accanto a "Dette").
 */
function refreshDropdownMenu(bookingId) {
    // 1. Trova i dati della prenotazione
    const booking = reservationsData.find(b => b.id == bookingId);
    if (!booking) return;

    // 2. Trova gli elementi DOM della prenotazione
    const bookingElements = document.querySelectorAll(`[data-booking-id="${bookingId}"]`);

    bookingElements.forEach(element => {
        const dropdown = element.querySelector('.dropdown-menu');
        if (!dropdown) return;

        // Aggiorna Voce: Ajuster du temps
        const timeItem = dropdown.querySelector('.menu-item[data-action="add-time"]');
        if (timeItem) {
            // Rimuovi eventuali indicatori esistenti
            const existingInd = timeItem.querySelector('.indicator');
            if (existingInd) existingInd.remove();
            
            // Aggiungi se necessario
            if (booking.indicators.hasAdjustment) {
                const span = document.createElement('span');
                span.className = 'indicator adjustment';
                timeItem.prepend(span);
            }
        }

        // Aggiorna Voce: Ajouter une dette
        const debtItem = dropdown.querySelector('.menu-item[data-action="client-debt"]');
        if (debtItem) {
            const existingInd = debtItem.querySelector('.indicator');
            if (existingInd) existingInd.remove();

            if (booking.indicators.hasDebt) {
                const span = document.createElement('span');
                span.className = 'indicator debt';
                debtItem.prepend(span);
            }
        }

        // Aggiorna Voce: Ajouter une note
        const noteItem = dropdown.querySelector('.menu-item[data-action="client-note"]');
        if (noteItem) {
            const existingInd = noteItem.querySelector('.indicator');
            if (existingInd) existingInd.remove();

            if (booking.indicators.hasNote) {
                const span = document.createElement('span');
                span.className = 'indicator note';
                noteItem.prepend(span);
            }
        }
    });
}

function setupPopupCloseHandlers(popup, onClose) {
    popup.addEventListener("click", (e) => {
        if (e.target === popup) {
            onClose();
        }
    });

    const handleKeyDown = (e) => {
        if (e.key === "Escape") {
            onClose();
            document.removeEventListener("keydown", handleKeyDown);
        }
    };
    document.addEventListener("keydown", handleKeyDown);
}