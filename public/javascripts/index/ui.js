const waves = document.getElementById("waves");
const soundIcon = document.getElementById("soundIcon");
const video = document.getElementById("bgVideo");

const iconMute = `
  <svg width="20px" height="20px" viewBox="0 0 24 24" fill="none">
    <path fill-rule="evenodd" clip-rule="evenodd" d="M14 3.00001C14 1.07799 11.5532 0.262376 10.4 1.8L6.5 7H4C2.34315 7 1 8.34315 1 10V14C1 15.6569 2.34315 17 4 17H6.49356L10.3878 22.3049C11.5313 23.8627 14 23.0539 14 21.1214V3.00001ZM8.1 8.2L12 3V21.1214L8.10581 15.8165C7.72901 15.3032 7.13031 15 6.49356 15H4C3.44772 15 3 14.5523 3 14V10C3 9.44772 3.44772 9 4 9H6.5C7.12951 9 7.72229 8.70361 8.1 8.2Z" fill="#0F0F0F"/>
    <path d="M21.2929 8.57094C21.6834 8.18041 22.3166 8.18042 22.7071 8.57094C23.0976 8.96146 23.0976 9.59463 22.7071 9.98515L20.7603 11.9319L22.7071 13.8787C23.0976 14.2692 23.0976 14.9024 22.7071 15.2929C22.3166 15.6834 21.6834 15.6834 21.2929 15.2929L19.3461 13.3461L17.3994 15.2929C17.0088 15.6834 16.3757 15.6834 15.9852 15.2929C15.5946 14.9023 15.5946 14.2692 15.9852 13.8787L17.9319 11.9319L15.9852 9.98517C15.5946 9.59464 15.5946 8.96148 15.9852 8.57096C16.3757 8.18043 17.0088 8.18043 17.3994 8.57096L19.3461 10.5177L21.2929 8.57094Z" fill="#0F0F0F"/>
  </svg>
`;

const iconSound = `
  <svg width="20px" height="20px" viewBox="0 0 24 24" fill="none">
    <path fill-rule="evenodd" clip-rule="evenodd" d="M10.4 1.8C11.5532 0.262376 14 1.07799 14 3.00001V21.1214C14 23.0539 11.5313 23.8627 10.3878 22.3049L6.49356 17H4C2.34315 17 1 15.6569 1 14V10C1 8.34315 2.34315 7 4 7H6.5L10.4 1.8ZM12 3L8.1 8.2C7.72229 8.70361 7.12951 9 6.5 9H4C3.44772 9 3 9.44772 3 10V14C3 14.5523 3.44772 15 4 15H6.49356C7.13031 15 7.72901 15.3032 8.10581 15.8165L12 21.1214V3Z" fill="#0F0F0F"/>
    <path d="M16.2137 4.17445C16.1094 3.56451 16.5773 3 17.1961 3C17.6635 3 18.0648 3.328 18.1464 3.78824C18.4242 5.35347 19 8.96465 19 12C19 15.0353 18.4242 18.6465 18.1464 20.2118C18.0648 20.672 17.6635 21 17.1961 21C16.5773 21 16.1094 20.4355 16.2137 19.8256C16.5074 18.1073 17 14.8074 17 12C17 9.19264 16.5074 5.8927 16.2137 4.17445Z" fill="#0F0F0F"/>
    <path d="M21.41 5C20.7346 5 20.2402 5.69397 20.3966 6.35098C20.6758 7.52413 21 9.4379 21 12C21 14.5621 20.6758 16.4759 20.3966 17.649C20.2402 18.306 20.7346 19 21.41 19C21.7716 19 22.0974 18.7944 22.2101 18.4509C22.5034 17.5569 23 15.5233 23 12C23 8.47672 22.5034 6.44306 22.2101 5.54913C22.0974 5.20556 21.7716 5 21.41 5Z" fill="#0F0F0F"/>
  </svg>
`;

export function initSound() {
  if (!waves || !soundIcon || !video) return;

  waves.addEventListener("click", () => {
    waves.classList.toggle("muted");
    if (waves.classList.contains("muted")) {
      soundIcon.innerHTML = iconMute;
      video.muted = true;
    } else {
      soundIcon.innerHTML = iconSound;
      video.muted = false;
      video.volume = 0.3;
    }
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (waves.classList.contains("muted")) return;
        const visibleRatio = entry.intersectionRatio;
        video.volume = 0.3 * visibleRatio;
      });
    },
    { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }
  );
  observer.observe(video);
}

export function animateText(element) {
  const computedStyle = window.getComputedStyle(element);
  const text = element.textContent.trim();
  element.textContent = "";
  element.style.opacity = "1";

  const baseColor = computedStyle.color;
  const baseFont = computedStyle.fontFamily;
  const baseWeight = computedStyle.fontWeight;
  const baseSize = computedStyle.fontSize;
  const baseLetterSpacing = computedStyle.letterSpacing;

  const words = text.split(" ");
  let charIndex = 0;

  words.forEach((word) => {
    const wordSpan = document.createElement("span");
    wordSpan.style.display = "inline-block";
    wordSpan.style.whiteSpace = "nowrap";
    wordSpan.style.marginRight = "0.4em";

    const chars = word.split("");
    chars.forEach((char) => {
      const span = document.createElement("span");
      span.textContent = char;
      span.style.opacity = "0";
      span.style.display = "inline-block";
      span.style.color = baseColor;
      span.style.fontFamily = baseFont;
      span.style.fontWeight = "600";
      span.style.fontSize = baseSize;
      span.style.letterSpacing = baseLetterSpacing;
      span.style.animation = `textReveal 0.5s cubic-bezier(0.16, 1, 0.3, 1) ${
        charIndex * 0.03
      }s forwards`;
      wordSpan.appendChild(span);
      charIndex++;
    });
    element.appendChild(wordSpan);
  });
}

export function initTextAnimations() {
  const titles = document.querySelectorAll("section h1");
  const textObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !entry.target.dataset.animated) {
          animateText(entry.target);
          entry.target.dataset.animated = "true";
        }
      });
    },
    { threshold: 0.5 }
  );
  titles.forEach((title) => textObserver.observe(title));
}

export function hideLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;

  setTimeout(() => {
    loader.style.opacity = "0";
    loader.style.transition = "opacity 0.5s ease";
    setTimeout(() => {
      loader.style.display = "none";
    }, 500);
  }, 500);
}

export function initHamburgerMenu() {
  const hamburger = document.querySelector(".hamburger");
  const nav = document.querySelector("nav");
  const logo = document.querySelector(".logo");

  if (!hamburger || !nav || !logo) return;

  hamburger.addEventListener("click", (e) => {
    nav.classList.toggle("active");
    hamburger.classList.toggle("active");
    logo.style.opacity = nav.classList.contains("active") ? 0 : 1;
    setTimeout(() => {
      logo.src = nav.classList.contains("active")
        ? "./assets/logo_black.png"
        : "./assets/logo_white.png";
      logo.style.opacity = 1;
    }, 50);
    e.stopPropagation();
  });

  document.addEventListener("click", (e) => {
    if (
      nav.classList.contains("active") &&
      !nav.contains(e.target) &&
      !hamburger.contains(e.target)
    ) {
      nav.classList.remove("active");
      hamburger.classList.remove("active");
      logo.src = "./assets/logo_white.png";
    }
  });
}

export function initUI() {
  initSound();
  initTextAnimations();
  hideLoader();
  initHamburgerMenu();
  initScrollAnimations();
  initParallax();
  initSmoothScroll();
  document.body.classList.add("loaded");
}

function initScrollAnimations() {
  const observerOptions = {
    threshold: 0.1,
    rootMargin: "0px 0px -50px 0px",
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
        }
      });
    },
    observerOptions
  );

  const galleryItems = document.querySelectorAll("section.gallery .photo");
  galleryItems.forEach((item, index) => {
    item.classList.add("scale-in", `stagger-${index + 1}`);
    observer.observe(item);
  });

  const galleryText = document.querySelector(
    "section.gallery .text-container"
  );
  if (galleryText) {
    galleryText.classList.add("fade-in-right");
    observer.observe(galleryText);
  }

  const mapDescription = document.querySelector(
    "section.map .description-container"
  );
  if (mapDescription) {
    mapDescription.classList.add("fade-in-left");
    observer.observe(mapDescription);
  }

  const mapContainer = document.querySelector("section.map .map-container");
  if (mapContainer) {
    mapContainer.classList.add("fade-in-right");
    observer.observe(mapContainer);
  }

  const aboutImg = document.querySelector("section.about img");
  if (aboutImg) {
    aboutImg.classList.add("blur-in");
    observer.observe(aboutImg);
  }

  const aboutText = document.querySelector(
    "section.about .text-container p"
  );
  if (aboutText) {
    aboutText.classList.add("fade-in-right");
    observer.observe(aboutText);
  }

  const statContainer = document.querySelector(
    "section.review .stat-container"
  );
  if (statContainer) {
    statContainer.classList.add("fade-in-left");
    observer.observe(statContainer);
  }

  const reviewCards = document.querySelectorAll(".review-card");
  reviewCards.forEach((card, index) => {
    card.classList.add("rotate-in", `stagger-${index + 1}`);
    observer.observe(card);
  });

  const footerSections = document.querySelectorAll(".footer-section");
  footerSections.forEach((section, index) => {
    section.classList.add("animate-on-scroll", `stagger-${index + 1}`);
    observer.observe(section);
  });
}

function initParallax() {
  const videoContainer = document.querySelector("header .video-container");
  if (!videoContainer) return;

  window.addEventListener("scroll", () => {
    const scrolled = window.pageYOffset;
    const parallaxSpeed = 0.5;
    videoContainer.style.transform = `translateY(${scrolled * parallaxSpeed}px)`;
  });
}

function initSmoothScroll() {
  const navLinks = document.querySelectorAll("header nav ul li");
  const footerLinks = document.querySelectorAll(".footer-section ul li a");

  const scrollToSection = (sectionId) => {
    const section = document.querySelector(`section.${sectionId}`);
    if (!section) return;

    const headerHeight = document.querySelector("header nav").offsetHeight;
    const targetPosition = section.offsetTop - headerHeight;

    window.scrollTo({
      top: targetPosition,
      behavior: "smooth",
    });
  };

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      const sectionId = link.id;
      if (sectionId) scrollToSection(sectionId);
    });
  });

  footerLinks.forEach((link) => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (href && href.startsWith("#")) {
        e.preventDefault();
        const sectionId = href.substring(1);
        scrollToSection(sectionId);
      }
    });
  });
}