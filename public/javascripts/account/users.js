let currentPage = 1;
let isLoading = false;
const usersPerPage = 20;
let allUsers = []; // Stocke tous les utilisateurs pour la recherche et le tri

async function fetchUsers(page = 1) {
    if (isLoading) return;
    isLoading = true;
    try {
        const response = await fetch(`/api/users?page=${page}&limit=${usersPerPage}`);
        if (!response.ok) throw new Error("Erreur lors de la récupération des utilisateurs.");
        const data = await response.json();
        allUsers = [...allUsers, ...data.users]; // Ajoute les nouveaux utilisateurs à la liste globale
        return data;
    } catch (error) {
        console.error("Erreur :", error);
        return { users: [], totalUsers: 0, totalPages: 0, currentPage: 1 };
    } finally {
        isLoading = false;
    }
}

function formatPhoneNumber(phone) {
    if (!phone) return "";

    let cleaned = phone.replace(/\D/g, '');

    if (cleaned.startsWith("33")) {
        cleaned = "0" + cleaned.substring(2);
    }

    const match = cleaned.match(/^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    if (match) {
        return `${match[1]} ${match[2]} ${match[3]} ${match[4]} ${match[5]}`;
    }

    return cleaned;
}



function parseDate(dateStr) {
    if (!dateStr) return null;
    const [year, month, day] = dateStr.split('-');
    return new Date(`${year}-${month}-${day}`);
}

// Fonction pour afficher les utilisateurs
async function renderUsersPaginated(page = 1) {
    const data = await fetchUsers(page);
    const usersList = document.getElementById("users-list");

    // Ne réinitialise PAS la liste ici
    // Ajoute les nouveaux utilisateurs à la liste existante
    data.users.forEach(user => {
        const row = document.createElement("tr");
        const createdAtDate = new Date(user.created_at);
        const formattedCreatedAt = `${createdAtDate.toLocaleDateString('fr-FR')} à ${createdAtDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
        row.innerHTML = `
            <td data-label="Nom">${user.last_name || ""}</td>
            <td data-label="Prénom">${user.first_name || ""}</td>
            <td data-label="Email">${user.email || ""}</td>
            <td data-label="Téléphone">${formatPhoneNumber(user.phone)}</td>
            <td data-label="Anniversaire">${user.birthday ? parseDate(user.birthday).toLocaleDateString('fr-FR') : ""}</td>
            <td data-label="Ville (Code postal)">${user.city || ""} ${user.postal_code || ""}</td>
            <td data-label="Réservations">${user.reservations_count || 0}</td>
            <td data-label="Dernière réservation">${user.last_reservation_date ? `${user.last_reservation_date} à ${user.last_reservation_time}` : ""}</td>
            <td data-label="Inscrit le">${formattedCreatedAt}</td>
            <td>
                <button class="action-btn" data-user-id="${user.id}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="1"></circle>
                        <circle cx="12" cy="5" r="1"></circle>
                        <circle cx="12" cy="19" r="1"></circle>
                    </svg>
                </button>
            </td>
        `;
        usersList.appendChild(row);
    });

    // Ajoute le bouton "Afficher plus" si nécessaire
    if (data.currentPage < data.totalPages) {
        const loadMoreRow = document.createElement("tr");
        loadMoreRow.innerHTML = `
            <td colspan="10" style="text-align: center; padding: 20px;">
                <button id="load-more-users" class="load-more-btn">Afficher plus</button>
            </td>
        `;
        usersList.appendChild(loadMoreRow);
        document.getElementById("load-more-users").addEventListener("click", async () => {
            loadMoreRow.remove();
            await renderUsersPaginated(data.currentPage + 1);
        });
    }

    setupActionButtons();
}

// Recherche
document.getElementById("search-user").addEventListener("input", (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filteredUsers = allUsers.filter(user =>
        user.last_name.toLowerCase().includes(searchTerm) ||
        user.first_name.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm) ||
        (user.phone && user.phone.includes(searchTerm)) ||
        (user.city && user.city.toLowerCase().includes(searchTerm))
    );
    renderUsers(filteredUsers);
});

// Tri dynamique
document.querySelectorAll("th[data-sort]").forEach(header => {
    header.addEventListener("click", () => {
        const sortKey = header.dataset.sort;
        const isAsc = !header.classList.contains("asc");
        const newUsers = [...allUsers];

        // Supprimer les classes de tri existantes
        document.querySelectorAll("th[data-sort]").forEach(h => {
            h.classList.remove("asc", "desc");
        });

        // Appliquer le tri
        newUsers.sort((a, b) => {
            if (["birthday", "last_reservation_date", "created_at"].includes(sortKey)) {
                const dateA = parseDate(a[sortKey]);
                const dateB = parseDate(b[sortKey]);
                return isAsc ? dateA - dateB : dateB - dateA;
            } else if (sortKey === "reservations_count") {
                return isAsc ? a.reservations_count - b.reservations_count : b.reservations_count - a.reservations_count;
            } else {
                return isAsc
                    ? a[sortKey].localeCompare(b[sortKey])
                    : b[sortKey].localeCompare(a[sortKey]);
            }
        });

        header.classList.add(isAsc ? "asc" : "desc");
        renderUsers(newUsers);
    });
});

// Fonction pour afficher une liste d'utilisateurs (pour la recherche et le tri)
function renderUsers(users) {
    const usersList = document.getElementById("users-list");
    usersList.innerHTML = "";
    users.forEach(user => {
        const row = document.createElement("tr");
        const createdAtDate = new Date(user.created_at);
        const formattedCreatedAt = `${createdAtDate.toLocaleDateString('fr-FR')} à ${createdAtDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

        row.innerHTML = `
            <td data-label="Nom">${user.last_name || ""}</td>
            <td data-label="Prénom">${user.first_name || ""}</td>
            <td data-label="Email">${user.email || ""}</td>
            <td data-label="Téléphone">${formatPhoneNumber(user.phone)}</td>
            <td data-label="Anniversaire">${user.birthday ? parseDate(user.birthday).toLocaleDateString('fr-FR') : ""}</td>
            <td data-label="Ville (Code postal)">${user.city || ""} ${user.postal_code || ""}</td>
            <td data-label="Réservations">${user.reservations_count || 0}</td>
            <td data-label="Dernière réservation">${user.last_reservation_date ? `${user.last_reservation_date} à ${user.last_reservation_time}` : ""}</td>
            <td data-label="Inscrit le">${formattedCreatedAt}</td>
            <td>
                <button class="action-btn" data-user-id="${user.id}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="1"></circle>
                        <circle cx="12" cy="5" r="1"></circle>
                        <circle cx="12" cy="19" r="1"></circle>
                    </svg>
                </button>
            </td>
        `;
        usersList.appendChild(row);
    });
    setupActionButtons();
}

document.addEventListener("DOMContentLoaded", () => {
    renderUsersPaginated();
});
