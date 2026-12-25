import { LEVELS, CHAPTERS, PLACES, DAYS, ITEMS, UPGRADES } from './levels.js';
import * as E from './economy.js';
import { WHO, ASKS, BUSINESS, TALKS, TRICKS, HINDI, SAY, REPLY, orderLine } from './events.js';
import { Street } from './scene.js';
import * as A from './audio.js';
import * as Rx from './recipe.js';
import { loadPeople, FEMALE, lib } from './people.js';

const $ = i => document.getElementById(i), rs = n => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n)).toLocaleString('en-IN');
const short = n => n >= 1e7 ? '₹' + +(n / 1e7).toFixed(2) + ' crore' : n >= 1e5 ? '₹' + +(n / 1e5).toFixed(2) + ' lakh' : rs(n);
const pick = a => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);
const KEY = 'panipuri-v1', fresh = () => ({ lvl: 1, day: 0, cash: E.startCash(1), won: 0, reg: 50, tut: false, stockPick: 1, carry: 0, boost: 1, pending: [], up: {}, rush: 0, trust: { maa: 60, papa: 60, didi: 60, beti: 60 } });
let S = fresh(); try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
S.secret ??= Rx.newSecret(); S.tastes ??= 3;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

let street, G = null, hold = null, hand = null, paused = false, view = 'title', last = 0;

// ---------- small helpers ----------
function pop(t, good = true) { const s = document.createElement('span'); s.textContent = t; s.className = good ? 'good' : 'bad'; $('pop').replaceChildren(s); setTimeout(() => s.remove(), 1300); }
function trust(k, d) { if (k in S.trust) S.trust[k] = E.clamp(S.trust[k] + d, 0, 100); }
function reg(d) { S.reg = E.clamp(S.reg + d, 0, 100); }
function sheet(html, cls = '') { $('sheet').hidden = false; $('sheet').className = cls; $('page').innerHTML = html; $('sheet').scrollTop = 0; }
const on = (id, f) => $(id)?.addEventListener('click', () => { A.start(); A.sfx.tap(); f(); });
const goal = () => LEVELS[S.lvl - 1];

// ---------- menus ----------
function title() {
  view = 'title'; G = null; hud(false); street.clearPeople(); street.setPlace('market', {}); street.power(true);
  const started = S.won > 0 || S.day > 0 || S.tut;
  sheet(`<h1>Panipuri</h1><p>Run the cart, feed the street, look after your family. Seven days for every dream.</p>
  <div class="menu"><button id="m1">${started ? 'Continue' : 'Start'}<small>Level ${S.lvl}: ${goal().name}</small></button>
  <button id="m2">Rush<small>Lose 3 customers and it ends. Best: ${S.rush} served</small></button>
  <button id="m3">Free cart<small>No timer. Practise your hand</small></button>
  <button id="m4" class="quiet">All 50 levels</button><button id="m5" class="quiet">Help and recipe</button></div>`, 'title');
  on('m1', () => S.day === 0 ? intro() : night()); on('m2', () => begin('rush')); on('m3', () => begin('free')); on('m4', levels); on('m5', () => help(title));
}
function levels() {
  view = 'levels'; sheet(`<h1>50 levels</h1><p>Each level is one week and one dream for the family. Win a level to open the next.</p>` + CHAPTERS.map((c, i) => `<h2>${c}</h2><div class="levels">${LEVELS.slice(i * 10, i * 10 + 10).map(l => `<button data-l="${l.n}" class="${l.n <= S.won ? 'done' : l.n === S.lvl ? 'now' : ''}" ${l.n > S.won + 1 ? 'disabled' : ''}>Level ${l.n}<b>${l.name}</b>${short(l.cost)}</button>`).join('')}</div>`).join('') + `<div class="go"><button id="b1">Back</button></div><p><br><button id="b2" class="quiet">Erase progress</button></p>`);
  on('b1', title); let sure = false; on('b2', () => { if (!sure) { sure = true; $('b2').textContent = 'Tap again to erase everything'; return; } S = fresh(); save(); title(); });
  $('page').querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const l = +b.dataset.l; if (l !== S.lvl) startLevel(l); S.day === 0 ? intro() : night(); });
}
function startLevel(l) { S.lvl = l; S.day = 0; S.cash = E.startCash(l); S.pending = []; S.carry = 0; S.boost = 1; S.stockPick = 1; save(); }
function intro() {
  view = 'intro'; const g = goal();
  sheet(`<h1>${g.name}</h1><p>Level ${g.n} of 50</p><p>${g.story}</p><div class="sum"><div><b>${short(g.cost)}</b>needed by Sunday night</div><div><b>${rs(S.cash)}</b>in your pocket</div><div><b>${E.puris(S.lvl)} puris</b>per plate, plus sukha</div></div><div class="go"><button id="n">Plan Monday</button></div>`);
  on('n', () => night());
}
function help(back) {
  sheet(`<h1>Help</h1><h2>Serving a customer</h2><ol class="recipe"><li><b>Listen:</b> each customer says what they want: aloo or chana, and teekha, medium or meetha.</li><li><b>Plate first:</b> touch the leaf plates to give one.</li><li><b>Take a puri</b> from the basket, then press and hold it. Let go in the green to crack it.</li><li><b>Fill it:</b> touch the aloo or chana bowl, then any extra they asked for.</li><li><b>Pani:</b> press and hold the right matka and let go in the green.</li><li><b>Serve:</b> drag the puri to the customer. Puris go one by one. A wrong one does not count, and they will shout.</li><li><b>Sukhi puri last:</b> crack, fill, no pani. Forget it and that customer will not come again.</li><li><b>Friends</b> come together, each with their own choice. One of them pays at the end.</li></ol>
  <h2>Special customers</h2><p>One special customer comes on most days: a film star, neta ji, a foreign tourist or a couple on a first date. Serve them very well and the reward is big. The tourist asks for teekha, but listen to what comes next.</p>
  <h2>Your own pani</h2><p>Before you open, choose Your own pani and mix six ingredients. The family tells you what is too much or too little. A tasty mix becomes famous, more people ask for it by name, and they pay more for it.</p>
  <h2>Running the cart</h2><ol class="recipe"><li><b>Hygiene:</b> touch the water bowl to clean your hands often. A dirty cart keeps customers away.</li><li><b>Dogs:</b> give a biscuit quickly or the dog climbs on the cart.</li><li><b>UPI:</b> check your own account, not the customer's screenshot.</li><li><b>Family:</b> trust brings real help. Papa gets stock discounts, Maa's customers wait longer, Pinky brings better tips.</li><li><b>Mistake?</b> Touch the basket again to throw the puri away and start fresh.</li></ol>
  <h2>The real recipe, for 30 puris</h2><ol class="recipe"><li><b>Puri:</b> 1 cup fine sooji, 2 tbsp maida, a pinch of salt. Knead stiff with warm water, rest 20 minutes, roll thin, cut 5 cm rounds and fry in hot oil until crisp.</li><li><b>Filling:</b> 3 boiled potatoes, 1 cup boiled kala chana, ½ tsp roasted jeera, ½ tsp chilli powder, ½ tsp black salt, chopped coriander.</li><li><b>Teekha pani:</b> grind 1 cup pudina, ½ cup coriander, 3 green chillies, 1 inch ginger. Mix in 1 litre cold water, 2 tbsp imli pulp, 1½ tsp black salt, 1 tsp roasted jeera, 1 tsp chaat masala and a pinch of hing.</li><li><b>Meetha chutney:</b> simmer ½ cup imli pulp with ¾ cup jaggery, ½ tsp jeera and ½ tsp dry ginger until it coats a spoon.</li></ol>
  <h2>Keys</h2><p>P for plate, Space to take and crack a puri, 1 to 5 for fillings, Q W E R for pani, Enter to serve, H to wash, Tab to change customer.</p><p>People and animals: Microsoft Rocketbox, MIT licence. Voices are computer-made with Kokoro, Apache 2.0 licence.</p><div class="go"><button id="b">Back</button></div>`);
  on('b', back);
}

// ---------- night: money, stock, family, upgrades ----------
function plan() { const p = E.dayPlan(S.lvl, S.day); p.expect = Math.round(p.plates * E.demand(S.reg) * S.boost); return p; }
const OPT = [['Careful', .75], ['Normal', 1], ['Bold', 1.3]];
function stockFor(p, i) { const want = Math.max(0, Math.round(p.expect * OPT[i][1]) - S.carry), unit = E.stockCost(100, p.price, S.trust) / 100, n = Math.min(want, Math.floor(Math.max(0, S.cash) / unit)); return { n, cost: Math.ceil(n * unit), short: n < want }; }
function night(sum) {
  view = 'night'; const p = plan(), g = goal(), left = g.cost - S.cash, k = stockFor(p, S.stockPick), warn = [p.ev.rain && 'Rain is expected, so customers will hurry.', p.ev.vlogger && 'A food vlogger may visit.', p.ev.inspector && 'A food inspector may visit. Keep hygiene high.', p.ev.cut && 'There may be a power cut.'].filter(Boolean).join(' ');
  sheet(`${sum || `<h1>${DAYS[S.day]}</h1>`}
  <div class="sum"><div><b>${rs(S.cash)}</b>in hand</div><div><b>${left > 0 ? short(left) : 'Reached'}</b>${left > 0 ? 'still needed' : 'keep it safe till Sunday'}</div><div><b>${7 - S.day}</b>${S.day === 6 ? 'day left' : 'days left'}</div></div>
  <h2>${DAYS[S.day]} at ${p.place.name.toLowerCase()}</h2><p>About ${p.expect.toLocaleString('en-IN')} plates at ${rs(p.price)} each. Rent and staff ${rs(p.rent)}. ${warn}</p>
  <div class="opts">${OPT.map((o, i) => { const c = stockFor(p, i); return `<button data-s="${i}" class="${i === S.stockPick ? 'on' : ''}">${o[0]}<small>${(c.n + S.carry).toLocaleString('en-IN')} plates</small><small>${rs(c.cost)}</small></button>`; }).join('')}</div>${k.short ? '<p>That is all the stock you can afford today.</p>' : ''}
  ${S.pending.length ? `<h2>Waiting for your answer</h2><div class="rows">${S.pending.map((a, i) => `<div class="row"><span>${WHO[a.who]}<small>${a.text}</small></span><button data-p="${i}" ${a.amt > S.cash ? 'disabled' : ''}>Pay ${rs(a.amt)}</button></div>`).join('')}</div>` : ''}
  <h2>Improve the cart</h2><div class="rows">${UPGRADES.map((u, i) => { const r = S.up[u.id] || 0, c = E.upCost(u, S.lvl, r); return `<div class="row"><span>${u.name}${u.max > 1 ? ` ${r}/${u.max}` : ''}<small>${u.what}</small></span>${r >= u.max ? '<b>Owned</b>' : `<button data-u="${i}" ${c > S.cash ? 'disabled' : ''}>${rs(c)}</button>`}</div>`; }).join('')}</div>
  <h2>Your own pani</h2><div class="rows"><div class="row"><span>${S.recipe ? `${Rx.NAMES[S.recipe.name]} Pani` : 'Create your own recipe'}<small>${S.recipe ? `${Rx.stage(S.recipe.fame)}, fame ${Math.round(S.recipe.fame)} of 100` : 'Mix it, name it, and make it famous'}</small></span><button id="rx">${S.recipe ? 'Improve it' : 'Start mixing'}</button></div></div>
  <h2>Family trust</h2><div class="sum">${Object.entries(S.trust).map(([w, v]) => `<div><b>${Math.round(v)}</b>${WHO[w]}</div>`).join('')}</div>
  <div class="go"><button id="open">Buy stock and open</button><button id="quit" class="quiet">Main menu</button></div>`);
  const re = () => { save(); const y = $('sheet').scrollTop; night(sum); $('sheet').scrollTop = y; };
  $('page').querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.stockPick = +b.dataset.s; re(); });
  $('page').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const a = S.pending.splice(+b.dataset.p, 1)[0]; S.cash -= a.amt; trust(a.who, 6); re(); });
  $('page').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const u = UPGRADES[+b.dataset.u]; S.cash -= E.upCost(u, S.lvl, S.up[u.id] || 0); S.up[u.id] = (S.up[u.id] || 0) + 1; A.sfx.coin(); re(); });
  on('rx', () => lab(sum)); on('open', () => begin('story')); on('quit', title);
}

// ---------- the player's own pani ----------
let mixing = null;
function lab(sum) {
  const m = mixing ??= { mix: S.recipe ? [...S.recipe.mix] : [2, 2, 2, 2, 2, 2], name: S.recipe?.name ?? 0, said: '' }, cost = Math.round(plan().price * 5), col = Rx.color(m.mix);
  sheet(`<h1>Your own pani</h1><p>Mix the masala, taste it with the family, and find the perfect balance. When people love it, they ask for it by name.</p>
  <div class="lab"><div class="matka" style="--w:${col}" aria-hidden="true"><i></i></div><div class="mix">${Rx.MIX.map((x, i) => `<div><b>${x[0]}</b><button data-d="${i},-1" aria-label="Less ${x[0]}" ${m.mix[i] < 1 ? 'disabled' : ''}>−</button><span class="pips" role="img" aria-label="${m.mix[i]} of 5">${Array.from({ length: Rx.MAX }, (_, k) => `<i style="--c:${x[2]}" class="${k < m.mix[i] ? 'f' : ''}"></i>`).join('')}</span><button data-d="${i},1" aria-label="More ${x[0]}" ${m.mix[i] >= Rx.MAX ? 'disabled' : ''}>+</button></div>`).join('')}</div></div>
  <p class="said" role="status">${m.said || 'Taste it to hear what the family thinks.'}</p>
  <h2>Name</h2><div class="opts">${Rx.NAMES.map((n, i) => `<button data-n="${i}" class="${i === m.name ? 'on' : ''}">${n}</button>`).join('')}</div>
  <div class="go"><button id="try" class="quiet" ${S.tastes < 1 || S.cash < cost ? 'disabled' : ''}>Taste for ${rs(cost)}, ${S.tastes} left today</button><button id="keep">Put it on the cart</button></div><p><button id="back" class="quiet">Back</button></p>`);
  const re = () => { const y = $('sheet').scrollTop; lab(sum); $('sheet').scrollTop = y; };
  $('page').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.d.split(',').map(Number); m.mix[i] = E.clamp(m.mix[i] + d, 0, Rx.MAX); m.said = ''; A.start(); A.sfx.drop(); re(); $('page').querySelector(`[data-d="${b.dataset.d}"]`)?.focus(); });
  $('page').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { m.name = +b.dataset.n; re(); });
  on('try', () => { S.tastes--; S.cash -= cost; const t = Rx.taste(m.mix, S.secret); m.said = `${pick(['Maa', 'Papa', 'Didi', 'Pinky'])}: “${t >= .95 ? 'Waah! Kya baat hai! ' : t >= .75 ? 'Bahut achha hai. ' : t >= .5 ? 'Theek hai. ' : 'Arre, ye kya hai! '}${Rx.hint(m.mix, S.secret)}” <b>${Math.round(t * 100)} of 100</b>`; save(); re(); });
  on('keep', () => { const t = Rx.taste(m.mix, S.secret); S.recipe = { name: m.name, mix: [...m.mix], taste: t, fame: S.recipe?.fame || 0 }; mixing = null; save(); A.sfx.coin(); night(sum); }); on('back', () => { mixing = null; night(sum); });
}

// ---------- a working day ----------
function begin(mode) {
  const p = mode === 'story' ? plan() : { place: pick(PLACES), price: 40, plates: 200, expect: 200, rent: 0, ev: {} };
  G = { mode, p, t: E.DAY_SECONDS, el: 0, cust: [null, null, null], act: 0, next: .4, hyg: 100, combo: 0, served: 0, lost: 0, sales: 0, tips: 0, home: 0, sukha: 0, missed: 0, busy: 0, wash: 0, start: S.cash, stock: 1e9, dog: null, dogAt: rnd(38, 60), cutAt: p.ev.cut ? rnd(50, 90) : 1e9, cutEnd: 1e9, party: Math.random() < .6 ? 1 : 2, hold: 0, badge: p.ev.vlogger ? 'vlogger' : p.ev.inspector ? 'inspector' : null, phone: null, calls: [], pay: null, over: false, tut: mode === 'story' && !S.tut ? 0 : -1, boost: 1, tax: 0 };
  if (mode === 'story') { S.tastes = 3; save(); const k = stockFor(p, S.stockPick); S.cash -= k.cost; G.cost = k.cost; G.stock = k.n + S.carry; S.carry = 0; schedule(); }
  G.lvl = mode === 'story' ? S.lvl : mode === 'free' ? 5 : 1; G.day = mode === 'story' ? S.day : 6;
  view = 'play'; paused = false; hand = hold = null; street.toss(); street.clearPeople(); street.setPlace(p.place.id, { rain: p.ev.rain }); street.power(true);
  $('sheet').hidden = true; hud(true); dock(); cards(); stats(); A.start(); if (mode === 'rush' || G.day === 0 || Math.random() < .7) hero('hero_start', 'hero_start2', 'hero_start3');
}
function schedule() {
  const L = S.lvl, d = S.day, n = L * 7 + d, amt = E.askAmount(L, .03), home = amt <= 60000;
  if ([0, 1, 3, 4, 5].includes(d)) { const a = home ? ASKS[(n * 3) % ASKS.length] : BUSINESS[n % BUSINESS.length]; G.calls.push({ at: d === 0 && L === 1 ? 75 : rnd(28, 50), who: a[0], kind: a[1], text: a[2], id: a.id, amt, ask: true }); }
  if (d % 3 === 2) { const a = TRICKS[n % TRICKS.length]; G.calls.push({ at: rnd(80, 115), who: a[0], kind: a[1], text: a[2], id: a.id, yes: a[3], amt: E.askAmount(L, .025), trick: true }); }
  else { const a = TALKS[n % TALKS.length]; G.calls.push({ at: rnd(95, 120), who: a[0], kind: a[1], text: a[2], id: a.id, yes: a[3], talk: true }); }
}
function hud(v) { for (const i of ['bar', 'labels', 'stats']) $(i).hidden = !v; for (const i of ['meter', 'hint', 'phone', 'payment', 'dogbtn']) $(i).hidden = true; $('cards').innerHTML = ''; cut(); filmGap = 0; A.ring(false); A.pour(false); A.hush(); A.hush('call'); requestAnimationFrame(resize); }
// Names float on the real objects. You touch the objects themselves.
let marks = [];
const own = () => S.recipe && G.tut < 0 && G.mode !== 'rush', openNow = () => { const m = E.menu(G.lvl, G.day); return [...m.base, ...m.extra, ...m.pani, ...(own() ? ['special'] : [])]; };
function ownLook() { if (S.recipe) { ITEMS.special.name = Rx.NAMES[S.recipe.name]; ITEMS.special.color = Rx.color(S.recipe.mix); } }
function dock() {
  ownLook(); const open = openNow(); street.lock(open);
  $('labels').innerHTML = [...open, 'puri', 'plate', 'wash', 'held', 'person'].map(i => `<span data-i="${i}" class="${i === 'held' || i === 'person' ? 'ringed' : ''}"><b>${ITEMS[i]?.name || { puri: 'Puri', plate: 'Plates', wash: 'Wash' }[i] || ''}</b></span>`).join('');
  marks = [...$('labels').children].map(el => ({ el, i: el.dataset.i }));
}
function place() { for (const { el, i } of marks) { let v; if (i === 'held') v = street.held.position; else if (i === 'person') { const p = street.people[G.act]; if (!p) continue; v = p.g.position.clone(); v.y = 1.35; } else { v = street.pos[i].clone(); const heap = i === 'puri' && street.tall; v.y = heap ? 1.22 : ITEMS[i]?.pani ? 1.06 : i === 'puri' ? 1.02 : .97; v.z += heap ? .2 : ITEMS[i]?.pani ? .15 : i === 'puri' ? .33 : .15; } let [x, y] = street.project(v); y = Math.min(y, street.h - 44); el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; if (i === 'held' || i === 'person') el.style.visibility = el.classList.contains('next') ? 'visible' : 'hidden'; } }

// ---------- film moments: score, black bars, push-in on the speaker ----------
let filmT = 0, filmGap = 0;
function film(text, mood = 'hero', slot = -1) { if (view !== 'play' || G?.tut >= 0) return; const f = $('film'); f.hidden = true; void f.offsetWidth; f.className = mood; f.firstElementChild.textContent = text; f.hidden = false; filmT = Math.max(2.6, text.length * .068); filmGap = 7; A.sting(mood); const p = street.people[slot]; street.film = p && !hand ? { x: [-.82, 0, .82][slot] } : null; }
function cut() { filmT = 0; $('film').hidden = true; if (street) street.film = null; }
const drama = () => G && G.tut < 0 && filmGap <= 0 && !G.phone && !G.pay;
function filmSay(slot, id, mood) { say(slot, id); const c = G?.cust[slot]; if (c && drama()) film(c.say, mood, slot); }

// ---------- customers talk ----------
function say(slot, id, text) {   // ids that start with sp_ are a special customer's own voice
  const c = G?.cust[slot], p = street.people[slot]; if (!c || !p) return; const f = FEMALE.has(p.name), g = f ? 'f_' : 'm_'; c.rate ??= rnd(.95, 1.07);
  c.say = text || (f && SAY[id + '_f']) || SAY[id]; c.sayT = Math.max(2.6, c.say.length * .075); cards(); A.speak(id.startsWith('sp_') ? id : g + id, { rate: c.rate, start: d => p.talk(d) });
}
function order(slot) {
  const c = G.cust[slot], w = c.want, p = street.people[slot], f = FEMALE.has(p.name) ? 'f_' : 'm_', o = { rate: c.rate, start: d => p.talk(d) }, line = orderLine(w, ITEMS.special.name); if (c.sp && c.sp !== 'boy' && c.sp !== 'girl') return;
  if (w.pani === 'special') { say(slot, 'o2_' + w.fill[0], line); A.speak(f + 'n_' + S.recipe.name, o); } else say(slot, `o_${w.fill[0]}_${w.pani}`, line); for (const x of w.fill.slice(1)) A.speak(f + 'x_' + x, o); c.sayT += 1.5;
}
// Sarcasm. Never in the tutorial, and with a gap so it stays funny.
function taunt(slot, ids, chance = 1) { const c = G?.cust[slot]; if (!c || c.sp || G.tut >= 0 || G.tauntT > 0 || filmT > 0 || Math.random() > chance) return false; const left = ids.filter(x => x !== G.lastT), id = pick(left.length ? left : ids); G.lastT = id; G.tauntT = 7; say(slot, id); setTimeout(() => A.tss(), c.sayT * 700); return true; }
function hero(...ids) { const id = pick(ids); film(SAY[id]); A.speak(id); }

// ---------- special customers ----------
const SP = { star: { mul: 1.4, who: ['arjun', 'imran'], news: 'A film star is here!' }, neta: { mul: 1.3, who: ['uncle'], news: 'Neta ji is here with bodyguards' }, tour: { mul: 1, who: ['vikas', 'rahul'], news: 'A foreign tourist is here' }, couple: { mul: 1.1, news: 'A couple on their first date' } }, KINDS = ['tour', 'couple', 'star', 'neta'];
function vip(free, k) {
  const v = SP[k]; pop(v.news); G.specials = (G.specials || 0) + 1;
  if (k === 'couple') { const grp = { left: 2, size: 2, paid: 0, tip: 0, date: true, qs: [] }; newCustomer(free[0], grp, 'boy', 'arjun'); newCustomer(free[1], grp, 'girl', 'kavya'); say(free[0], 'sp_boy_in'); film(SAY.sp_boy_in, 'love', free[0]); setTimeout(() => G?.cust[free[1]]?.sp === 'girl' && say(free[1], 'sp_girl_in'), 2600); setTimeout(() => free.slice(0, 2).forEach(i => G?.cust[i]?.grp === grp && G.cust[i].st === 'eat' && order(i)), 5200); return; }
  newCustomer(free[0], null, k, pick(v.who)); say(free[0], `sp_${k}_in`); film(SAY[`sp_${k}_in`], 'hero', free[0]);
}
function arrive(free, tut) {              // alone, or two or three friends together
  const size = tut ? 1 : Math.min(free.length, G.party); G.party = Math.random() < .55 ? 1 : Math.random() < .7 ? 2 : 3; G.hold = 0; const grp = size > 1 ? { left: size, size, paid: 0, tip: 0 } : null;
  for (let i = 0; i < size; i++) newCustomer(free[i], grp); if (grp) say(free[0], size === 3 ? 'three' : 'two'); for (let i = 0; i < size; i++) setTimeout(() => G?.cust[free[i]]?.fresh && (G.cust[free[i]].fresh = false, !tut && !i && Math.random() < .35 && filmSay(free[i], pick(['entry1', 'entry2', 'entry3']), 'hero'), order(free[i]), S.recipe && G.cust[free[i]].want.pani === 'special' && S.recipe.fame >= 25 && Math.random() < .3 && say(free[i], pick(['fam1', 'fam2']))), grp ? 1300 + i * 500 : 500);
}
function newCustomer(slot, grp, sp, who) {
  const L = G.lvl, first = G.tut === 0 && !G.served && G.cust.every(c => !c), badge = !grp && !sp && G.badge && G.el > 40 ? G.badge : null; if (badge) G.badge = null;
  const want = first ? { fill: ['aloo'], pani: 'teekha' } : E.makePuri(L, G.day); if (sp === 'tour') want.pani = 'teekha'; else if (!first && own() && Math.random() < Rx.chance(S.recipe.fame)) want.pani = 'special';
  const per = G.p.expect / E.baseOrders(L) * (1 + .06 * (S.up.helper || 0)), two = !grp && !first && !badge && !sp && G.served > 0 && Math.random() < .12 ? 2 : 1;
  const plates = Math.round((sp ? SP[sp]?.mul || 1.1 : 1) * two * (G.mode === 'story' ? Math.max(1, Math.round(per * rnd(.8, 1.2))) : Math.round(rnd(1, 4)))), max = E.patience(L, S, G.p.ev.rain) * 1.15 * (G.mode === 'rush' ? Math.max(.45, 1 - G.served * .02) : 1) * (grp ? 1.35 : sp ? 1.3 : 1);
  G.cust[slot] = { want, plates, n: E.puris(L) * two, half: two > 1 ? E.puris(L) : 0, done: 0, miss: 0, qs: [], pat: max, max, st: 'eat', badge, sp, first, grp, plate: false, fresh: !sp }; street.addPerson(slot, badge, sp, who);
  if (badge) pop(badge === 'vlogger' ? 'A food vlogger is here' : 'Food inspector is here'); if (badge && badge !== 'vlogger') setTimeout(() => G && hero('hero_insp'), 1500);
  if (!G.cust[G.act] || G.cust[G.act].st === 'wait') G.act = slot; cards();
}
function cards() {
  $('cards').innerHTML = G.cust.map((c, i) => { if (!c) return '<div class="card empty"></div>'; const easy = G.lvl < 3 || G.mode !== 'story', w = c.want;
    const body = c.sayT > 0 ? `<q>${c.say}</q>` : c.st === 'wait' ? '<strong>Waiting for friends</strong>' : c.st === 'pay' ? '<strong>Paying</strong>' : c.st === 'sukha' ? `<strong>${easy ? 'Bhaiya, sukhi puri?' : 'Still waiting…'}</strong>${easy ? 'Aloo or chana, no pani' : 'Did you forget something?'}`
      : `${c.sp ? `<small class="vip">${{ star: 'Film star', neta: 'Neta ji', tour: 'Tourist', boy: 'First date', girl: 'First date' }[c.sp]}</small>` : ''}<strong>${c.plate ? `Puri ${c.done + 1} of ${c.n}` : 'Give a plate'} <em>${rs(c.plates * G.p.price)}</em></strong><ul>${[...w.fill, w.pani].map(x => `<li style="--c:${ITEMS[x].color}">${ITEMS[x].name}</li>`).join('')}</ul>`;
    return `<button class="card ${i === G.act ? 'on' : ''}" data-c="${i}">${body}<span class="pat"><u></u></span></button>`; }).join('');
  $('cards').querySelectorAll('[data-c]').forEach(b => b.onclick = () => choose(+b.dataset.c));
}
function choose(i) { if (G?.cust[i] && !G.pay) { G.act = i; cards(); } }
function stats() { $('hyg').style.width = G.hyg + '%'; $('hyg').className = G.hyg < 40 ? 'low' : ''; $('reg').style.width = S.reg + '%'; $('reg').className = S.reg < 30 ? 'low' : ''; $('stock').textContent = G.stock > 1e8 ? '' : `Stock ${Math.round(G.stock).toLocaleString('en-IN')}`; }

// ---------- hands ----------
const free = () => G && view === 'play' && !paused && G.busy <= 0 && G.wash <= 0 && !G.pay;
function down(i) {
  if (!free() || hold) return; const c = G.cust[G.act]; if (ITEMS[i] && !openNow().includes(i)) return pop('Not on the menu yet', false);
  if (i === 'wash') { if (hand) { hand = null; street.toss(); } G.wash = 1.5; A.sfx.wash(); pop('Washing hands'); return; }
  if (i === 'plate') { if (!c || c.st !== 'eat') return; if (c.plate) return pop('They already have a plate'); c.plate = true; street.givePlate(G.act); A.sfx.drop(); cards(); return; }
  if (i === 'puri') { if (hand) { if (!hand.open) return; hand = null; street.toss(); pop('Thrown away', false); return; } street.newPuri(); A.sfx.drop(); hand = { fill: [], pani: null, crack: 0, pour: 0, open: false }; return; }
  if (i === 'held') { if (!hand || hand.open) return; hold = { k: 'crack', v: 0, z: E.zone('crack', G.lvl, S) }; return meter(); }
  if (!hand) return pop('Take a puri first', false); if (!hand.open) return pop('Press the puri to crack it', false);
  if (ITEMS[i].pani) { if (!hand.fill.length) return pop('Filling goes in before pani', false); if (hand.pani) return pop('It already has pani', false); if (c?.st === 'sukha') pop('Sukhi means no pani', false); hold = { k: 'pour', id: i, v: 0, z: E.zone('pour', G.lvl, S) }; A.pour(true); return meter(); }
  if (hand.pani) return pop('Too late, pani is in', false); if (hand.fill.includes(i)) return;
  if (!['aloo', 'chana'].includes(i) && !hand.fill.some(x => x === 'aloo' || x === 'chana')) return pop('Aloo or chana goes in first', false);
  if (hand.fill.includes('meetha')) return pop('Chutney goes in after the filling', false);
  hand.fill.push(i); street.addFill(i); A.sfx.drop();
}
function up() {
  if (!hold) return; const h = hold, s = E.holdScore(h.v, h.z); hold = null; $('meter').hidden = true;
  if (h.k === 'crack') { if (h.v < .12) { street.press(0); return pop('Press and hold', false); } hand.crack = s; hand.open = true; street.crack(false); A.sfx.crack(); if (s === 1) pop('Perfect crack'); }
  else { A.pour(false); street.pour(null); if (h.v < .12) { street.water.visible = false; return; } hand.pani = h.id; hand.pour = s; hand.over = h.v >= 1; if (s === 1) pop('Perfect dip'); }
}
function meter() { const [a, b] = hold.z, w = b - a; $('meter').hidden = false; Object.assign($('mzone').style, { left: a * 100 + '%', width: w * 100 + '%' }); Object.assign($('mbest').style, { left: (a + w * .25) * 100 + '%', width: w * 50 + '%' }); }
function spBad(slot, wrong) { const k = G.cust[slot].sp, id = `sp_${k}_bad`; say(slot, id, `${SAY[id]} ${SAY['no_' + wrong].split('! ').slice(1).join('! ')}`); if (drama()) film(SAY[id], 'rage', slot); }
function serve(slot = G.act) {
  const c = G.cust[slot]; const back = t => { street.dropHeld(); if (t) pop(t, false); }; if (!hand?.open || !hand.fill.length) return back('Fill the puri first'); if (!c || !['eat', 'sukha'].includes(c.st)) return back(); G.act = slot;
  if (c.st === 'eat' && !c.plate) { back(); return taunt(slot, ['sp1'], .6) || say(slot, 'plate'); }
  if (c.st === 'eat' && !hand.pani) return back('It needs pani');
  const dirty = G.hyg < 40, h = hand, base = c.want.fill[0], other = base === 'aloo' ? 'chana' : 'aloo'; G.hyg = Math.max(0, G.hyg - E.dirtPerPuri); hand = null;
  if (c.st === 'sukha') { const ok = !h.pani; street.serve(slot, ok); A.sfx.eat(); if (ok) { if (!c.sp && Math.random() < .6) filmSay(slot, 'bye1', 'love'); G.sukha++; pop('Sukhi puri! Happy customer'); } else pop('That was not sukhi', false); return bill(slot, ok); }
  const wrong = !h.fill.includes(base) || h.fill.includes(other) ? base : h.pani !== c.want.pani ? c.want.pani : null;
  if (wrong) { const mad = c.miss > 0 || Math.random() < .3; c.miss++; G.combo = 0; if (!c.first) c.pat = Math.max(2, c.pat - c.max * .15); street.toss(); street.mood(slot, -1); A.sfx.bad(); stats(); if (c.sp) return spBad(slot, wrong); if (!mad && taunt(slot, [...(wrong === 'teekha' ? ['st1', 'st1'] : []), 'sx1', 'sx2', 'sx3', 'sx4'], .7)) { const c2 = c; setTimeout(() => G?.cust[slot] === c2 && c2.st === 'eat' && say(slot, 'no_' + wrong), 2600); return; }
    say(slot, 'no_' + wrong); if (mad && drama()) filmSay(slot, pick(['rage2', 'rage3', 'rage4', wrong === 'teekha' ? 'rage1' : 'rage2', ...(ITEMS[wrong].pani ? ['rage5'] : [])]), 'rage'); return; }
  const q = E.clamp(E.puriScore(c.want, h) - (dirty ? .2 : 0) - (c.want.pani === 'special' && S.recipe.taste < .5 ? .25 : 0), 0, 1); c.qs.push(q); c.done++; street.serve(slot, q >= .6); A.sfx.eat(); G.combo = q >= .8 ? G.combo + 1 : 0;
  pop(q >= .93 ? 'Ekdum mast!' : q >= .75 ? 'Badhiya' : q >= .5 ? 'Theek hai' : 'Not great', q >= .5); c.pat = Math.min(c.max, c.pat + c.max * .5); if (c.grp) for (const f of G.cust) if (f && f !== c && f.grp === c.grp && f.st === 'eat') f.pat = Math.min(f.max, f.pat + f.max * .2);   // friends chat while they wait
  if (c.done >= c.n) { c.st = 'sukha'; c.pat = c.max2 = c.first ? 99 : 12; if (G.lvl < 3 || G.mode !== 'story') setTimeout(() => G?.cust[slot]?.st === 'sukha' && say(slot, 'sukha'), 900); }
  else if (c.sp === 'tour' && !c.hot) { c.hot = true; c.want = { ...c.want, pani: 'imli' }; street.mood(slot, -1); setTimeout(() => { if (G?.cust[slot] !== c) return; say(slot, 'sp_tour_fire'); film(SAY.sp_tour_fire, 'rage', slot); }, 700); setTimeout(() => G?.cust[slot] === c && c.st === 'eat' && say(slot, 'sp_tour_sweet'), 4300); }
  else { if (c.done === c.half) { c.plate = false; street.takePlate(slot); pop('Second plate!'); } if (dirty) taunt(slot, ['sd1', 'sd2'], .7) || say(slot, 'dirty'); else if (h.over && taunt(slot, ['sq1'])) ; else if (q < .72 && taunt(slot, ['sq2', 'sg1'], .8)) ; else if (G.combo && G.combo % 6 === 0) hero('hero_combo', 'hero_combo2', 'hero_combo3'); else if (!c.sp && q >= .85 && Math.random() < .5) setTimeout(() => { if (G?.cust[slot]?.st !== 'eat') return; if (drama()) filmSay(slot, c.grp && Math.random() < .4 ? 'friends1' : 'film' + (1 + Math.floor(Math.random() * 8)), 'love'); else say(slot, pick(['wah1', 'wah2'])); }, 1200); }
  cards(); stats();
}

// ---------- payment ----------
function bill(slot, sukha) {
  const c = G.cust[slot], q = E.clamp(c.qs.reduce((a, b) => a + b, 0) / c.qs.length - c.miss * .06, 0, 1); c.st = c.grp ? 'wait' : 'pay'; const plates = Math.min(c.plates, Math.max(0, G.stock)); G.stock -= plates; const val = plates * G.p.price, r = E.pay(val, q, G.combo, S); if (!sukha) r.tip = 0;
  if (G.mode !== 'rush') { reg(E.loyalty(q, sukha)); if (!sukha) { G.missed++; filmSay(slot, pick(['nosukha', 'filmsukha']), 'rage'); } }
  if (c.badge === 'vlogger') { G.boost = q >= .8 && sukha ? 1.15 : q < .55 ? .88 : 1; setTimeout(() => pop(G.boost > 1 ? 'Great review! Bigger crowd tomorrow' : G.boost < 1 ? 'Bad review online' : 'An average review', G.boost >= 1), 1400); }
  if (c.badge === 'inspector') { const bad = G.hyg < 50; if (bad) { G.tax = E.askAmount(S.lvl, .02); S.cash -= G.tax; } setTimeout(() => pop(bad ? `Hygiene fine ${rs(G.tax)}` : 'Inspector: very clean cart', !bad), 1400); }
  if (c.want.pani === 'special' || c.own) { const X = S.recipe, was = X.fame; r.paid = Math.round(r.paid * Rx.premium(X.taste, X.fame)); X.fame = E.clamp(X.fame + Rx.fameGain(X.taste, q) * (c.sp === 'star' || c.badge === 'vlogger' ? 3 : 1), 0, 100); const m = [25, 50, 75, 100].find(v => was < v && X.fame >= v); if (m) { X.top = m; setTimeout(() => { if (G) film(`${Rx.NAMES[X.name]} Pani: ${Rx.stage(m)}!`, 'hero'); }, 2600); } }
  const happy = q >= .78 && sukha;
  if (c.sp === 'star') { if (G.mode === 'story') reg(happy ? 10 : -6); if (happy) { G.boost = Math.max(G.boost, 1.2); r.tip += Math.round(r.paid * .5); } const id = happy ? 'sp_star_ok' : 'sp_star_sad'; say(slot, id); film(SAY[id], happy ? 'hero' : 'rage', slot); setTimeout(() => pop(happy ? 'Star selfie! Bigger crowd tomorrow' : 'The star was not impressed', happy), 1800); }
  if (c.sp === 'tour') { if (happy) { r.tip += Math.round(r.paid * .4); say(slot, 'sp_tour_ok'); film(SAY.sp_tour_ok, 'love', slot); } }
  if (c.sp === 'neta') return netaBill(slot, r, q);
  const g = c.grp; if (g) { g.qs?.push(happy); g.paid += r.paid; g.tip += r.tip; g.left--; const n = G.cust.findIndex(x => x?.grp === g && x.st !== 'wait'); if (n >= 0) G.act = n; cards(); stats(); if (!g.left) collect(g); return; }
  take([slot], r.paid, r.tip, c.first);
}
function netaBill(slot, r, q) {           // he would rather not pay
  cards(); stats(); say(slot, 'sp_neta_bill'); if (G.pay) { setTimeout(() => G && settle([slot], r.paid, 0), 900); return; }
  G.pay = { slot }; const el = $('payment'); el.hidden = false; el.innerHTML = `<h3>Neta ji</h3><p>“${SAY.sp_neta_bill}”<br>The bill is ${rs(r.paid)}.</p><button id="netayes">Sahab, paise toh dene padenge</button><button id="netano" class="quiet">Aap se paise kaise lein</button>`;
  const end = (id, mood, p, d, t) => { el.hidden = true; if (!G) return; G.pay = null; if (G.mode === 'story') reg(d); say(slot, id); film(SAY[id], mood, slot); setTimeout(() => G && pop(t, d > 0), 1500); setTimeout(() => G?.cust[slot] && settle([slot], p, 0), 2600); };
  $('netayes').onclick = () => q >= .75 ? end('sp_neta_pay', 'hero', r.paid * 2, 3, 'He respects your courage') : end('sp_neta_no', 'rage', 0, -4, 'The puris were not good enough'); $('netano').onclick = () => end('sp_neta_ok', 'hero', 0, 8, 'He praises your cart in his speech');
}
const friends = g => G.cust.flatMap((x, i) => x?.grp === g ? [i] : []);
function collect(g) { const s = friends(g).filter(i => G.cust[i].st === 'wait'); s.forEach(i => G.cust[i].st = 'pay'); if (g.date && s.length) { const ok = g.qs.length > 1 && g.qs.every(Boolean), b = s.find(i => G.cust[i].sp === (ok ? 'boy' : 'girl')) ?? s[0], id = ok ? 'sp_boy_ok' : 'sp_girl_bad'; if (ok) { g.tip += Math.round(g.paid * .25); if (G.mode === 'story') reg(5); } say(b, id); film(SAY[id], ok ? 'love' : 'rage', b); } if (s.length) take(s, g.paid, g.tip); }   // one friend pays for everyone
function take(slots, val, tip, first) {
  const r = { paid: val, tip }, slot = slots, ask = !first && !G.pay && val > 0 && Math.random() < .35; cards(); stats();
  if (!ask) { setTimeout(() => G && settle(slot, r.paid, r.tip), 900); return; }
  const cash = val < 4000 && Math.random() < .5; G.pay = { slot }; const el = $('payment'); el.hidden = false; const done = (p, t, m, ok) => { el.hidden = true; if (!G) return; G.pay = null; if (m) pop(m, ok); settle(slot, p, t); };
  if (cash) {
    const note = [100, 200, 500, 1000, 2000, 5000].find(n => n > val), ch = note - val, o = [...new Set([ch, ch + 10, Math.max(5, ch - 10), ch + 50])].slice(0, 3).sort((a, b) => a - b);
    el.innerHTML = `<h3>Give change</h3><p>The bill is ${rs(val)}. The customer gives ${rs(note)}.</p>` + o.map(x => `<button data-x="${x}">${rs(x)}</button>`).join('');
    el.querySelectorAll('button').forEach(b => b.onclick = () => { const x = +b.dataset.x; x === ch ? done(val, r.tip, '', true) : x > ch ? done(val - (x - ch), r.tip, `You gave ${rs(x - ch)} extra`, false) : done(val, 0, 'Wrong change, no tip', false); });
  } else {
    const fake = Math.random() < .35 && G.mode === 'story', other = Math.max(10, val - pick([10, 30, 50]));
    el.innerHTML = `<h3>${S.up.sound ? (fake ? 'The soundbox stays silent' : `Soundbox: received ${rs(val)}`) : 'UPI payment'}</h3><div class="split"><div>Customer's screenshot<b>${rs(val)}</b>Payment done</div><div>Your account<b>${fake ? (Math.random() < .5 ? 'Nothing new' : rs(other)) : rs(val)}</b>${fake ? 'Last credit' : 'Received just now'}</div></div><button id="upiyes">Received, thank you</button><button id="upino" class="quiet">Money has not come</button>`;
    if (S.up.sound && !fake) A.say(`Received ${val} rupees`);
    $('upiyes').onclick = () => fake ? done(0, 0, 'Fake payment! You lost the money', false) : done(val, r.tip); $('upino').onclick = () => fake ? (hero('hero_upi'), done(val, r.tip, '', true)) : done(val, 0, 'They had paid. No tip now', false);
  }
}
function settle(slots, paid, tip) {
  const cs = slots.filter(i => G.cust[i]); if (!cs.length) return; if (paid && !tip) taunt(cs[0], ['sc1'], .7); if (G.mode === 'story') { S.cash += paid + tip; G.sales += paid; G.tips += tip; } G.served += cs.length; if (paid) { A.sfx.coin(); pop(`+${rs(paid)}${tip ? `, tip ${rs(tip)}` : ''}`); } else pop('They refused to pay', false);
  if (G.tut >= 0) { G.tut = -1; S.tut = true; $('hint').hidden = true; document.querySelectorAll('.next').forEach(b => b.classList.remove('next')); } cs.forEach(leave);
}
function leave(slot) { street.dropPerson(slot); G.cust[slot] = null; if (slot === G.act) { const i = G.cust.findIndex(c => c && c.st !== 'pay' && c.st !== 'wait'); if (i >= 0) G.act = i; } G.next = Math.max(G.next, .5); cards(); stats(); }

// ---------- phone ----------
function ringPhone(e) {
  G.phone = { e, t: e.kind === 'call' ? 10 : 16 }; const el = $('phone'); el.hidden = false;
  if (e.kind === 'call') { A.ring(true); el.className = 'ring'; el.innerHTML = `<h3>${WHO[e.who]}</h3><p>Calling…</p><button id="ans">Answer</button><button id="dec" class="no">Decline</button>`; $('ans').onclick = () => { A.ring(false); el.className = ''; G.phone.t = 20; talk(e); }; $('dec').onclick = () => missCall(false); }
  else { A.sfx.msg(); el.className = ''; talk(e); }
}
function talk(e) {
  const el = $('phone'), B = (t, f, no) => ({ t, f, no }), busy = s => { if (!S.up.ear) { G.busy = s; hold && up(); } };
  const o = e.ask ? [B(`Send ${rs(e.amt)}`, () => { if (S.cash < e.amt) return pop('Not enough money', false), false; S.cash -= e.amt; G.home += e.amt; trust(e.who, 7); }), B('Tonight, I promise', () => { S.pending.push({ who: e.who, text: e.text, amt: e.amt, day: S.day }); trust(e.who, -1); }, 1), B('I cannot help now', () => trust(e.who, -10), 1)]
    : e.trick ? [B(e.yes, () => { const a = Math.min(S.cash, e.amt); S.cash -= a; G.home += a; if (e.who === 'bunty' && Math.random() < .4) { S.cash += a * 2; G.home -= a * 2; pop('Bunty paid back double!'); } else pop(e.who === 'bunty' ? 'Bunty has switched off his phone' : `It was a scam. You lost ${rs(a)}`, false); }), B(e.who === 'bunty' ? 'Sorry, not this week' : 'Block and report', () => pop('Good call'), 1)]
    : [B(e.yes, () => { busy(4); trust(e.who, 9); pop('That made their day'); }), B('I will call you tonight', () => trust(e.who, 1), 1)];
  el.innerHTML = `<h3>${WHO[e.who]}</h3>${HINDI[e.id] ? `<q>${HINDI[e.id]}</q><small>${e.text}</small>` : `<p>${e.text}</p>`}` + o.map((x, i) => `<button data-o="${i}" class="${x.no ? 'no' : ''}">${x.t}</button>`).join('');
  el.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { const x = o[+b.dataset.o]; if (x.f() === false) return; hang(); if (e.who === 'unknown') { if (x.no) hero('hero_trick'); return; } const r = (x.no ? 'bad' : 'good') + (Math.random() < .7 ? '2_' : '_') + e.who; film(`${WHO[e.who]}: ${REPLY[r]}`, x.no ? 'rage' : 'love'); A.phoneVoice(r); });
  if (HINDI[e.id]) A.phoneVoice(e.id);
}
function missCall(auto) { const e = G.phone.e; if (e.who in S.trust) { trust(e.who, e.ask ? -6 : -5); pop(`${WHO[e.who]} is upset`, false); } if (e.ask) S.pending.push({ who: e.who, text: e.text, amt: Math.round(e.amt * 1.3), day: S.day }); hang(); }
function hang() { A.ring(false); A.hush('call'); $('phone').hidden = true; $('phone').className = ''; if (G) G.phone = null; }

// ---------- dog ----------
function dogCome() { G.dog = 7; street.dogIn(); A.sfx.bark(); { const i = G.cust.findIndex(c => c?.st === 'eat'); if (i >= 0) say(i, 'dog'); } $('dogbtn').hidden = false; }
function dogFed() { if (!G?.dog) return; G.dog = null; G.dogAt = G.el + rnd(50, 90); street.dogOut(); $('dogbtn').hidden = true; pop('Good dog. Now wash your hands'); G.hyg = Math.max(0, G.hyg - 8); stats(); }

// ---------- tutorial: first customer only ----------
function tutorial() {
  const c = G.cust[0]; if (!c) return; let t, n;
  if (c.st === 'pay') t = 'Well done! Now you are on your own. Open Help any time.';
  else if (c.st === 'eat' && !c.plate) { n = 'plate'; t = 'Touch the leaf plates to give one'; }
  else if (!hand) { n = 'puri'; t = c.st === 'sukha' ? 'Last, a free sukhi puri: take one more' : 'Touch the basket to take a puri'; }
  else if (hold) t = 'Let go in the green'; else if (!hand.open) { n = 'held'; t = 'Press and hold the puri to crack it'; }
  else if (!hand.fill.length) { n = 'aloo'; t = 'Touch the aloo bowl'; }
  else if (c.st === 'eat' && !hand.pani) { n = 'teekha'; t = 'Press and hold the teekha matka'; } else { n = 'person'; t = c.st === 'sukha' ? 'No pani this time. Drag it to the customer' : `Drag the puri to the customer, ${c.n - c.done} to go`; }
  if (G.tutT !== t) { G.tutT = t; $('hint').hidden = false; $('hint').innerHTML = t + ' <button id="skip">Skip</button>'; $('skip').onclick = () => { G.tut = -1; S.tut = true; c.first = false; c.pat = c.max; $('hint').hidden = true; document.querySelectorAll('.next').forEach(b => b.classList.remove('next')); }; document.querySelectorAll('.next').forEach(b => b.classList.remove('next')); if (n) document.querySelector(`[data-i=${n}]`)?.classList.add('next'); }
}

// ---------- the clock ----------
function tick(dt) {
  G.el += dt; const tut = G.tut >= 0; if (G.mode === 'story' && !tut) G.t = Math.max(0, G.t - dt); if (G.busy > 0) G.busy -= dt;
  if (G.wash > 0) { G.wash -= dt; if (G.wash <= 0) { G.hyg = 100; stats(); } }
  if (hold) { hold.v += dt / (hold.k === 'crack' ? .95 : 1.1); if (hold.k === 'crack') { street.press(hold.v); if (hold.v >= 1) { hold = hand = null; $('meter').hidden = true; street.crack(true); A.sfx.smash(); pop('Broken! Let go sooner', false); taunt(G.act, ['sb1', 'sb2'], .8); } } else { street.pour(hold.id, hold.v); if (hold.v >= 1.05) { hold.v = 1; up(); pop('Overflow! Soggy puri', false); } } if (hold) $('mfill').style.left = `calc(${Math.min(1, hold.v) * 100}% - 3px)`; }
  if (tut) tutorial(); filmGap -= dt; G.tauntT = (G.tauntT || 0) - dt; if (G.phone && $('phone').className !== 'ring' && !G.phone.tt) { G.phone.tt = true; setTimeout(() => G?.phone && taunt(G.cust.findIndex(x => x?.st === 'eat'), ['sf1'], .6), 5500); } if (filmT > 0 && (filmT -= dt) <= 0) cut(); if (G.mode === 'story' && !tut && G.t < 30 && !G.lastLine) { G.lastLine = true; hero('hero_last'); }
  G.next -= dt; const open = [0, 1, 2].filter(i => !G.cust[i]); if (tut) open.length = Math.min(1, open.length);
  for (const c of G.cust) if (c?.sayT > 0 && (c.sayT -= dt) <= 0) cards();
  if (G.vip === undefined) { G.vip = tut || G.mode === 'rush' ? null : G.mode === 'free' ? pick(KINDS) : KINDS[(G.lvl * 7 + G.day) % 4]; G.vipAt = G.el + rnd(14, 30); }
  const due = !tut && G.vip && G.el > G.vipAt; if (due) G.party = G.vip === 'couple' ? 2 : 1;
  if (G.next <= 0) G.hold += dt;                     // a group waits a while for enough room
  if (G.next <= 0 && open.length && (tut || open.length >= G.party || G.hold > 9) && G.t > 0 && G.stock > 0 && !(tut && G.cust.some(Boolean))) { if (due && open.length >= G.party) { vip(open, G.vip); G.vip = G.mode === 'free' ? pick(KINDS) : null; G.vipAt = G.el + 40; } else arrive(open, tut); G.next = rnd(2, 4.5) * (G.hyg < 40 ? 2.4 : 1) * (1.35 - S.reg / 140); }
  G.cust.forEach((c, i) => {
    if (!G || !c || c.st === 'pay' || c.st === 'wait' || c.first || G.mode === 'free') return; c.pat -= dt * (c.grp && i !== G.act && c.grp === G.cust[G.act]?.grp ? .45 : 1) * (i === G.act ? 1 : .45) * (G.hyg < 20 ? 1.5 : 1); const m = c.st === 'sukha' ? c.max2 : c.max; if (c.pat < m * .3) street.mood(i, -1);
    if (c.st === 'eat' && !c.tw && c.pat < c.max * .55) { c.tw = true; taunt(i, ['sw1', 'sw2', 'sw3', 'sw4'], .75); }
    if (c.pat <= 0) { if (c.st === 'sukha') bill(i, false); else { G.lost++; G.combo = 0; if (G.mode === 'story') reg(-4); filmSay(i, pick(['slow', 'filmslow']), 'rage'); pop('A customer walked away', false); A.sfx.bad(); if (hand && i === G.act && hand.fill.length) { hand = null; hold = null; $('meter').hidden = true; A.pour(false); street.pour(null); street.toss(); } const g = c.grp; leave(i); if (g && !--g.left) collect(g); if (G.mode === 'rush' && G.lost >= 3) return finish(); } }
  }); if (!G) return;
  document.querySelectorAll('.card .pat u').forEach(u => { const c = G.cust[+u.closest('.card').dataset.c]; if (c) { const k = E.clamp(c.first ? 1 : c.pat / (c.st === 'sukha' ? c.max2 : c.max), 0, 1); u.style.width = k * 100 + '%'; u.className = k < .3 ? 'low' : ''; } });
  if (!tut && G.mode !== 'free') {
    const el = E.DAY_SECONDS - G.t; if (!G.phone && !G.pay && G.calls[0] && el > G.calls[0].at && G.t > 6) ringPhone(G.calls.shift());
    if (G.phone && (G.phone.t -= dt) <= 0) missCall(true);
    if (lib.dog && G.dog == null && G.el > G.dogAt && (G.t > 12 || G.mode === 'rush')) dogCome(); if (G.dog != null && (G.dog -= dt) <= 0) { G.dog = null; G.dogAt = G.el + rnd(40, 80); street.dogOut(); $('dogbtn').hidden = true; G.hyg = Math.max(0, G.hyg - 55); G.cust.forEach(c => c && (c.pat *= .75)); A.sfx.bark(); pop('The dog climbed on the cart!', false); stats(); }
    if (el > G.cutAt) { G.cutAt = 1e9; G.cutEnd = el + 13; street.power(false); pop('Power cut!', false); } if (el > G.cutEnd) { G.cutEnd = 1e9; street.power(true); }
  }
  if (G.mode === 'story' && (G.t <= 0 || G.stock <= 0)) { G.cust.forEach((c, i) => { if (c && i !== G.act && !['pay', 'wait'].includes(c.st) && !(c.grp && c.grp === G.cust[G.act]?.grp)) { const g = c.grp; leave(i); if (g && !--g.left) collect(g); } }); if (G.cust.every(c => !c)) finish(); }
  if (G) { $('cash').textContent = G.mode === 'story' ? rs(S.cash) : `${G.served} served`; $('goalname').textContent = G.mode === 'story' ? goal().name : G.mode === 'rush' ? `${G.lost} of 3 lost` : 'Free cart'; const k = G.mode === 'story' ? E.clamp(S.cash / goal().cost, 0, 1) : 0; $('goalfill').style.width = k * 100 + '%'; $('goaltxt').textContent = G.mode === 'story' ? `Target ${short(goal().cost)}` : G.combo > 1 ? `${G.combo} in a row` : ''; $('dayname').textContent = G.mode === 'story' ? `${DAYS[S.day]}, level ${S.lvl}` : G.p.place.name; $('clock').textContent = G.mode === 'story' ? (G.t > 0 ? `${Math.floor(G.t / 60)}:${String(Math.floor(G.t % 60)).padStart(2, '0')}` : 'Last one') : ''; }
}
function finish() {
  const g = G; if (g.phone) missCall(true); if (g.dog != null) street.dogOut(); G = null; hand = hold = null; street.toss(); street.pour(null); street.clearPeople(); hud(false);
  if (g.mode !== 'story') { const best = g.mode === 'rush' && g.served > S.rush; if (best) S.rush = g.served; save(); view = 'end'; sheet(`<h1>${g.served} served</h1><p>${best ? 'Your best rush so far.' : `Best rush: ${S.rush}.`}</p><div class="go"><button id="a">Play again</button><button id="b" class="quiet">Main menu</button></div>`); on('a', () => begin(g.mode)); on('b', title); return; }
  S.cash -= g.p.rent; S.boost = g.boost; if (S.up.ice) S.carry = Math.floor(Math.max(0, g.stock) / 2); const d = S.day; S.day++;
  S.pending = S.pending.filter(a => { if (a.day < d) { trust(a.who, -12); return false; } return true; });
  const sum = `<h1>${DAYS[d]} is done</h1><div class="sum"><div><b>${rs(g.sales)}</b>sales</div><div><b>${rs(g.tips)}</b>tips</div><div><b>${rs(-(g.cost + g.p.rent + g.home + g.tax))}</b>stock, rent, home</div><div><b>${rs(S.cash - g.start)}</b>saved today</div><div><b>${g.served}</b>served, ${g.lost} left</div><div><b>${Math.round(S.reg)}%</b>regulars</div></div>${g.missed ? `<p>${g.missed} ${g.missed > 1 ? 'customers' : 'customer'} left without sukha puri and will not come again.</p>` : ''}`;
  if (S.day > 6) return week(sum); save(); night(sum);
}
function week(sum) {
  view = 'week'; const g = goal(), win = S.cash >= g.cost, v = Object.values(S.trust), love = v.reduce((a, b) => a + b, 0) / v.length;
  if (win) {
    A.sfx.win(); A.speak('hero_win'); A.speak('papa_win'); const left = S.cash - g.cost; S.won = Math.max(S.won, S.lvl); const lastL = S.lvl === 50; if (!lastL) { startLevel(S.lvl + 1); S.cash = Math.max(S.cash, Math.min(left, E.startCash(S.lvl) * 2)); S.kept = Math.max(0, left - S.cash); } else startLevel(50); save();
    sheet(`<h1>${g.name}: done</h1><p>“${SAY.hero_win}”<br>Papa: “${SAY.papa_win}”</p><p>${love >= 65 ? 'The whole family came to the cart to celebrate. They saw how hard you worked, and you were there for them too.' : love >= 40 ? 'You did it. At home they are proud, though they missed you this week.' : 'You reached the target, but dinner is quiet tonight. Call them more next week.'}</p>${!lastL && S.kept > 0 ? `<p>You start the next week with ${rs(S.cash)}. The other ${rs(S.kept)} went into the family's savings.</p>` : ''}${sum.replace('<h1>', '<h2>').replace('</h1>', '</h2>')}<div class="go"><button id="a">${lastL ? 'All 50 dreams complete' : `Level ${S.lvl}: ${goal().name}`}</button></div>`); on('a', lastL ? title : intro);
  } else {
    const miss = g.cost - S.cash; startLevel(S.lvl); A.speak('hero_lose'); A.speak('maa_lose'); sheet(`<h1>Short by ${short(miss)}</h1><p>“${SAY.hero_lose}”<br>Maa: “${SAY.maa_lose}”</p><p>${love >= 65 ? 'Papa puts a hand on your shoulder. "We have waited before. Try again, beta."' : 'It was a hard week, and home is tense. Monday is a new start.'}</p>${sum.replace('<h1>', '<h2>').replace('</h1>', '</h2>')}<p>Your upgrades and family trust stay with you. Sukha puri, clean hands and perfect dips bring the biggest gains.</p><div class="go"><button id="a">Try this week again</button><button id="b" class="quiet">Main menu</button></div>`); on('a', intro); on('b', title);
  }
}

// ---------- input ----------
function pause(f) { if (!G || paused) return; paused = true; up(); A.ring(false); A.hush(); A.hush('call'); const back = () => { $('sheet').hidden = true; paused = false; if (G.phone?.e.kind === 'call' && $('ans')) A.ring(true); }; f(back); }
const pauseSheet = back => { sheet(`<h1>Paused</h1><p>If you leave now, this day starts again from the morning.</p><div class="go"><button id="a">Back to the cart</button><button id="b" class="quiet">Leave</button></div>`); on('a', back); on('b', () => { const m = G.mode; let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {} if (m === 'story' && s) S = { ...s, tut: S.tut }; G = null; title(); }); };
$('pausebtn').onclick = () => pause(pauseSheet); $('helpbtn').onclick = () => pause(help); $('dogbtn').onclick = dogFed;
$('mutebtn').onclick = () => { A.mute(!A.muted); $('mutebtn').textContent = A.muted ? 'Sound off' : 'Sound on'; };
document.addEventListener('visibilitychange', () => document.hidden && pause(pauseSheet));
const KEYS = { ' ': 'puri', p: 'plate', 1: 'aloo', 2: 'chana', 3: 'onion', 4: 'sev', 5: 'meetha', q: 'teekha', w: 'pudina', e: 'imli', r: 'hing', t: 'special', enter: 'serve', h: 'wash' };
addEventListener('keydown', e => { if (view !== 'play' || paused || e.repeat && KEYS[e.key.toLowerCase()]) { if (view === 'play' && !paused) e.preventDefault(); return; } if (e.target.closest?.('#phone,#payment,#bar') && (e.key === 'Enter' || e.key === ' ')) return; const k = KEYS[e.key.toLowerCase()]; if (k) { e.preventDefault(); k === 'serve' ? free() && hand && serve() : down(k === 'puri' && hand && !hand.open ? 'held' : k); } else if (e.key === 'Tab' && !G.pay && !G.phone) { e.preventDefault(); for (let n = 1; n < 3; n++) { const i = (G.act + n) % 3; if (G.cust[i]) { choose(i); break; } } } else if (e.key === 'Escape') pause(pauseSheet); });
addEventListener('keyup', e => { const k = KEYS[e.key.toLowerCase()]; if (hold && (k === 'puri' && hold.k === 'crack' || k === hold.id)) up(); }); addEventListener('blur', () => up());
let drag = null; const at = e => { const r = $('view').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2]; };
$('view').addEventListener('pointerdown', e => {
  if (!free() || drag) return; const [x, y, nx, ny] = at(e), h = street.hit(nx, ny); if (!h) return; try { $('view').setPointerCapture(e.pointerId); } catch {} street.film = null;
  if (h.dog) dogFed(); else if (h.item === 'held' && hand?.open) drag = { x, y, id: e.pointerId }; else if (h.item) down(h.item); else if (h.person != null) { if (hand?.open && hand.fill.length) serve(h.person); else choose(h.person); }
});
$('view').addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId) { const [x, y, nx, ny] = at(e); if (Math.hypot(x - drag.x, y - drag.y) > 8) drag.on = true; if (drag.on) street.dragTo(nx, ny); } });
const lift = e => { up(); if (!drag || drag.id !== e.pointerId) return; const d = drag; drag = null; if (!G || !hand) return; const [x, y] = at(e), i = d.on && e.type === 'pointerup' ? street.personAt(x, y) : -1; if (i >= 0 && free()) serve(i); else { street.dropHeld(); if (!d.on) pop('Drag it to the customer'); } };
$('view').addEventListener('pointerup', lift); $('view').addEventListener('pointercancel', lift);
addEventListener('pointermove', e => street?.look.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2));
function resize() { const b = $('stage').getBoundingClientRect(); if (b.width && b.height) street.size(b.width, b.height); }

function loop(now) { requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.min(.1, ms / 1000 || .016); if (G && !paused) tick(dt); street.frame(paused ? 0 : dt); if (G && view === 'play') place(); if (ms < 400) street.adapt(ms); }
async function boot() {
  try { await Promise.race([document.fonts.load('800 40px "Baloo 2"', 'पानी'), new Promise(r => setTimeout(r, 1500))]); } catch {}
  try { await loadPeople(k => { $('page').querySelector('p').textContent = `Customers are arriving, ${Math.round(k * 100)}%`; }, () => street?.crowd()); } catch (e) { console.error(e); sheet('<h1>Could not load</h1><p>The characters did not download. Check your connection and reload the page.</p>'); return; }
  try { street = new Street($('view')); } catch (e) { console.error(e); sheet('<h1>3D is off</h1><p>This game needs WebGL. Turn on hardware acceleration in your browser, or open it on another device.</p>'); return; }
  resize(); new ResizeObserver(resize).observe($('stage')); title(); A.loadVoices(); requestAnimationFrame(t => { last = t; loop(t); });
}
self.__pp = { film, taunt, vip, KINDS, ringPhone, down, up, serve, get G() { return G; }, get S() { return S; }, get hold() { return hold; }, get hand() { return hand; }, get street() { return street; } };
boot();
