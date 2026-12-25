import * as storage from './storage.js';

const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
export function reducedMotion() {
  const choice = storage.get('motion');
  return choice === 'reduced' || (choice !== 'full' && motionQuery.matches);
}
export const onMotionPreference = (fn) => motionQuery.addEventListener?.('change', fn);

/** Conservative guess. performance.js lowers the resolution later if frames run slow. */
export function detectQuality(gl) {
  const choice = storage.get('quality');
  if (['high', 'medium', 'low'].includes(choice)) return choice;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4; // Not exposed by Safari.
  const maxTexture = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0;
  if (maxTexture < 4096 || cores <= 2 || memory <= 2) return 'low';
  if (cores < 6 || memory < 4 || maxTexture < 8192) {
    // Recent iPhones report 4 to 6 cores. A 3x screen marks the capable ones.
    return devicePixelRatio >= 3 && cores >= 4 && maxTexture >= 8192 ? 'high' : 'medium';
  }
  return 'high';
}

const SOUTH = /^(Antarctica|Australia)\/|^America\/(Sao_Paulo|Bahia|Fortaleza|Recife|Maceio|Belem|Araguaina|Campo_Grande|Cuiaba|Santarem|Porto_Velho|Manaus|Rio_Branco|Eirunepe|Noronha|Argentina|Buenos_Aires|Cordoba|Santiago|Punta_Arenas|Montevideo|Asuncion|La_Paz|Lima|Guayaquil)|^Africa\/(Johannesburg|Maputo|Harare|Lusaka|Luanda|Windhoek|Gaborone|Maseru|Mbabane|Lubumbashi|Blantyre|Dar_es_Salaam|Nairobi|Kinshasa|Kigali|Bujumbura)|^Pacific\/(Auckland|Chatham|Fiji|Tongatapu|Apia|Tahiti|Noumea|Easter|Rarotonga|Port_Moresby|Guadalcanal|Efate)|^Indian\/(Antananarivo|Mauritius|Reunion|Mayotte|Comoro|Mahe)|^Asia\/(Jakarta|Makassar|Jayapura|Dili)/;
/** The Moon looks upside down from the other half of the world. The time zone tells us which half, no permission needed. */
export function isSouthern() {
  const choice = storage.get('hemisphere');
  if (choice === 'north' || choice === 'south') return choice === 'south';
  const place = storage.get('place');
  if (place) return place.lat < 0;
  try { return SOUTH.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return false; }
}

let hour12;
try { hour12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12; } catch { /* default */ }
export const formatTime = (d) => new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', minute: '2-digit', hour12 }).format(d);
// Portuguese writes weekdays and months in lower case; on their own line they start with a capital.
export const formatDate = (d, options) => { const s = new Intl.DateTimeFormat('pt-BR', options).format(d); return s[0].toUpperCase() + s.slice(1); };
