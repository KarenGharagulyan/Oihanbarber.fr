// reservation/steps/step4.js
import { createIconHTML, formatPrice, formatName } from '../utils.js';
import { saveToLocalStorage, getFromLocalStorage } from '../storage.js';
import { nameMapping } from '../constants.js';
import { resetDownstreamSteps, updateNextButtonState, updateCircleCursor } from '../navigation.js';
import { updateEstimates, fetchData } from '../estimation.js';

export async function initStep4Functionality() {
  const step4Container = document.querySelector('.step-4-container');
  if (!step4Container) return;

  step4Container.innerHTML = '';

  const infoParagraph = document.createElement('p');
  infoParagraph.className = 'step4-info-text';
  infoParagraph.innerHTML = '<small>Les détails que vous ajoutez ici seront sauvegardés pour votre prochaine prestation.</small>';
  step4Container.appendChild(infoParagraph);

  const detailMeta = await fetchData('detail');
  const findDetail = (title) => detailMeta.find(d => d.name === title);

  const categories = [
    {
      title: "Départ du dégradé",
      type: "detail_degrade",
      paramKey: "degrade_level",
      description: findDetail("Départ du dégradé")?.description
    },
    {
      title: "Couleur de cheveux",
      type: "detail_color",
      paramKey: "hair_color",
      description: findDetail("Couleur de cheveux")?.description
    },
    {
      title: "Densité et épaisseur",
      type: "detail_density",
      paramKey: "hair_density",
      description: findDetail("Densité et épaisseur")?.description
    }
  ];

  const mappings = {
    detail_degrade: {
      'Dégradé à blanc': 'À blanc',
      'Dégradé à gris': 'À gris'
    },
    detail_color: {
      'Couleur de cheveux Clair': 'Clair',
      'Couleur de cheveux Foncé': 'Foncé'
    },
    detail_density: {
      'Cheveux Épais et/ou Dense': 'Épais',
      'Cheveux Fins et/ou peu de masse': 'Fins'
    }
  };

  for (const category of categories) {
    const options = await fetchData(category.type);
    if (!options?.length) continue;

    const container = createDetailContainer(category, options, mappings);
    step4Container.appendChild(container);
  }

  loadStep4State();
  updateNextButtonState(4);

  setTimeout(checkStep4Validation, 50);
}

// À coller tout en bas du fichier step4.js
function checkStep4Validation() {
  // Les 3 clés obligatoires
  const requiredKeys = ['degrade_level', 'hair_color', 'hair_density'];
  
  // Vérifie si toutes les clés ont une valeur valide
  const allSelected = requiredKeys.every(key => {
    const val = getFromLocalStorage(key);
    return val && val !== 'null' && val !== '';
  });

  // CIBLAGE DU BOUTON "RIGHT"
  // J'utilise querySelector pour trouver la classe .right (ou l'ID #right selon votre HTML)
  const rightBtn = document.querySelector('.right') || document.getElementById('right');
  
  if (rightBtn) {
    if (!allSelected) {
      // ÉTAT DÉSACTIVÉ
      rightBtn.style.opacity = '0.3';          // Visuellement gris/transparent
      rightBtn.style.pointerEvents = 'none';   // Empêche physiquement le clic
      rightBtn.style.cursor = 'not-allowed';
    } else {
      // ÉTAT ACTIVÉ
      rightBtn.style.opacity = '1';            // Visuellement normal
      rightBtn.style.pointerEvents = 'auto';   // Réactive le clic
      rightBtn.style.cursor = 'pointer';
    }
  }
}

function createDetailContainer(category, options, mappings) {
  const container = document.createElement('div');
  container.className = 'select-container';

  const iconHTML = createIconHTML(options[0]?.icon, category.title);
  container.innerHTML = `
    <div class="select-header">
      <div class="left">
        <div class="icon">${iconHTML}</div>
        <div class="name">
          <div class="title-with-icon">
            <h2>${category.title}</h2>
            <span class="info-icon">?</span>
          </div>
          <p>${category.description || ''}</p>
        </div>
      </div>
      <svg width="38" height="22" viewBox="0 0 38 22" fill="none">
        <path d="M17.2322 20.7678C18.2085 21.7441 19.7915 21.7441 20.7678 20.7678L36.6777 4.85787C37.654 3.88156 37.654 2.29864 36.6777 1.32233C35.7014 0.346022 34.1184 0.346021 33.1421 1.32233L19 15.4645L4.85787 1.32233C3.88156 0.346018 2.29864 0.346018 1.32233 1.32233C0.346021 2.29864 0.346021 3.88155 1.32233 4.85786L17.2322 20.7678ZM19 17L16.5 17L16.5 19L19 19L21.5 19L21.5 17L19 17Z" fill="#603AC4"/>
      </svg>
    </div>
    <div class="select-content"></div>
  `;

  const content = container.querySelector('.select-content');
  
  // 1. Génération des options standards (ex: Clair, Foncé)
  options.forEach(option => {
    const optionEl = document.createElement('div');
    optionEl.className = 'select-inside-container';
    optionEl.innerHTML = `
      <div class="check">
        <svg width="26" height="21" viewBox="0 0 26 21" fill="none">
          <path d="M2 11.912L9.17949 19.0417L25.3333 3" stroke="#FFFCF4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="name">
        <h2>${option.name}</h2>
        ${(option.price && Number(option.price) !== 0) ? `<h1>${formatPrice(option.price)}</h1>` : ''}
        <p>${option.description}</p>
      </div>
    `;

    optionEl.addEventListener('click', e => {
      e.stopPropagation();
      const wasActive = optionEl.classList.contains('active');
      content.querySelectorAll('.select-inside-container').forEach(o => o.classList.remove('active'));
      
      // On retire la classe active du bouton "Je ne sais pas" s'il existe
      const dontKnowBtn = content.querySelector('.dont-know-btn');
      if (dontKnowBtn) dontKnowBtn.classList.remove('active');

      if (!wasActive) {
        // --- CAS : SÉLECTION D'UNE OPTION ---
        optionEl.classList.add('active');
        saveToLocalStorage(category.paramKey, option.name);
        resetDownstreamSteps(4);

        // >>> AJOUT : Passage automatique au suivant <<<
        // 1. Fermer le conteneur actuel
        container.classList.remove('active');

        // 2. Trouver le conteneur suivant
        const nextContainer = container.nextElementSibling;
        
        // 3. Si un conteneur suivant existe et que c'est bien une étape de sélection
        if (nextContainer && nextContainer.classList.contains('select-container')) {
            nextContainer.classList.add('active');
            
            // Scroll doux vers le nouveau conteneur ouvert
            setTimeout(() => {
                nextContainer.scrollIntoView({ behavior: "smooth", block: "center" });
            }, 300);
        }
        // >>> FIN AJOUT <<<

      } else {
        // --- CAS : DÉSÉLECTION ---
        saveToLocalStorage(category.paramKey, null);
        resetDownstreamSteps(4);
      }

      updateNextButtonState(4);
      updateCircleCursor();
      updateEstimates({ forceDuration: true });
      checkStep4Validation();
    });

    content.appendChild(optionEl);
  });

  // 2. AJOUT : Bouton "Je ne sais pas"
  const helpEl = document.createElement('div');
  helpEl.className = 'select-inside-container dont-know-btn'; 
  helpEl.innerHTML = `
      <div class="check" style="display:flex; align-items:center; justify-content:center; border-color: #603AC4;">
        <span style="color: #603AC4; font-weight: bold; font-size: 16px;">?</span>
      </div>
      <div class="name">
        <h2>Je ne sais pas</h2>
        <p>Cliquez ici pour obtenir de l'aide sur ce choix.</p>
      </div>
  `;

  // Événement spécifique pour "Je ne sais pas"
  helpEl.addEventListener('click', (e) => {
    e.stopPropagation(); 
    showInfoOverlay(category.title, category.description);
  });

  content.appendChild(helpEl);

  // Gestion de l'ouverture/fermeture du conteneur principal
  container.querySelector('.select-header').addEventListener('click', () => {
    const step4Container = container.closest('.step-4-container');
    
    // Si on clique sur le header, on ferme les autres pour garder l'effet accordéon
    step4Container.querySelectorAll('.select-container').forEach(c => {
      if (c !== container) c.classList.remove('active');
    });
    
    container.classList.toggle('active');

    if (container.classList.contains('active')) {
      setTimeout(() => {
        container.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }, 300);
    }
  });

  // Gestion du petit icône ? dans le header
  const infoIcon = container.querySelector('.info-icon');
  infoIcon.addEventListener('click', (e) => {
    e.stopPropagation();
    showInfoOverlay(category.title, category.description);
  });

  return container;
}
function showInfoOverlay(title, description) {
  const form = document.getElementById('reservation-form');
  if (!form) return;

  const overlay = document.createElement('div');
  overlay.className = 'info-overlay';

  let contentHTML = `
    <div class="info-overlay-header">
      <h2>${title}</h2>
      <div class="info-overlay-close">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <line x1="18" y1="6" x2="6" y2="18"></line>
          <line x1="6" y1="6" x2="18" y2="18"></line>
        </svg>
      </div>
    </div>
    <div class="info-overlay-content">
      <p>${description || 'Aucune description disponible.'}</p>
  `;

  if (title === "Départ du dégradé") {
    contentHTML += `
      <div class="degrade-images-container">
        <div class="degrade-section">
          <h3>Dégradé à gris</h3>
          <div class="degrade-images">
            <div class="degrade-image-wrapper">
              <img src="/assets/degrade_gris1.png">
              <img src="/assets/degrade_gris2.png">
            </div>
            <p>
              Le départ à Gris commence à 1.5mm ou 3mm.<br>
              <ul>
                <li>La base est gris foncé, jamais couleur peau.</li>
                <li>Le dégradé paraît plus naturel.</li>
                <li>Tu sens toujours un micro-poil quand tu touches.</li>
              </ul>
            </p>
          </div>
        </div>
        <div class="degrade-section">
          <h3>Dégradé à blanc</h3>
          <div class="degrade-images">
            <div class="degrade-image-wrapper">
              <img src="/assets/degrade_blanc1.png">
              <img src="/assets/degrade_blanc2.png">
            </div>
            <p>
              Le départ à Blanc commence toujours à 0mm.<br>
              <ul>
                <li>La base c’est la couleur de la peau.</li>
                <li>Le contraste est fort.</li>
                <li>Quand tu passes la main, tu sens la peau directement.</li>
              </ul>
            </p>
          </div>
        </div>
      </div>
    `;
  }

  contentHTML += `
    </div>
  `;

  overlay.innerHTML = contentHTML;
  form.appendChild(overlay);

  setTimeout(() => overlay.classList.add('active'), 10);

  const closeBtn = overlay.querySelector('.info-overlay-close');
  const closeOverlay = () => {
    overlay.classList.remove('active');
    setTimeout(() => overlay.remove(), 300);
  };

  closeBtn.addEventListener('click', closeOverlay);

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeOverlay();
  });
}

function loadStep4State() {
  const step4Container = document.querySelector('.step-4-container');
  if (!step4Container) return;

  const values = [
    getFromLocalStorage('degrade_level'),
    getFromLocalStorage('hair_color'),
    getFromLocalStorage('hair_density')
  ];

  step4Container.querySelectorAll('.select-container').forEach((container, i) => {
    if (values[i]) {
      const option = [...container.querySelectorAll('.select-inside-container')]
        .find(opt => opt.querySelector('h2').textContent.trim() === values[i]);
      if (option) {
        option.classList.add('active');
      }
    }
  });
}
