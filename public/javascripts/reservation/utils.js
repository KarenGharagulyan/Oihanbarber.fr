// reservation/utils.js
import { nameMapping } from './constants.js';

export function formatPrice(price) {
  if (price === null || price === undefined) return '';
  const num = Number(price);
  return Number.isInteger(num) ? `${num}€` : `${num.toFixed(2)}€`;
}

export function numPrice(p) {
  const n = Number(p);
  return Number.isFinite(n) ? n : 0;
}

export function createIconHTML(icon, alt, size = 40) {
  return icon
    ? `<img src="/icons/${icon}" alt="${alt}" width="${size}" height="${size}">`
    : '<div class="icon-placeholder">...</div>';
}

export function buildStartEnd(reservation) {
  if (!reservation.meet_date || !reservation.meet_hour) {
    console.error('❌ Réservation invalide (date/heure manquante):', reservation);
    return { start: null, end: null };
  }

  let dateStr;
  if (reservation.meet_date instanceof Date) {
    dateStr = reservation.meet_date.toISOString().split('T')[0];
  } else {
    dateStr = String(reservation.meet_date).split('T')[0];
  }

  const timeParts = String(reservation.meet_hour).split(':');
  const hours = parseInt(timeParts[0]) || 0;
  const minutes = parseInt(timeParts[1]) || 0;

  const [year, month, day] = dateStr.split('-').map(Number);
  const start = new Date(year, month - 1, day, hours, minutes, 0, 0);

  if (isNaN(start.getTime())) {
    console.error('❌ Date invalide:', { dateStr, hours, minutes });
    return { start: null, end: null };
  }

  const totalMinutes = parseInt(reservation.total_minutes) || 60;
  const end = new Date(start.getTime() + totalMinutes * 60 * 1000);

  return { start, end };
}

export function formatName(category, key, mappings) {
  if (!key) return 'Non spécifié';
  return mappings[category]?.[key] || (key.charAt ? key.charAt(0).toUpperCase() + key.slice(1) : key);
}

export function toParisDate(dateLike) {
  return new Date(dateLike);
}