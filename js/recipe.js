// The player's own pani: six ingredients, a hidden best mix per save, and fame.
export const NAMES = ['Toofan', 'Dil Jale', 'Shahi', 'Bijli', 'Jadui', 'Nawabi'];
export const MIX = [['Imli', 'khatta', '#7a3d1c'], ['Mirchi', 'teekha', '#c4281c'], ['Pudina', 'thanda', '#3f8a34'], ['Gud', 'meetha', '#a8641e'], ['Kala namak', 'namkeen', '#8d6f86'], ['Jeera', 'masaledaar', '#8a6a35']];
export const MAX = 5;
export const newSecret = (r = Math.random) => MIX.map(() => 1 + Math.floor(r() * MAX));
export const taste = (mix, secret) => Math.max(0, Math.min(1, 1 - mix.reduce((a, v, i) => a + Math.abs(v - secret[i]), 0) / 12));
export function hint(mix, secret) { let k = -1, m = 0; mix.forEach((v, i) => { const d = Math.abs(v - secret[i]); if (d > m) { m = d; k = i; } }); if (k < 0) return 'Bilkul perfect! Isme ab kuch mat badalna.'; return `${m > 1 ? MIX[k][1] : `Bas ${MIX[k][1]} thoda sa`} ${mix[k] > secret[k] ? 'zyada' : 'kam'} hai.`; }
export const color = mix => { const t = mix.reduce((a, b) => a + b, 0) || 1, c = [0, 0, 0]; mix.forEach((v, i) => [1, 3, 5].forEach((o, j) => c[j] += parseInt(MIX[i][2].slice(o, o + 2), 16) * v / t)); return '#' + c.map(x => Math.round(x).toString(16).padStart(2, '0')).join(''); };
export const chance = fame => .28 + fame * .004;                 // how often a customer asks for it
export const premium = (t, fame) => t < .5 ? 1 : 1.1 + .4 * fame / 100;
export const fameGain = (t, q) => t < .5 ? -2 : 5 * (t - .3) * q;
export const stage = f => f >= 100 ? 'Poore desh mein mashhoor' : f >= 75 ? 'Poore shehar mein mashhoor' : f >= 50 ? 'Bazaar mein mashhoor' : f >= 25 ? 'Mohalle mein mashhoor' : 'Naya swaad';
