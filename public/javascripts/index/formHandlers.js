// formHandlers.js

// Messages d'erreur
const loginError = document.getElementById("login-error");
const registerError = document.getElementById("register-error");
const forgotError = document.getElementById("forgot-error");
const forgotSuccess = document.getElementById("forgot-success");
const resetError = document.getElementById("reset-error");

// Fonctions utilitaires
const showError = (element, message) => {
  if (element) {
    element.textContent = message;
    element.style.display = "flex";
  }
};

const clearError = (element) => {
  if (element) {
    element.textContent = "";
    element.style.display = "none";
  }
};

const showMessage = (element, message) => {
  if (element) {
    element.textContent = message;
    element.style.display = "flex";
  }
};

const clearMessage = (element) => {
  if (element) {
    element.textContent = "";
    element.style.display = "none";
  }
};

// Variable pour gérer le délai de vérification d'email (debounce)
let emailCheckTimeout = null;

// LOGIN & VERIFICATION EMAIL
export function initLoginForm() {
  const connectionForm = document.getElementById("connection-form");
  const loginEmailInput = document.getElementById("login-email");
  const loginPasswordInput = document.getElementById("login-password");
  // On cible le conteneur du mot de passe (div parente) ou le champ lui-même
  const passwordContainer = document.querySelector("#connection-form .password-container") || (loginPasswordInput ? loginPasswordInput.parentElement : null);

  if (!connectionForm || !loginEmailInput) return;

  // 1. ÉTAT INITIAL : On cache le mot de passe
  if (passwordContainer) {
    passwordContainer.style.display = "none";
  }

  // 2. ÉCOUTEUR SUR L'EMAIL (Logique "Magic Link" / Détection utilisateur)
  loginEmailInput.addEventListener("input", () => {
    const email = loginEmailInput.value.trim();

    // Réinitialiser le timer à chaque frappe
    if (emailCheckTimeout) clearTimeout(emailCheckTimeout);
    clearError(loginError);

    // Si le champ est vide, on cache le mot de passe
    if (email === "") {
        if (passwordContainer) passwordContainer.style.display = "none";
        return;
    }

    // Validation basique format email avant d'envoyer la requête
    const emailRegex = /^\S+@\S+\.\S+$/;
    if (!emailRegex.test(email)) return;

    // Lancer le timer de 1 seconde
    emailCheckTimeout = setTimeout(async () => {
      try {
        const res = await fetch("/check-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        
        const data = await res.json();

        if (data.exists) {
            // SCÉNARIO 1 : L'email existe -> On affiche le mot de passe (Login)
            if (passwordContainer) {
                passwordContainer.style.display = "flex";
                // Animation fluide simple
                passwordContainer.style.opacity = 0;
                setTimeout(() => {
                    passwordContainer.style.transition = "opacity 0.3s ease";
                    passwordContainer.style.opacity = 1;
                }, 50);
            }
        } else {
            // SCÉNARIO 2 : L'email n'existe pas -> Redirection vers Inscription
            if (window.openForm) {
                window.openForm("register");
                
                // On pré-remplit l'email dans le formulaire d'inscription
                const registerEmailInput = document.getElementById("register-email");
                if (registerEmailInput) {
                    registerEmailInput.value = email;
                    // On donne le focus au champ "Nom" pour fluidifier l'UX
                    const nextInput = document.getElementById("lastname"); 
                    if(nextInput) nextInput.focus();
                }
                
                // On vide le formulaire de connexion pour la prochaine fois
                loginEmailInput.value = "";
                if (passwordContainer) passwordContainer.style.display = "none";
            }
        }
      } catch (err) {
        console.error("Erreur vérification email:", err);
      }
    }, 2000); // 1000ms = 1 seconde d'attente
  });

  // 3. SOUMISSION DU FORMULAIRE
  connectionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError(loginError);
    
    // Si le mot de passe est encore caché, on empêche la soumission classique
    if (passwordContainer && getComputedStyle(passwordContainer).display === "none") {
        return; 
    }

    const email = loginEmailInput.value.trim();
    const password = loginPasswordInput.value;
    const rememberMe = document.getElementById("remember-me")?.checked;

    try {
      const res = await fetch("/login-api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, remember_me: rememberMe }),
      });
      
      const data = await res.json();
      
      if (!res.ok) {
        showError(loginError, data.message || "Erreur lors de la connexion");
        return;
      }

      if (typeof window.handleSuccessfulLogin === "function") {
        window.handleSuccessfulLogin(data); 
      } else {
        window.location.href = "/";
      }
    } catch (err) {
      console.error("Erreur login:", err);
      showError(loginError, "Erreur serveur.");
    }
  });
}

// REGISTER
export function initRegisterForm() {
  const registerForm = document.getElementById("register-form");
  if (!registerForm) return;

  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError(registerError);
    const last_name = document.getElementById("lastname").value.trim();
    const first_name = document.getElementById("firstname").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const birthday = document.getElementById("birthday").value;
    const postal_code = document.getElementById("postal_code").value.trim();
    const cityInput = document.getElementById("city");
    const selectedCityText = document.querySelector(".selected-city")?.textContent?.trim() || "";
    if (cityInput && !cityInput.value) {
      cityInput.value = selectedCityText;
    }
    const city = cityInput?.value?.trim() || "";
    const password = document.getElementById("register-password").value;
    const confirmPassword = document.getElementById("confirm-register-password").value;
    const acceptTerms = document.getElementById("accept-terms")?.checked;

    if (password !== confirmPassword) {
      showError(registerError, "Les mots de passe ne correspondent pas.");
      return;
    }
    if (!acceptTerms) {
      showError(registerError, "Vous devez accepter les conditions d'utilisation.");
      return;
    }

    try {
      const res = await fetch("/register-api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          last_name, first_name, phone, birthday, email, password, postal_code, city
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(registerError, data.message || "Erreur lors de l'inscription");
        return;
      }
      if (typeof window.handleSuccessfulLogin === "function") {
        window.handleSuccessfulLogin();
      } else {
        window.location.href = "/";
      }
    } catch (err) {
      console.error("Erreur register:", err);
      showError(registerError, "Erreur serveur.");
    }
  });
}

// FORGOT PASSWORD
export function initForgotForm() {
  const forgotForm = document.getElementById("forgot-form");
  if (!forgotForm) return;

  forgotForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearMessage(forgotError);
    clearMessage(forgotSuccess);
    const email = document.getElementById("forgot-email").value.trim();

    if (!email) {
      showMessage(forgotError, "Veuillez entrer votre e-mail.");
      return;
    }

    try {
      const res = await fetch("/forgot-password-api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        showMessage(forgotError, data.message || "Erreur lors de la réinitialisation.");
        return;
      }
      showMessage(forgotSuccess, data.message || "Un e-mail de réinitialisation a été envoyé !");
      forgotForm.reset();
    } catch (err) {
      console.error("Erreur forgot password:", err);
      showMessage(forgotError, "Erreur serveur.");
    }
  });
}

// RESET PASSWORD
export function initResetForm() {
  const resetForm = document.getElementById("reset-form");
  if (!resetForm) return;

  resetForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearError(resetError);
    const newPassword = document.getElementById("reset-password").value.trim();
    const confirmPassword = document.getElementById("confirm-reset-password").value.trim();

    if (newPassword !== confirmPassword) {
      showError(resetError, "Les mots de passe ne correspondent pas.");
      return;
    }

    const hash = window.location.hash;
    const token = new URLSearchParams(hash.split("?")[1]).get("token");

    try {
      const res = await fetch("/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showError(resetError, data.message || "Erreur lors de la réinitialisation.");
        return;
      }
      resetForm.style.display = "none";
      window.location.href = "/#login";
    } catch (err) {
      console.error("Erreur reset password:", err);
      showError(resetError, "Erreur serveur.");
    }
  });
}

// SWITCH ENTRE FORMULAIRES
export function initFormSwitching() {
  const switchToRegister = document.querySelector("#connection-form .switch span");
  const switchToLogin = document.querySelector("#register-form .switch span");
  const switchToForgot = document.querySelector("#connection-form .forgot-password"); 
  // Note: Si votre HTML a changé pour le bouton forgot, adaptez le sélecteur ci-dessus si nécessaire.

  if (switchToRegister) {
    switchToRegister.addEventListener("click", () => {
      window.openForm("register");
      clearError(loginError);
    });
  }

  if (switchToLogin) {
    switchToLogin.addEventListener("click", () => {
      window.openForm("login");
      clearError(registerError);
    });
  }

  // Le handler pour "Forgot Password" est déjà géré dans auth.js initAuth via la classe .forgot-password,
  // mais on le garde ici au cas où vous auriez une structure différente dans le DOM.
  const switchToForgotAlt = document.querySelector("#connection-form .forgot span");
  if (switchToForgotAlt) {
    switchToForgotAlt.addEventListener("click", () => {
      window.openForm("forgot");
      clearError(loginError);
    });
  }
}

// Initialisation globale
export function initFormHandlers() {
  initLoginForm();
  initRegisterForm();
  initForgotForm();
  initResetForm();
  initFormSwitching();
}