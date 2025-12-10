// auth.js
const overlay = document.querySelector("section.overlay");
const connectBtn = document.querySelector(".connect");
const backBtns = document.querySelectorAll(".overlay .back-btn");
const reservationBtns = document.querySelectorAll(".reservation");
const connectionForm = document.querySelector("#connection-form");
const registerForm = document.querySelector("#register-form");
const forgotForm = document.querySelector("#forgot-form");
const reservationForm = document.querySelector("#reservation-form");
const resetForm = document.querySelector("#reset-form");

const forms = {
  login: connectionForm,
  register: registerForm,
  forgot: forgotForm,
  reservation: reservationForm,
  resetpassword: resetForm
};

export async function checkUserSession() {
  try {
    const response = await fetch('/verif-session', {
      method: 'GET',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await response.json();
    return response.ok && data.valid
      ? { isValid: true, user: data.user }
      : { isValid: false, message: data.message || 'Session invalide' };
  } catch (error) {
    console.error('Erreur lors de la vérification de session:', error);
    return { isValid: false, message: 'Erreur de connexion au serveur' };
  }
}

export async function openForm(type) {
  if (!overlay) return;

  // A. FERMETURE DU MENU MOBILE
  const nav = document.querySelector('header nav');
  const hamburger = document.querySelector('.hamburger');
  
  if (nav && nav.classList.contains('active')) {
      nav.classList.remove('active');
      if (hamburger) hamburger.classList.remove('active');
  }

  // B. ACTIVATION DE L'OVERLAY & BLOCAGE DU SCROLL
  overlay.classList.add("active");
  
  // On sauvegarde la position actuelle du scroll
  const scrollY = window.scrollY;
  // On fige le body à cette position
  document.body.style.position = 'fixed';
  document.body.style.top = `-${scrollY}px`;
  document.body.style.width = '100%';

  // C. NETTOYAGE DES AUTRES FORMULAIRES
  Object.values(forms).forEach(form => {
    if (form) {
        form.classList.remove("active-form");
        form.style.display = "none";
        // On remet l'opacité à 0 pour les formulaires inactifs
        form.style.opacity = "0"; 
    }
  });

  // D. AFFICHAGE DU FORMULAIRE CIBLE
  if (forms[type]) {
      const targetForm = forms[type];
      
      targetForm.style.display = "flex";
      
      // Force Reflow (indispensable pour la transition)
      void targetForm.offsetWidth; 
      
      // On force explicitement l'opacité à 1
      targetForm.style.opacity = "1"; 
      
      targetForm.classList.add("active-form");
  }
  
  // E. LOGIQUES SPÉCIFIQUES
  if (type === "login") {
    const emailInput = document.getElementById("login-email");
    const passwordInput = document.getElementById("login-password");
    const passwordWrapper = document.querySelector("#connection-form .password-container") || (passwordInput ? passwordInput.parentElement : null);

    if (emailInput && !emailInput.value && passwordWrapper) {
        passwordWrapper.style.display = "none";
    } else if (emailInput && emailInput.value) {
        emailInput.dispatchEvent(new Event('input'));
    }
  }

  if (type === "reservation" && window.restoreReservationState) {
    setTimeout(() => { window.restoreReservationState(); }, 100);
  }

  window.location.hash = "#" + type;
}

// ============================================================
// 2. FONCTION CLOSEOVERLAY (Pour l'animation de sortie)
// ============================================================
export function closeOverlay() {
  if (!overlay) return;
  const { path } = parseHash();

  // Cas spécial : retour depuis Forgot Password vers Login
  if (path === "forgot") {
    openForm("login");
    return;
  }

  // Nettoyage session réservation
  if (path === "reservation" || sessionStorage.getItem('redirectFromReservation') === 'true') {
    if (!sessionStorage.getItem('pendingReservationData')) {
        localStorage.clear();
    }
  }

  // A. DÉSACTIVATION VISUELLE (Lance l'animation de sortie CSS)
  overlay.classList.remove("active"); 
  
  // On retire la classe active-form de tous les formulaires
  Object.values(forms).forEach(form => {
      if(form) form.classList.remove("active-form");
  });

  // B. RESTAURATION DU SCROLL
  // On récupère la position qui était stockée dans le "top"
  const scrollY = document.body.style.top;
  
  // On nettoie les styles inline
  document.body.style.position = "";
  document.body.style.top = "";
  document.body.style.width = "";
  
  // On scrolle instantanément à la position d'origine
  window.scrollTo(0, parseInt(scrollY || '0') * -1);

  // Reset formulaire réservation si nécessaire
  if (path === "reservation" && window.resetReservationForm) {
    window.resetReservationForm();
  }

  // Nettoyage URL
  history.replaceState(null, "", window.location.pathname + window.location.search);
}

// Parsing du hash de l'URL
export function parseHash() {
  const hash = window.location.hash.substring(1);
  const [path, queryString] = hash.split("?");
  const params = {};

  if (queryString) {
    queryString.split("&").forEach(param => {
      const [key, value] = param.split("=");
      if (key) params[key] = decodeURIComponent(value || "");
    });
  }

  return { path, params };
}

export function handleSuccessfulLogin(data = null) {
  if (data && data.user && data.user.is_admin === 1) { 
    window.location.href = "/account#overview";
    return;
  }

  const pendingReservationData = sessionStorage.getItem('pendingReservationData');

  if (pendingReservationData) {
    window.location.href = "/#reservation";
    window.location.reload(); 
  } else {
    window.location.href = (data && data.redirect) ? data.redirect : "/";
  }
}

export function handleHash() {
  const { path, params } = parseHash();
  
  if (!path && overlay && overlay.classList.contains("active")) {
    openForm("login");
    return;
  }
  
  if (path === "login") openForm("login");
  else if (path === "register") openForm("register");
  else if (path === "forgot") openForm("forgot");
  else if (path === "reservation") openForm("reservation");
  else if (path === "reset-password") {
    if (overlay && resetForm) {
      overlay.classList.add("active");
      
      // Blocage du scroll aussi ici pour le cas reset-password direct
      const scrollY = window.scrollY;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';

      Object.values(forms).forEach(f => { if(f) f.style.display = "none" });
      
      resetForm.style.display = "flex";
      void resetForm.offsetWidth;
      resetForm.classList.add("active-form");

      if (params.token) {
        const tokenInput = resetForm.querySelector('input[name="token"]');
        if (tokenInput) tokenInput.value = params.token;
      }
    }
    return;
  } else if (overlay) {
      closeOverlay();
  }
}

const passwordIcons = {
  show: `<svg xmlns="http://www.w3.org/2000/svg" width="25px" height="25px" viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M15.5778 13.6334C16.2396 12.1831 15.9738 10.4133 14.7803 9.21976C13.5868 8.02628 11.817 7.76042 10.3667 8.4222L11.5537 9.60918C12.315 9.46778 13.1307 9.69153 13.7196 10.2804C14.3085 10.8693 14.5323 11.6851 14.3909 12.4464L15.5778 13.6334Z" fill="#080341"/><path fill-rule="evenodd" clip-rule="evenodd" d="M5.86339 7.80781C5.60443 8.02054 5.35893 8.23562 5.12798 8.44832C4.28009 9.22922 3.59623 10.0078 3.1244 10.5906C2.88801 10.8825 2.70365 11.1268 2.57733 11.2997C2.51414 11.3862 2.46539 11.4549 2.43184 11.5029C2.41506 11.5269 2.40207 11.5457 2.39297 11.559L2.38224 11.5747L2.37908 11.5794L2.37806 11.5809L2.09656 12L2.37741 12.4181L2.37806 12.4191L2.37908 12.4206L2.38224 12.4253L2.39297 12.441C2.40207 12.4543 2.41506 12.4731 2.43184 12.4971C2.46539 12.5451 2.51414 12.6138 2.57733 12.7003C2.70365 12.8732 2.88801 13.1175 3.1244 13.4094C3.59623 13.9922 4.28009 14.7708 5.12798 15.5517C6.79696 17.0888 9.22583 18.75 12 18.75C13.3694 18.75 14.6547 18.3452 15.806 17.7504L14.6832 16.6277C13.8289 17.0123 12.9256 17.25 12 17.25C9.80366 17.25 7.73254 15.9112 6.14416 14.4483C5.36337 13.7292 4.72921 13.0078 4.29019 12.4656C4.14681 12.2885 4.02475 12.1311 3.92572 12C4.02475 11.8689 4.14681 11.7115 4.29019 11.5344C4.72921 10.9922 5.36337 10.2708 6.14416 9.55168C6.39447 9.32114 6.65677 9.09369 6.92965 8.87408L5.86339 7.80781ZM17.0705 15.1258C17.3434 14.9063 17.6056 14.6788 17.8559 14.4483C18.6367 13.7292 19.2708 13.0078 19.7099 12.4656C19.8532 12.2885 19.9753 12.1311 20.0743 12C19.9753 11.8689 19.8532 11.7115 19.7099 11.5344C19.2708 10.9922 18.6367 10.2708 17.8559 9.55168C16.2675 8.08879 14.1964 6.75 12 6.75C11.0745 6.75 10.1712 6.98772 9.31694 7.37228L8.1942 6.24954C9.34544 5.65475 10.6307 5.25 12 5.25C14.7742 5.25 17.2031 6.91121 18.8721 8.44832C19.72 9.22922 20.4038 10.0078 20.8757 10.5906C21.112 10.8825 21.2964 11.1268 21.4227 11.2997C21.4859 11.3862 21.5347 11.4549 21.5682 11.5029C21.585 11.5269 21.598 11.5457 21.6071 11.559L21.6178 11.5747L21.621 11.5794L21.622 11.5809L21.9035 12L21.6224 12.4186L21.621 12.4206L21.6178 12.4253L21.6071 12.441C21.598 12.4543 21.585 12.4731 21.5682 12.4971C21.5347 12.5451 21.4859 12.6138 21.4227 12.7003C21.2964 12.8732 21.112 13.1175 20.8757 13.4094C20.4038 13.9922 19.72 14.7708 18.8721 15.5517C18.6412 15.7644 18.3957 15.9794 18.1368 16.1921L17.0705 15.1258Z" fill="#080341"/><path fill-rule="evenodd" clip-rule="evenodd" d="M18.75 19.8107L3.75 4.81066L4.81066 3.75L19.8107 18.75L18.75 19.8107Z" fill="#080341"/></svg>`,
  hide: `<svg xmlns="http://www.w3.org/2000/svg" width="25px" height="25px" viewBox="0 0 24 24" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.0001 5.25C9.22586 5.25 6.79699 6.91121 5.12801 8.44832C4.28012 9.22922 3.59626 10.0078 3.12442 10.5906C2.88804 10.8825 2.70368 11.1268 2.57736 11.2997C2.51417 11.3862 2.46542 11.4549 2.43187 11.5029C2.41509 11.5269 2.4021 11.5457 2.393 11.559L2.38227 11.5747L2.37911 11.5794L2.10547 12.0132L2.37809 12.4191L2.37911 12.4206L2.38227 12.4253L2.393 12.441C2.4021 12.4543 2.41509 12.4731 2.43187 12.4971C2.46542 12.5451 2.51417 12.6138 2.57736 12.7003C2.70368 12.8732 2.88804 13.1175 3.12442 13.4094C3.59626 13.9922 4.28012 14.7708 5.12801 15.5517C6.79699 17.0888 9.22586 18.75 12.0001 18.75C14.7743 18.75 17.2031 17.0888 18.8721 15.5517C19.72 14.7708 20.4039 13.9922 20.8757 13.4094C21.1121 13.1175 21.2964 12.8732 21.4228 12.7003C21.4859 12.6138 21.5347 12.5451 21.5682 12.4971C21.585 12.4731 21.598 12.4543 21.6071 12.441L21.6178 12.4253L21.621 12.4206L21.6224 12.4186L21.9035 12L21.622 11.5809L21.621 11.5794L21.6178 11.5747L21.6071 11.559C21.598 11.5457 21.585 11.5269 21.5682 11.5029C21.5347 11.4549 21.4859 11.3862 21.4228 11.2997C21.2964 11.1268 21.1121 10.8825 20.8757 10.5906C20.4039 10.0078 19.72 9.22922 18.8721 8.44832C17.2031 6.91121 14.7743 5.25 12.0001 5.25ZM4.29022 12.4656C4.14684 12.2885 4.02478 12.1311 3.92575 12C4.02478 11.8689 4.14684 11.7115 4.29022 11.5344C4.72924 10.9922 5.36339 10.2708 6.14419 9.55168C7.73256 8.08879 9.80369 6.75 12.0001 6.75C14.1964 6.75 16.2676 8.08879 17.8559 9.55168C18.6367 10.2708 19.2709 10.9922 19.7099 11.5344C19.8533 11.7115 19.9753 11.8689 20.0744 12C19.9753 12.1311 19.8533 12.2885 19.7099 12.4656C19.2709 13.0078 18.6367 13.7292 17.8559 14.4483C16.2676 15.9112 14.1964 17.25 12.0001 17.25C9.80369 17.25 7.73256 15.9112 6.14419 14.4483C5.36339 13.7292 4.72924 13.0078 4.29022 12.4656ZM14.25 12C14.25 13.2426 13.2427 14.25 12 14.25C10.7574 14.25 9.75005 13.2426 9.75005 12C9.75005 10.7574 10.7574 9.75 12 9.75C13.2427 9.75 14.25 10.7574 14.25 12ZM15.75 12C15.75 14.0711 14.0711 15.75 12 15.75C9.92898 15.75 8.25005 14.0711 8.25005 12C8.25005 9.92893 9.92898 8.25 12 8.25C14.0711 8.25 15.75 9.92893 15.75 12Z" fill="#080341"/></svg>`
};

function togglePassword(inputId) {
  const input = document.getElementById(inputId);
  const toggle = input.nextElementSibling;
  if (input.type === 'password') {
    input.type = 'text';
    toggle.innerHTML = passwordIcons.show;
  } else {
    input.type = 'password';
    toggle.innerHTML = passwordIcons.hide;
  }
}

document.querySelectorAll("input[type='password']").forEach(input => {
  const toggle = document.createElement('span');
  toggle.classList.add('password-toggle');
  toggle.innerHTML = passwordIcons.hide;
  toggle.addEventListener('click', () => togglePassword(input.id));
  input.parentNode.insertBefore(toggle, input.nextSibling);
});

export function initAuth() {
  if (connectBtn) connectBtn.addEventListener("click", () => openForm("login"));
  reservationBtns.forEach(btn => btn.addEventListener("click", () => openForm("reservation")));
  
  backBtns.forEach(btn => btn.addEventListener("click", (e) => {
    e.preventDefault();
    closeOverlay();
  }));
  
  const switchToRegister = document.querySelector("#connection-form .switch span");
  if (switchToRegister) switchToRegister.addEventListener("click", () => openForm("register"));
  
  const switchToLogin = document.querySelector("#register-form .switch span");
  if (switchToLogin) switchToLogin.addEventListener("click", () => openForm("login"));
  
  const forgotPasswordLink = document.querySelector(".forgot-password");
  if (forgotPasswordLink) {
    forgotPasswordLink.addEventListener("click", (e) => {
      e.preventDefault();
      const loginEmailInput = document.querySelector("#login-email");
      const forgotEmailInput = document.querySelector("#forgot-email");
      if (loginEmailInput && forgotEmailInput) {
        forgotEmailInput.value = loginEmailInput.value;
      }
      openForm("forgot");
    });
  }
  
  if (overlay) {
    overlay.addEventListener("mousedown", (e) => {
      if (e.target === overlay) {
        closeOverlay();
      }
    });
  }
  
  window.openForm = openForm;
  window.handleSuccessfulLogin = handleSuccessfulLogin;
  window.checkUserSession = checkUserSession;

  window.addEventListener('load', () => { 
    const { path } = parseHash();
    if (path !== "reservation") {
        if (!sessionStorage.getItem('pendingReservationData')) {
            localStorage.clear();
        }
        sessionStorage.removeItem('redirectFromReservation');
    }
    handleHash(); 
  });

  window.addEventListener("hashchange", handleHash);
}