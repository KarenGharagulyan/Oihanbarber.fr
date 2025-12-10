// reservation/storage.js
export function saveToLocalStorage(key, value) {
  try {
    if (value === null || value === undefined) {
      localStorage.removeItem('reservation_' + key);
    } else {
      localStorage.setItem('reservation_' + key, value);
    }
  } catch (e) {
    console.error('Erreur localStorage:', e);
  }
}

export function getFromLocalStorage(key) {
  try {
    return localStorage.getItem('reservation_' + key);
  } catch (e) {
    console.error('Erreur localStorage:', e);
    return null;
  }
}

export function getParam(key) {
    return getFromLocalStorage(key);
}

export function clearReservationStorage() {
  try {
    const keys = Object.keys(localStorage);
    keys.forEach(key => {
      if (key.startsWith('reservation_')) {
        localStorage.removeItem(key);
      }
    });
  } catch (e) {
    console.error('Erreur localStorage:', e);
  }
}
