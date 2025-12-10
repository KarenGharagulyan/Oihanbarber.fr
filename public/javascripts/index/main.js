import { initAuth } from './auth.js';
import { initUI } from './ui.js';
import { initReviewsCarousel, initReviewsStyle } from './reviews.js';
import { initFormHandlers } from './formHandlers.js'; 

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initUI();
  initReviewsStyle();
  initFormHandlers(); // Ajout
  setTimeout(initReviewsCarousel, 200);

  // Gestion de la vidéo en arrière-plan
  const video = document.getElementById('bgVideo');
  if (video) {
    video.load();
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch(error => {
        const forcePlay = () => {
          video.play();
          document.removeEventListener('click', forcePlay);
          document.removeEventListener('touchstart', forcePlay);
        };
        document.addEventListener('click', forcePlay);
        document.addEventListener('touchstart', forcePlay);
      });
    }
  }
});