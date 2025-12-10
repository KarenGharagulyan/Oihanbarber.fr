// ===== THÈME CLAIR/SOMBRE =====
const body = document.body;
const themeToggleBtn = document.getElementById("theme-toggle");
const logo = document.querySelector(".logo");

const savedTheme = localStorage.getItem("theme") || "light";
body.dataset.theme = savedTheme;
logo.src = savedTheme === "dark" ? "./assets/logo_white.png" : "./assets/logo_black.png";

themeToggleBtn.addEventListener("click", () => {
    const newTheme = body.dataset.theme === "light" ? "dark" : "light";
    body.dataset.theme = newTheme;

    localStorage.setItem("theme", newTheme);

    logo.src = newTheme === "dark" ? "./assets/logo_white.png" : "./assets/logo_black.png";
});

// ===== MENU HAMBURGER =====
const burger = document.querySelector(".hamburger");
const nav = document.querySelector("nav");
burger.addEventListener("click", () => {
    burger.classList.toggle("active");
    nav.classList.toggle("active");
});

document.addEventListener("click", (e) => {
    if (!nav.contains(e.target) && !burger.contains(e.target)) {
        burger.classList.remove("active");
        nav.classList.remove("active");
    }
});

// ===== NAVIGATION ENTRE LES SECTIONS =====
const menuItems = document.querySelectorAll(".nav-items li");
const sections = document.querySelectorAll("main section");
const title = document.querySelector(".main-header h1");

sections.forEach(s => s.style.display = "none");

const currentTarget = window.location.hash.slice(1) || "profil";
const currentSection = document.getElementById(currentTarget);
if (currentSection) currentSection.style.display = "flex";

const currentMenuItem = document.querySelector(`[data-target="${currentTarget}"]`);
if (currentMenuItem) {
    currentMenuItem.classList.add("active");
    title.textContent = currentMenuItem.textContent.trim();
}

function activateSection(target) {
    sections.forEach(section => {
        section.style.display = section.id === target ? "flex" : "none";
    });

    menuItems.forEach(li => li.classList.remove("active"));

    const menuItem = document.querySelector(`[data-target="${target}"]`);
    if (menuItem) {
        menuItem.classList.add("active");
        title.textContent = menuItem.textContent.trim();
    }

    window.scrollTo(0, 0); 
    if (target === "calendar" && typeof initCalendar === "function") {
        initCalendar(); 
    }
}

// on start
window.addEventListener("DOMContentLoaded", () => {
    const target = window.location.hash.slice(1) || "profil";
    activateSection(target);
});

// navigation via menu
menuItems.forEach((item) => {
    item.addEventListener("click", () => {
        const target = item.dataset.target;
        window.location.hash = target;
        activateSection(target);
        burger.classList.remove("active");
        nav.classList.remove("active");
    });
});

// changement du hash
window.addEventListener("hashchange", () => {
    const target = window.location.hash.slice(1);
    activateSection(target);
});

document.addEventListener("DOMContentLoaded", () => {
    const nav = document.querySelector("nav");
    const adminPanel = document.querySelector(".nav-items-container.admin-panel");
    const isAdmin = nav.dataset.isAdmin === "true";

    if (isAdmin) {
        adminPanel.style.display = "flex";
    } else {
        adminPanel.style.display = "none";
    }
});