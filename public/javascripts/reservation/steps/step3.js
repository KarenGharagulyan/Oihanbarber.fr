// reservation/steps/step3.js
import { createIconHTML, formatPrice } from '../utils.js';
import { saveToLocalStorage, getFromLocalStorage } from '../storage.js';
import { resetDownstreamSteps, updateCircleCursor } from '../navigation.js';
import { updateEstimates, fetchData } from '../estimation.js';

export async function initStep3Functionality() {
  const step3Container = document.querySelector('.step-3-container');
  if (!step3Container) return;

  step3Container.innerHTML = '';
  const service1 = getFromLocalStorage('service1');
  const supplements = await fetchData('supplement');

  let barbeServiceIcon = null;
  let designServiceIcon = null;

  if (service1 === "Coupes") {
    const barbeServiceData = await fetchData('service', 'Barbes');
    barbeServiceIcon = barbeServiceData?.icon;
    const designServiceData = await fetchData('service', 'Design');
    designServiceIcon = designServiceData?.icon;
  }

  if (service1 === "Barbes") {
    const rasage = supplements.find(s => s.name === "Rasage de près");
    if (rasage) {
      step3Container.appendChild(createSupplementCheckbox(rasage, 'supplement_rasage_pres', barbeServiceIcon));
    }
  }

  if (service1 === "Coupes") {
    const rattrapage = supplements.find(s => s.name === "Rattrapage ou +2 mois");
    if (rattrapage) {
      step3Container.appendChild(createSupplementCheckbox(rattrapage, 'supplement_lastmeet'));
    }

    const barbeSupplement = supplements.find(s => s.name === "Prestation Barbe") || {
      name: "Prestation Barbe",
      description: "Ajoute taille ou contours de barbe."
    };
    const barbeSelect = await createSelectContainer(
      'coupe_barbe',
      barbeSupplement,
      'supplement_barbe_type',
      'barber',
      barbeServiceIcon
    );
    step3Container.appendChild(barbeSelect);

    const designSupplement = supplements.find(s => s.name === "Prestation Design") || {
      name: "Prestation Design",
      description: "Ajoute un trait ou motif."
    };
    const designSelect = await createSelectContainer(
      'coupe_design',
      designSupplement,
      'supplement_design_type',
      'design',
      designServiceIcon
    );
    step3Container.appendChild(designSelect);
  }

  loadStep3State();
}

function createSupplementCheckbox(data, paramKey, customIcon = null) {
  const checkbox = document.createElement('div');
  checkbox.className = 'checkbox-container';
  if (paramKey === 'supplement_rasage_pres') checkbox.classList.add('rasage-pres');
  const priceText = data.price ? `+${formatPrice(data.price)}` : '';
  const iconToUse = customIcon || data.icon;
  const iconHTML = createIconHTML(iconToUse, data.name);

  checkbox.innerHTML = `
    <div class="left-title">
      <div class="icon">${iconHTML}</div>
      <div class="text-container">
        <h2>${data.name}</h2>
        ${priceText ? `<h1>${priceText}</h1>` : ''}
        <p>${data.description}</p>
      </div>
    </div>
    <div class="check">
      <svg width="26" height="21" viewBox="0 0 26 21" fill="none">
        <path d="M2 11.912L9.17949 19.0417L25.3333 3" stroke="#FFFCF4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
  `;

  checkbox.addEventListener('click', () => {
    checkbox.classList.toggle('active');
    saveToLocalStorage(paramKey, checkbox.classList.contains('active') ? 'true' : null);
    resetDownstreamSteps(3);
    updateEstimates({ forceDuration: true });
  });

  return checkbox;
}

async function createSelectContainer(optionType, supplementData, paramKey, className, customIcon = null) {
  const options = await fetchData(optionType);
  if (!options.length) return document.createElement('div');

  const container = document.createElement('div');
  container.className = `select-container ${className}`;

  const prices = options.map(o => o.price || 0).filter(p => p > 0);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const priceRange = prices.length ? (minPrice === maxPrice ? `+${minPrice}€` : `+${minPrice}-${maxPrice}€`) : '';

  const iconToUse = customIcon || supplementData.icon;
  const headerIconHTML = createIconHTML(iconToUse, supplementData.name);

  container.innerHTML = `
    <div class="select-header">
      <div class="left">
        <div class="icon">${headerIconHTML}</div>
        <div class="name">
          <h2>${supplementData.name}</h2>
          ${priceRange ? `<h1>${priceRange}</h1>` : ''}
          <p>${supplementData.description || ''}</p>
        </div>
      </div>
      <svg width="38" height="22" viewBox="0 0 38 22" fill="none">
        <path d="M17.2322 20.7678C18.2085 21.7441 19.7915 21.7441 20.7678 20.7678L36.6777 4.85787C37.654 3.88156 37.654 2.29864 36.6777 1.32233C35.7014 0.346022 34.1184 0.346021 33.1421 1.32233L19 15.4645L4.85787 1.32233C3.88156 0.346018 2.29864 0.346018 1.32233 1.32233C0.346021 2.29864 0.346021 3.88155 1.32233 4.85786L17.2322 20.7678ZM19 17L16.5 17L16.5 19L19 19L21.5 19L21.5 17L19 17Z" fill="#603AC4"/>
      </svg>
    </div>
    <div class="select-content"></div>
  `;

  const selectContent = container.querySelector('.select-content');
  options.sort((a, b) => (a.price || 0) - (b.price || 0)).forEach(opt => {
    const optionEl = document.createElement('div');
    optionEl.className = 'select-inside-container';
    optionEl.innerHTML = `
      <div class="check">
        <svg width="26" height="21" viewBox="0 0 26 21" fill="none">
          <path d="M2 11.912L9.17949 19.0417L25.3333 3" stroke="#FFFCF4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="name">
        <h2>${opt.name}</h2>
        ${opt.price ? `<h1>+${formatPrice(opt.price)}</h1>` : ''}
        <p>${opt.description || ''}</p>
      </div>
    `;

    optionEl.addEventListener('click', e => {
      e.stopPropagation();
      const wasActive = optionEl.classList.contains('active');
      selectContent.querySelectorAll('.select-inside-container').forEach(o => o.classList.remove('active'));
      if (!wasActive) {
        optionEl.classList.add('active');
        saveToLocalStorage(paramKey, opt.name);
        resetDownstreamSteps(3);
      } else {
        saveToLocalStorage(paramKey, null);
        resetDownstreamSteps(3);
      }
      updateEstimates({ forceDuration: true });
    });

    selectContent.appendChild(optionEl);
  });

  container.querySelector('.select-header').addEventListener('click', () => toggleSelectContainer(container));
  return container;
}

function toggleSelectContainer(container) {
  const step3Container = container.closest('.step-3-container');
  step3Container.querySelectorAll('.select-container').forEach(c => {
    if (c !== container) c.classList.remove('active');
  });
  container.classList.toggle('active');
  if (container.classList.contains('active')) {
    container.scrollIntoView({ behavior: "smooth", block: "end" });
  }
}

function loadStep3State() {
  if (getFromLocalStorage('supplement_lastmeet') === 'true') {
    const checkbox = document.querySelector('.step-3-container .checkbox-container:not(.rasage-pres)');
    if (checkbox) checkbox.classList.add('active');
  }
  if (getFromLocalStorage('supplement_rasage_pres') === 'true') {
    const checkbox = document.querySelector('.step-3-container .checkbox-container.rasage-pres');
    if (checkbox) checkbox.classList.add('active');
  }

  setTimeout(() => {
    const barbeType = getFromLocalStorage('supplement_barbe_type');
    if (barbeType) {
      const options = document.querySelectorAll('.step-3-container .select-container.barber .select-inside-container');
      options.forEach(opt => {
        if (opt.querySelector('h2').textContent.trim() === barbeType) {
          opt.classList.add('active');
        }
      });
    }

    const designType = getFromLocalStorage('supplement_design_type');
    if (designType) {
      const options = document.querySelectorAll('.step-3-container .select-container.design .select-inside-container');
      options.forEach(opt => {
        if (opt.querySelector('h2').textContent.trim() === designType) {
          opt.classList.add('active');
        }
      });
    }

    updateEstimates({ forceDuration: true });
  }, 50);
}
