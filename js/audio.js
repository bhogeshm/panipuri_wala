// All sound is made in code, so there are no audio files to load.
let ac, out, amb, pourN, ringT; export let muted = false;
const nb = s => { const b = ac.createBuffer(1, ac.sampleRate * s, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; };
export function start() {
  if (ac) { ac.resume(); return; } const C = self.AudioContext || self.webkitAudioContext; if (!C) return;
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : .7; out.connect(ac.destination);
  const s = ac.createBufferSource(); s.buffer = nb(3); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; amb = ac.createGain(); amb.gain.value = .07; s.connect(f).connect(amb).connect(out); s.start();
}
export function mute(m) { muted = m; if (out) out.gain.value = m ? 0 : .7; }
function burst(d, type, fr, g, q = 1) { if (!ac) return; const s = ac.createBufferSource(); s.buffer = nb(d); const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = fr; f.Q.value = q; const a = ac.createGain(); a.gain.setValueAtTime(g, ac.currentTime); a.gain.exponentialRampToValueAtTime(.001, ac.currentTime + d); s.connect(f).connect(a).connect(out); s.start(); }
function tone(fr, d, g = .15, type = 'sine', at = 0) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.value = fr; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .01); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(out); o.start(t); o.stop(t + d); }
export const sfx = {
  crack: () => { burst(.05, 'highpass', 2600, .8); setTimeout(() => burst(.07, 'bandpass', 3600, .5, 2), 26); }, smash: () => { for (let i = 0; i < 4; i++) setTimeout(() => burst(.08, 'highpass', 1500 + i * 500, .7), i * 28); },
  drop: () => { burst(.06, 'bandpass', 900, .35); tone(300, .06, .05); }, eat: () => { [0, 170, 340].forEach(t => setTimeout(() => burst(.07, 'bandpass', 2300, .5, 1.5), t)); },
  bark: () => { [0, 190].forEach(t => setTimeout(() => { burst(.1, 'bandpass', 620, .8, 2); tone(330, .1, .16, 'sawtooth'); }, t)); },
  coin: () => { tone(1320, .14, .12, 'triangle'); tone(1980, .22, .1, 'triangle', .07); }, bad: () => { tone(210, .2, .14, 'sawtooth'); tone(160, .3, .12, 'sawtooth', .12); }, wash: () => burst(.7, 'bandpass', 1500, .25), msg: () => { tone(880, .12, .12); tone(1174, .16, .12, 'sine', .11); }, win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, .4, .14, 'triangle', i * .13)), tap: () => tone(520, .04, .05),
};
export function pour(on) { if (!ac) return; if (on && !pourN) { const s = ac.createBufferSource(); s.buffer = nb(1); s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 3; const a = ac.createGain(); a.gain.value = .22; s.connect(f).connect(a).connect(out); s.start(); pourN = s; } else if (!on && pourN) { pourN.stop(); pourN = null; } }
export function ring(on) { clearInterval(ringT); if (!on) return; const r = () => [0, .16, .32, .48].forEach((t, i) => tone([784, 988, 1175, 988][i], .15, .1, 'triangle', t)); r(); ringT = setInterval(r, 1500); }
export function say(t) { if (muted || !self.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'en-IN'; u.volume = .7; speechSynthesis.speak(u); } catch {} }

// ---------- recorded voices: customers share one queue, the phone has its own channel ----------
let clips = null, queue = [], talking = null, call = null; const bufs = {};
export async function loadVoices() { try { const r = await fetch('./voice/voices.json?v=2'); if (r.ok) clips = await r.json(); } catch (e) { console.warn('voices not loaded'); } }
async function clip(id) { if (!ac || !clips?.[id]) return null; if (!bufs[id]) { const s = atob(clips[id]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); bufs[id] = await ac.decodeAudioData(u.buffer); } return bufs[id]; }
function play(b, { rate = 1, vol = 1, phone = false }, done) { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol * 1.5; let n = s; if (phone) for (const [t, f] of [['highpass', 380], ['lowpass', 3300]]) { const q = ac.createBiquadFilter(); q.type = t; q.frequency.value = f; n.connect(q); n = q; } n.connect(g).connect(out); s.onended = done; s.start(); return s; }
export function speak(id, o = {}) { if (queue.length > 3) return; queue.push([id, o]); next(); }
async function next() { if (talking || !queue.length) return; talking = {}; const [id, o] = queue.shift(); try { const b = await clip(id); if (b) { o.start?.(b.duration / (o.rate || 1)); talking = play(b, { ...o, vol: (o.vol || 1) * (call ? .3 : 1) }, () => { talking = null; next(); }); return; } } catch {} talking = null; next(); }
export async function phoneVoice(id) { hush('call'); const me = call = {}; const b = await clip(id).catch(() => null); if (call !== me) return; call = b ? play(b, { phone: true, vol: 1.25 }, function () { if (call === this) call = null; }) : null; }
export function hush(w) { if (w === 'call') { try { call?.stop?.(); } catch {} call = null; } else { queue = []; try { talking?.stop?.(); } catch {} } }

// Background score for a film moment.
export function sting(k) {
  if (!ac) return; const hit = (at, g = .5) => setTimeout(() => { burst(.35, 'lowpass', 130, g, 1); tone(62, .5, .3); }, at * 1000), chord = (n, at, d, g = .05) => n.forEach(f => { tone(f, d, g, 'sawtooth', at); tone(f * 1.006, d, g * .7, 'sawtooth', at); });
  if (k === 'rage') [0, .42, .84].forEach((t, i) => { hit(t, .7); chord([[147, 175, 220], [139, 165, 208], [131, 156, 196]][i], t, i === 2 ? 1.6 : .4, .045); });
  else if (k === 'love') [523, 587, 659, 784, 880, 784, 1047].forEach((f, i) => tone(f, .55, .055, 'triangle', i * .15));
  else { hit(0, .6); hit(.22, .4); hit(.44, .7); chord([147, 220, 294], 0, .4); chord([196, 247, 392], .44, 1.4); }
}

// Drum tag after a taunt: ba-dum-tss.
export function tss() { if (!ac) return; [0, 130].forEach(t => setTimeout(() => { burst(.12, 'lowpass', 220, .4); tone(120, .12, .12); }, t)); setTimeout(() => burst(.4, 'highpass', 6000, .22), 330); }
