// reservation/steps/step1.js
import { createIconHTML, formatPrice } from '../utils.js';
import { saveToLocalStorage, getFromLocalStorage } from '../storage.js';
import { updateEstimates } from '../estimation.js';
import { resetDownstreamSteps, updateStepView, updateNextButtonState, updateCircleCursor } from '../navigation.js';
import { renderStep2Options } from './step2.js';
let step1RenderNonce = 0;

export async function renderStep1Options() {
  const step1Container = document.querySelector('.step-1-container');
  if (!step1Container) return;

  const nonce = ++step1RenderNonce;
  const types = [
    { label: 'Coupes', mappedType: 'coupe_service' },
    { label: 'Barbes', mappedType: 'coupe_barbe' },
    { label: 'Design', mappedType: 'coupe_design' }
  ];

  const dataList = await Promise.all(
    types.map(async t => {
      const [options, service] = await Promise.all([
        fetchData(t.mappedType),
        fetchData('service', t.label)
      ]);
      return { t, options, service };
    })
  );

  if (nonce !== step1RenderNonce) return;

  const frag = document.createDocumentFragment();
  for (const { t, options, service } of dataList) {
    const priceText = getMinMaxPrice(options);
    const iconHTML = createIconHTML(service?.icon, t.label);
    const checkbox = document.createElement('div');
    checkbox.className = 'checkbox-container';
    checkbox.dataset.service = t.label;
    checkbox.innerHTML = `
      <div class="left-title">
        <div class="icon">${iconHTML}</div>
        <div class="text-container">
          <h2>${t.label}</h2>
          ${priceText ? `<h1>${priceText}</h1>` : ''}
          <p>${service?.description || ''}</p>
        </div>
      </div>
      <div class="check">
        <svg width="26" height="21" viewBox="0 0 26 21" fill="none">
          <path d="M2 11.912L9.17949 19.0417L25.3333 3" stroke="#FFFCF4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
    `;

    checkbox.addEventListener('click', () => {
      step1Container.querySelectorAll('.checkbox-container').forEach(c => c.classList.remove('active'));
      checkbox.classList.add('active');
      saveToLocalStorage('service1', checkbox.dataset.service);
      resetDownstreamSteps(1);
      updateStepView(checkbox.dataset.service);
      renderStep2Options(t.mappedType);
      updateNextButtonState(1);
      updateEstimates({ forceDuration: true });
      updateCircleCursor();
    });

    frag.appendChild(checkbox);
  }

  if (nonce !== step1RenderNonce) return;
  step1Container.replaceChildren(frag);

  const savedService1 = getFromLocalStorage('service1');
  if (savedService1) {
    const matchingCheckbox = step1Container.querySelector(`[data-service="${savedService1}"]`);
    if (matchingCheckbox) {
      matchingCheckbox.classList.add('active');
      updateStepView(savedService1);
    }
  }
}

function getMinMaxPrice(options) {
  if (!options?.length) return '';
  const prices = options.map(opt => Number(opt.price)).filter(p => !isNaN(p));
  if (!prices.length) return '';
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? `${min}€` : `${min}-${max}€`;
}

async function fetchData(type, serviceLabel = null) {
  try {
    const res = await fetch(`/api/prestations-data?type=${type}`);
    const data = await res.json();
    if (serviceLabel) return data.find(item => item.name === serviceLabel);
    return data;
  } catch (err) {
    console.error(`Error fetching ${type}:`, err);
    return serviceLabel ? null : [];
  }
}
