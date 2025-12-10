// reservation/steps/step2.js
import { createIconHTML, formatPrice } from '../utils.js';
import { saveToLocalStorage, getFromLocalStorage } from '../storage.js';
import { updateEstimates, fetchData } from '../estimation.js';
import { resetDownstreamSteps, updateNextButtonState, updateCircleCursor } from '../navigation.js';

export async function renderStep2Options(serviceType) {
  const step2Container = document.querySelector('.step-2-container');
  if (!step2Container) return;

  step2Container.innerHTML = '';
  const options = await fetchData(serviceType);

  const ciseauxOption = options.find(opt => opt.name === "Coupe aux ciseaux seulement");
  const otherOptions = options.filter(opt => opt.name !== "Coupe aux ciseaux seulement");

  const sortedOptions = [
    ...otherOptions.filter(opt => opt.price !== null).sort((a, b) => b.price - a.price),
    ...otherOptions.filter(opt => opt.price === null)
  ];

  if (ciseauxOption) {
    sortedOptions.push(ciseauxOption);
  }

  sortedOptions.forEach(option => {
    const iconHTML = createIconHTML(option.icon, option.name);
    const checkbox = document.createElement('div');
    checkbox.className = 'checkbox-container';
    checkbox.dataset.service = option.name;
    checkbox.innerHTML = `
      <div class="left-title">
        <div class="icon">${iconHTML}</div>
        <div class="text-container">
          <h2>${option.name}</h2>
          ${option.price !== null ? `<h1>${formatPrice(option.price)}</h1>` : ''}
          <p>${option.description}</p>
        </div>
      </div>
      <div class="check">
        <svg width="26" height="21" viewBox="0 0 26 21" fill="none">
          <path d="M2 11.912L9.17949 19.0417L25.3333 3" stroke="#FFFCF4" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
    `;

    checkbox.addEventListener('click', () => {
      step2Container.querySelectorAll('.checkbox-container').forEach(c => c.classList.remove('active'));
      checkbox.classList.add('active');
      saveToLocalStorage('service2', checkbox.dataset.service);
      resetDownstreamSteps(2);
      updateNextButtonState(2);
      updateCircleCursor();
      updateEstimates({ forceDuration: true });
    });

    step2Container.appendChild(checkbox);
  });

  const selectedService = getFromLocalStorage('service2');
  if (selectedService) {
    const matchingCheckbox = step2Container.querySelector(`[data-service="${selectedService}"]`);
    if (matchingCheckbox) matchingCheckbox.classList.add('active');
  }
}
