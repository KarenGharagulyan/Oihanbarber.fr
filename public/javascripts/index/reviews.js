// reviews.js
// =============================================
// Carousel des avis et chargement dynamique
// =============================================

// Initialisation du carousel d'avis
export function initReviewsCarousel() {
  const reviewContainer = document.querySelector('.review-card-container');
  const prevArrow = document.querySelector('.review-container .prev-arrow');
  const nextArrow = document.querySelector('.review-container .next-arrow');
  const pointsContainer = document.querySelector('.review-container .point-container');

  if (!reviewContainer || !prevArrow || !nextArrow || !pointsContainer) return;

  let isMobile = window.innerWidth < 1000;
  let cardsPerPage = isMobile ? 1 : 2;
  const maxVisiblePoints = 8;

  let currentPage = 0;
  let totalReviews = 0;
  let totalPages = 0;
  let loadedPages = new Set();
  let isLoading = false;
  let allReviewsCache = new Map();

  // Initialisation
  async function initialize() {
    try {
      const existingCards = Array.from(reviewContainer.querySelectorAll('.review-card'));
      existingCards.forEach((card, index) => {
        if (!card.dataset.globalIndex) {
          card.dataset.globalIndex = card.dataset.index || index;
        }
        const globalIndex = parseInt(card.dataset.globalIndex);
        const reviewData = {
          auteur: card.querySelector('.name h2')?.textContent || 'Anonyme',
          texte: card.querySelector('.comment')?.textContent || '',
          note: card.querySelectorAll('.stars-container svg path[fill-opacity="1"]').length,
          mois_visite: card.querySelector('.name p')?.textContent || '',
          date_text: card.querySelector('.date-container p:last-child')?.textContent || ''
        };
        allReviewsCache.set(globalIndex, reviewData);
        card.dataset.pageIndex = Math.floor(globalIndex / cardsPerPage);
      });

      if (existingCards.length > 0) {
        const maxIndex = Math.max(...existingCards.map(c => parseInt(c.dataset.globalIndex)));
        const pagesInDom = Math.ceil((maxIndex + 1) / cardsPerPage);
        for (let i = 0; i < pagesInDom; i++) loadedPages.add(i);
      }

      try {
        const allResponse = await fetch('/api/avis?limit=1000&offset=0');
        const allAvis = await allResponse.json();
        totalReviews = allAvis.length;
        allAvis.forEach((avis, index) => {
          if (!allReviewsCache.has(index)) allReviewsCache.set(index, avis);
        });
        if (!loadedPages.has(0)) {
          const firstPageAvis = allAvis.slice(0, cardsPerPage);
          firstPageAvis.forEach((avisData, localIndex) => {
            const card = createReviewCard(avisData, localIndex, 0);
            reviewContainer.appendChild(card);
          });
          loadedPages.add(0);
        }
      } catch (error) {
        totalReviews = Math.max(existingCards.length, 4);
        if (!loadedPages.has(0) && totalReviews > 0) {
          for (let i = 0; i < Math.min(cardsPerPage, totalReviews); i++) {
            if (allReviewsCache.has(i)) {
              const card = createReviewCard(allReviewsCache.get(i), i, 0);
              reviewContainer.appendChild(card);
            }
          }
          loadedPages.add(0);
        }
      }

      totalPages = Math.ceil(totalReviews / cardsPerPage);
      createPoints();
      showPage(0);
      updatePointsVisibility();
      updateArrowsState();

    } catch (error) {
      const existingCards = Array.from(reviewContainer.querySelectorAll('.review-card'));
      totalReviews = Math.max(existingCards.length, 4);
      totalPages = Math.ceil(totalReviews / cardsPerPage);
      createPoints();
      showPage(0);
      updatePointsVisibility();
      updateArrowsState();
    }
  }

  // Chargement d'une page
  async function loadPage(pageIndex) {
    if (loadedPages.has(pageIndex) || isLoading || pageIndex >= totalPages || pageIndex < 0) return;
    isLoading = true;

    const offset = pageIndex * cardsPerPage;

    try {
      const response = await fetch(`/api/avis?limit=${cardsPerPage}&offset=${offset}`);
      if (!response.ok) throw new Error('Erreur réseau');
      const avis = await response.json();

      if (!Array.isArray(avis) || avis.length === 0) {
        loadedPages.add(pageIndex);
        return;
      }

      avis.forEach((avisData, localIndex) => {
        const globalIndex = offset + localIndex;
        allReviewsCache.set(globalIndex, avisData);
        let card = reviewContainer.querySelector(`[data-global-index="${globalIndex}"]`);
        if (!card) {
          card = createReviewCard(avisData, globalIndex, pageIndex);
          const allCards = Array.from(reviewContainer.querySelectorAll('.review-card'));
          const insertBefore = allCards.find(c => parseInt(c.dataset.globalIndex) > globalIndex);
          if (insertBefore) reviewContainer.insertBefore(card, insertBefore);
          else reviewContainer.appendChild(card);
        }
      });

      loadedPages.add(pageIndex);

    } catch (error) {
      console.error("Erreur lors du chargement de la page:", error);
    } finally {
      isLoading = false;
    }
  }

  // Création d'une carte d'avis
  function createReviewCard(avis, globalIndex, pageIndex) {
    const card = document.createElement('div');
    card.className = 'review-card';
    card.dataset.globalIndex = globalIndex;
    card.dataset.pageIndex = pageIndex;

    const noteAvis = parseFloat(avis.note || 5);
    const starsHTML = Array(5).fill(0).map((_, i) => {
      const opacity = i < Math.round(noteAvis) ? '1' : '0.25';
      return `<svg width="57" height="53" viewBox="0 0 57 53" fill="none">
        <path d="M28.5 37.8619L13.0744 46.375L17.2425 30.4419L3.5625 19.7756L21.5531 18.4506L28.5 3.3125L35.4469 18.4506L53.4375 19.7756L39.7219 30.4419L43.9256 46.375L28.5 37.8619Z"
              fill="#603AC4"
              fill-opacity="${opacity}"/>
      </svg>`;
    }).join('');

    const dateText = avis.date_text || timeAgo(avis.date_avis);
    const auteur = avis.auteur || 'Anonyme';
    const initiale = auteur.trim().charAt(0).toUpperCase();

    card.innerHTML = `
      <div class="card-header">
        <div class="pdp-circle" title="${escapeHtml(auteur)}"
             style="width:48px;height:48px;border-radius:50%;background:#603AC4;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:25px;">
          ${initiale}
        </div>
        <div class="name">
          <h2>${escapeHtml(auteur)}</h2>
          <p>${escapeHtml(avis.mois_visite || 'Aucun mois.')}</p>
        </div>
      </div>
      <div class="date-container">
        <div class="stars-container">
          ${starsHTML}
        </div>
        <p>${dateText}</p>
      </div>
      <p class="comment">${escapeHtml(avis.texte || '')}</p>
    `;

    return card;
  }

  // Formatage de la date
  function timeAgo(dateString) {
    if (!dateString) return 'il y a un moment';
    const now = new Date();
    const date = new Date(dateString);
    const diffSeconds = Math.floor((now - date) / 1000);
    if (diffSeconds < 60) return `il y a ${diffSeconds} seconde${diffSeconds > 1 ? 's' : ''}`;
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `il y a ${diffMinutes} minute${diffMinutes > 1 ? 's' : ''}`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `il y a ${diffHours} heure${diffHours > 1 ? 's' : ''}`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `il y a ${diffDays} jour${diffDays > 1 ? 's' : ''}`;
    const diffWeeks = Math.floor(diffDays / 7);
    if (diffWeeks < 5) return `il y a ${diffWeeks} semaine${diffWeeks > 1 ? 's' : ''}`;
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths < 12) return `il y a ${diffMonths} mois`;
    const diffYears = Math.floor(diffDays / 365);
    return `il y a ${diffYears} an${diffYears > 1 ? 's' : ''}`;
  }

  // Échappement HTML
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  // Création des points de pagination
  function createPoints() {
    pointsContainer.innerHTML = '';
    for (let i = 0; i < totalPages; i++) {
      const point = document.createElement('div');
      point.classList.add('point');
      point.dataset.page = i;
      if (i === 0) point.classList.add('active');
      point.addEventListener('click', () => navigateToPage(i));
      pointsContainer.appendChild(point);
    }
  }

  // Mise à jour de la visibilité des points
  function updatePointsVisibility() {
    const points = pointsContainer.querySelectorAll('.point');
    if (totalPages <= maxVisiblePoints) {
      points.forEach(p => p.style.display = 'block');
      return;
    }

    const halfWindow = Math.floor(maxVisiblePoints / 2);
    let startIndex, endIndex;

    if (currentPage < halfWindow) {
      startIndex = 0;
      endIndex = maxVisiblePoints;
    } else if (currentPage >= totalPages - halfWindow) {
      startIndex = totalPages - maxVisiblePoints;
      endIndex = totalPages;
    } else {
      startIndex = currentPage - halfWindow;
      endIndex = currentPage + halfWindow;
    }

    points.forEach((point, i) => {
      point.style.display = (i >= startIndex && i < endIndex) ? 'block' : 'none';
    });
  }

  // Navigation vers une page
  async function navigateToPage(pageIndex) {
    if (pageIndex < 0 || pageIndex >= totalPages || pageIndex === currentPage) return;
    if (!loadedPages.has(pageIndex)) await loadPage(pageIndex);
    preloadAdjacentPages(pageIndex);
    currentPage = pageIndex;
    showPage(currentPage);
  }

  // Pré-chargement des pages adjacentes
  function preloadAdjacentPages(pageIndex) {
    const toLoad = [];
    if (pageIndex > 0 && !loadedPages.has(pageIndex - 1)) toLoad.push(loadPage(pageIndex - 1));
    for (let i = 1; i <= 2; i++) {
      const nextPage = pageIndex + i;
      if (nextPage < totalPages && !loadedPages.has(nextPage)) toLoad.push(loadPage(nextPage));
    }
    if (toLoad.length > 0) Promise.all(toLoad);
  }

  // Affichage d'une page
  function showPage(pageIndex) {
    const allCards = reviewContainer.querySelectorAll('.review-card');
    const startIndex = pageIndex * cardsPerPage;
    const endIndex = startIndex + cardsPerPage;

    allCards.forEach((card) => {
      const globalIndex = parseInt(card.dataset.globalIndex);
      if (globalIndex >= startIndex && globalIndex < endIndex) {
        card.classList.add('active');
        card.style.animation = 'fadeIn 0.5s ease-out';
      } else {
        card.classList.remove('active');
        card.style.animation = '';
      }
    });

    const points = pointsContainer.querySelectorAll('.point');
    points.forEach((p, i) => p.classList.toggle('active', i === pageIndex));
    updatePointsVisibility();
    updateArrowsState();
  }

  // Mise à jour de l'état des flèches
  function updateArrowsState() {
    const isFirst = currentPage === 0;
    const isLast = currentPage === totalPages - 1;

    prevArrow.style.opacity = isFirst ? '0.3' : '1';
    prevArrow.style.cursor = isFirst ? 'not-allowed' : 'pointer';
    prevArrow.style.pointerEvents = isFirst ? 'none' : 'auto';

    nextArrow.style.opacity = isLast ? '0.3' : '1';
    nextArrow.style.cursor = isLast ? 'not-allowed' : 'pointer';
    nextArrow.style.pointerEvents = isLast ? 'none' : 'auto';
  }

  // Événements des flèches
  prevArrow.addEventListener('click', () => {
    if (currentPage > 0) navigateToPage(currentPage - 1);
  });

  nextArrow.addEventListener('click', () => {
    if (currentPage < totalPages - 1) navigateToPage(currentPage + 1);
  });

  // Gestion du touch pour mobile
  let touchStartX = 0;
  let touchStartTime = 0;

  reviewContainer.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartTime = Date.now();
  }, { passive: true });

  reviewContainer.addEventListener('touchend', (e) => {
    const touchEndX = e.changedTouches[0].screenX;
    const touchEndTime = Date.now();
    const swipeDistance = touchEndX - touchStartX;
    const swipeTime = touchEndTime - touchStartTime;

    if (Math.abs(swipeDistance) > 50 && swipeTime < 300) {
      if (swipeDistance < 0 && currentPage < totalPages - 1) navigateToPage(currentPage + 1);
      else if (swipeDistance > 0 && currentPage > 0) navigateToPage(currentPage - 1);
    }
  }, { passive: true });

  // Gestion du redimensionnement
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const newIsMobile = window.innerWidth < 1000;
      const newCardsPerPage = newIsMobile ? 1 : 2;

      if (newCardsPerPage !== cardsPerPage) {
        const oldCardsPerPage = cardsPerPage;
        isMobile = newIsMobile;
        cardsPerPage = newCardsPerPage;
        totalPages = Math.ceil(totalReviews / cardsPerPage);
        const firstVisibleIndex = currentPage * oldCardsPerPage;
        currentPage = Math.floor(firstVisibleIndex / cardsPerPage);
        currentPage = Math.max(0, Math.min(currentPage, totalPages - 1));

        const allCards = reviewContainer.querySelectorAll('.review-card');
        allCards.forEach(card => {
          const globalIndex = parseInt(card.dataset.globalIndex);
          card.dataset.pageIndex = Math.floor(globalIndex / cardsPerPage);
        });

        loadedPages.clear();
        allCards.forEach(card => {
          const pageIdx = parseInt(card.dataset.pageIndex);
          loadedPages.add(pageIdx);
        });

        createPoints();
        showPage(currentPage);
        updatePointsVisibility();
        updateArrowsState();
      }
    }, 250);
  });

  // Initialisation
  initialize();
}

// Animation CSS pour le fade-in
export function initReviewsStyle() {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(20px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .review-card { display: none; opacity: 0; }
    .review-card.active { display: block; opacity: 1; }
  `;
  document.head.appendChild(style);
}
