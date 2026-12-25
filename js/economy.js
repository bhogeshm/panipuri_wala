// Pure rules and numbers. No DOM here, so tests/sim.mjs can run it in Node.
import { LEVELS, PLACES } from './levels.js';
export const DAY_SECONDS = 150;
export const STOCK_RATE = .35;          // ingredients as a share of menu price
export const RENT_RATE = .094;
const WEEK1 = [[120,30],[180,30],[240,40],[300,50],[400,60],[550,70],[1000,80]];
const SHARE = [.09,.10,.12,.14,.16,.18,.21];
const BASE_PRICE = [45, 60, 90, 130, 180];

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function nice(n) {               // round to a believable amount
  const s = n < 1000 ? 10 : n < 10000 ? 100 : n < 100000 ? 500 : n < 1e6 ? 5000 : 50000;
  return Math.max(s, Math.round(n / s) * s);
}
export const puris = lvl => lvl <= 8 ? 3 : lvl <= 30 ? 4 : 5;     // pani puris served one by one per customer
// Early levels need fewer orders to sell the day's stock; full difficulty from level 20.
const ease = lvl => clamp(.72 + (lvl - 2) * .28 / 18, .72, 1);
export const baseOrders = lvl => [0, 0, 0, 7.9, 6, 4.75][puris(lvl)] * ease(lvl);

export function dayPlan(lvl, day) {
  const T = LEVELS[lvl - 1].cost, place = PLACES[day];
  let plates, price;
  if (lvl === 1) [plates, price] = WEEK1[day];
  else {
    price = Math.round(BASE_PRICE[Math.floor((lvl - 1) / 10)] * place.f / 5) * 5;
    plates = Math.round(SHARE[day] * 1.76 * T / price);
  }
  const rev = plates * price;
  const ev = {
    rain: (lvl * 3 + day) % 6 === 0 && lvl > 1 || (lvl === 1 && day === 3),
    cut: day === 5 || (lvl > 12 && day === 2),
    vlogger: day === 4,
    inspector: day === 5 || (lvl > 6 && day === 1),
  };
  return { place, plates, price, rev, rent: nice(rev * RENT_RATE), ev };
}
export const startCash = lvl => lvl === 1 ? 5000 : nice(LEVELS[lvl - 1].cost * .08);
export const upCost = (u, lvl, rank) => nice(LEVELS[lvl - 1].cost * u.pct * (1 + rank * .25));
export const stockCost = (plates, price, trust) =>
  Math.round(plates * price * STOCK_RATE * (trust.papa >= 70 ? .93 : 1));

export function menu(lvl, day) {        // ingredients unlock through the first week
  const d = lvl === 1 ? day : 9;
  return {
    base: ['aloo', 'chana'],
    extra: [...(d >= 1 ? ['meetha'] : []), ...(d >= 2 ? ['onion'] : []), ...(d >= 4 ? ['sev'] : [])],
    pani: ['teekha', 'pudina', 'imli', ...(d >= 4 ? ['hing'] : [])],
  };
}
const pick = (a, r) => a[Math.floor(r() * a.length)];
export function makePuri(lvl, day, r = Math.random) {
  const m = menu(lvl, day), fill = [pick(m.base, r)];
  const extras = [...m.extra].sort(() => r() - .5);
  const n = Math.min(extras.length, lvl < 4 ? (r() < .6 ? 1 : 0) : lvl < 20 ? 1 : 1 + (r() < .5 ? 1 : 0));
  return { fill: fill.concat(extras.slice(0, n)), pani: pick(m.pani, r) };
}
export const patience = (lvl, s, rain) =>
  clamp(26 - lvl * .18, 17, 26) * (1 + .1 * (s.up.lights || 0)) * (s.trust.maa >= 70 ? 1.1 : 1) * (rain ? .85 : 1);
const distracted = s => Object.values(s.trust).some(t => t < 30) ? .85 : 1;
// Target zones on a 0..1 hold meter.
export function zone(kind, lvl, s) {
  const w = (.27 - lvl * .0018 + .045 * (s.up[kind === 'crack' ? 'puri' : 'ladle'] || 0)) * distracted(s);
  const c = kind === 'crack' ? .62 : .72;
  return [c - w / 2, Math.min(.97, c + w / 2)];
}
export function holdScore(v, [a, b]) {
  const c = (a + b) / 2, h = (b - a) / 2, d = Math.abs(v - c);
  return d <= h * .5 ? 1 : d <= h ? .85 : clamp(.7 - (d - h) * 2, 0, .7);
}
export function puriScore(want, made) {
  const miss = want.fill.filter(x => !made.fill.includes(x)).length;
  const extra = made.fill.filter(x => !want.fill.includes(x)).length;
  const f = clamp(1 - .5 * (miss + extra), 0, 1), p = made.pani === want.pani ? 1 : 0;
  return .25 * made.crack + .35 * f + .2 * p + .2 * p * made.pour;
}
export function pay(value, q, combo, s) {
  if (q < .4) return { paid: 0, tip: 0 };
  let t = .17 * clamp((q - .5) * 2, 0, 1) + Math.min(.06, combo * .006);
  if (s.trust.beti >= 70) t += .02;
  return { paid: value, tip: q < .6 ? 0 : Math.round(value * t) };
}
// Regulars (0-100) decide tomorrow's crowd. A forgotten sukha puri costs more than a good one earns.
export const demand = reg => .9 + .2 * reg / 100;
export const loyalty = (q, sukha) => sukha ? (q >= .75 ? 3 : q >= .5 ? 1 : -2) : -6;
export const dirtPerPuri = 3.2;
export const askAmount = (lvl, pct) => nice(LEVELS[lvl - 1].cost * pct);
