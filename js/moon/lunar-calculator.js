// Lunar geometry computed locally with Astronomy Engine (MIT). No network, no API.
import { Body, GeoVector, Illumination, MakeTime, MoonPhase, Observer, RotationAxis, SearchMoonPhase, SearchRiseSet } from '../../vendor/astronomy.min.js';

const DAY = 86400000;
export const PHASES = [
  { name: 'Lua Nova', text: 'A Lua está entre nós e o Sol, e seu lado claro aponta para longe. Ela continua lá, só descansando no escuro.' },
  { name: 'Lua Crescente', text: 'Um fio de luz do Sol retorna. Repare na parte escura, que brilha de leve: é a luz cinérea, luz do Sol que passou antes pelos nossos mares e nuvens.' },
  { name: 'Quarto Crescente', text: 'Metade da face visível está iluminada. Na linha entre o dia e a noite, as sombras são longas e as crateras parecem mais fundas.' },
  { name: 'Crescente Gibosa', text: 'Mais da metade iluminada, e ainda crescendo. As grandes planícies escuras, que já foram tidas como mares, surgem uma após a outra.' },
  { name: 'Lua Cheia', text: 'O Sol bate de frente na face que vemos. As sombras quase somem, e os raios claros em volta das crateras jovens se destacam.' },
  { name: 'Minguante Gibosa', text: 'A luz começa a recuar. A Lua agora nasce mais tarde a cada noite e se demora no céu da manhã.' },
  { name: 'Quarto Minguante', text: 'É a vez da outra metade ficar na luz. Esta Lua nasce por volta da meia-noite e faz companhia à madrugada.' },
  { name: 'Lua Minguante', text: 'Um último fio de luz antes do amanhecer. Em poucos dias o ciclo se fecha e, em silêncio, recomeça.' },
];

const dot = (a, b) => a.x * b[0] + a.y * b[1] + a.z * b[2];
const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };

/** Unit vectors from the Moon to the Sun and to the Earth, in the Moon-fixed scene frame (+x near side, +y north). */
export function moonGeometry(date) {
  const t = MakeTime(date), axis = RotationAxis(Body.Moon, t);
  const ra = (axis.ra * Math.PI) / 12, w = (axis.spin * Math.PI) / 180;
  const n = [axis.north.x, axis.north.y, axis.north.z];
  const q = [-Math.sin(ra), Math.cos(ra), 0];
  const e = [n[1] * q[2] - n[2] * q[1], n[2] * q[0] - n[0] * q[2], n[0] * q[1] - n[1] * q[0]];
  const prime = q.map((c, i) => c * Math.cos(w) + e[i] * Math.sin(w));
  const east = q.map((c, i) => -c * Math.sin(w) + e[i] * Math.cos(w));
  const moon = GeoVector(Body.Moon, t, false), sun = GeoVector(Body.Sun, t, false);
  const toFrame = (v) => unit([dot(v, prime), dot(v, n), -dot(v, east)]);
  return {
    earth: toFrame({ x: -moon.x, y: -moon.y, z: -moon.z }),
    sun: toFrame({ x: sun.x - moon.x, y: sun.y - moon.y, z: sun.z - moon.z }),
  };
}

/** 0 to 7. A principal phase is named on the local calendar day its exact moment falls in. */
export function phaseIndex(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  const a = MoonPhase(start); let b = MoonPhase(end); if (b < a) b += 360;
  const quarter = Math.ceil(a / 90) * 90;
  if (quarter < b) return ((quarter / 90) % 4) * 2;
  return Math.floor(a / 90) * 2 + 1;
}

export function moonState(date) {
  const index = phaseIndex(date);
  const lastNew = SearchMoonPhase(0, date, -35);
  return {
    date, index, name: PHASES[index].name, text: PHASES[index].text,
    illumination: Illumination(Body.Moon, date).phase_fraction,
    age: lastNew ? (date - lastNew.date) / DAY : null,
    ...moonGeometry(date),
  };
}

export function nextPrincipal(date) {
  return [[180, 'lua cheia'], [0, 'lua nova']]
    .map(([angle, name]) => ({ name, date: SearchMoonPhase(angle, date, 40)?.date }))
    .filter((p) => p.date).sort((a, b) => a.date - b.date)[0];
}

/** Rise and set on the local calendar day of `date`. Either can be null: some days have only one. */
export function riseSet(date, place) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
  const observer = new Observer(place.lat, place.lon, 0);
  const find = (direction) => { const hit = SearchRiseSet(Body.Moon, observer, direction, start, 1.1); return hit && hit.date < end ? hit.date : null; };
  return { rise: find(+1), set: find(-1) };
}
