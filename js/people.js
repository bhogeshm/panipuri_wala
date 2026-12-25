// Realistic rigged people and animals (Microsoft Rocketbox, MIT licence: see people/LICENSE.txt).
// Poses are built by aiming bones, so no animation files are needed.
import * as T from 'three';
import { GLTFLoader } from '../vendor/jsm/loaders/GLTFLoader.js';
import { clone } from '../vendor/jsm/utils/SkeletonUtils.js';
import { patch } from './fx.js';

const CAST = ['kurta', 'asha', 'rahul', 'meena', 'uncle', 'kavya', 'imran', 'sunita', 'arjun', 'vikas', 'riya', 'officer'];
const HAIR = ['asha', 'meena', 'kavya', 'riya', 'sunita', 'arjun', 'vikas'];
export const lib = {};
const V = (x, y, z) => new T.Vector3(x, y, z).normalize(), dir = './people/';
const gl = new GLTFLoader();
const bytes = b => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
async function tex(b, srgb) { if (!b) return null; const im = await createImageBitmap(new Blob([bytes(b)], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); const t = new T.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }
// Each character is one JSON file: the GLB model and its textures as base64. One retry, for weak connections.
async function get(name) { for (let k = 0; ; k++) { try { const r = await fetch(dir + name + '.json?v=2'); if (!r.ok) throw new Error(name + ' ' + r.status); return await r.json(); } catch (e) { if (k) throw e; await new Promise(r => setTimeout(r, 600)); } } }
async function load(name) {
  const animal = name === 'dog' || name === 'cow', hair = HAIR.includes(name);
  const j = await get(name), x = j.tex, [g, bc, bn, hc, hn, oc] = await Promise.all([gl.parseAsync(bytes(j.glb).buffer, ''), tex(x.body_c, 1), tex(x.body_n), tex(x.head_c, 1), tex(x.head_n), hair && tex(x.opacity_c, 1)]);
  const mk = (o, p) => patch(new T.MeshStandardMaterial(o), p);
  const body = mk({ map: bc, normalMap: bn || null, roughness: .86 }, { rim: .12, sss: animal ? '#6b3a20' : '#3a1208' });
  const head = animal ? body : mk({ map: hc, normalMap: hn, roughness: .56 }, { rim: .16, sss: '#ff4a22' });
  const strands = oc && mk({ map: oc, alphaTest: .42, alphaToCoverage: true, side: T.DoubleSide, roughness: .55 }, { rim: .2 });
  g.scene.traverse(o => { if (o.isMesh) { o.userData.keep = true; const n = o.material.name; o.material = /opacity/.test(n) ? strands : /head/.test(n) ? head : body; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  lib[name] = g.scene;
}
// Loads a few characters first so the game can start, then the rest in the background. A missing one is skipped.
export async function loadPeople(progress, onMore) {
  const tryLoad = c => load(c).catch(e => console.warn('skipped', c, e)); let n = 0; const first = [...CAST.slice(0, 4), 'dog'], rest = ['officer', 'riya', ...CAST.slice(4, -2), 'cow'];
  await Promise.all(first.map(c => tryLoad(c).then(() => progress(++n / first.length)))); while (!walkerNames().length && rest.length) await tryLoad(rest.shift());
  if (!walkerNames().length) throw new Error('no characters');
  (async () => { for (const c of rest) await tryLoad(c); onMore(); })();
}

const q1 = new T.Quaternion(), q2 = new T.Quaternion(), a = new T.Vector3(), b = new T.Vector3();
export class Figure {
  constructor(name) {
    this.name = name; this.g = new T.Group(); this.m = clone(lib[name]); this.g.add(this.m); this.bones = {}; this.faces = [];
    this.m.traverse(o => { if (o.isBone) this.bones[o.name.replace(/^Bip01_?/, '')] = o; if (o.isMesh && o.morphTargetDictionary) this.faces.push(o); });
    this.f = { smile: 0, sad: 0, open: 0, blink: 0 }; this.want = { smile: .25, sad: 0 }; this.nextBlink = 1 + Math.random() * 3; this.poses = {}; this.g.updateMatrixWorld(true);
    this.rest = this.snap();
  }
  snap() { const o = {}; for (const k in this.bones) o[k] = this.bones[k].quaternion.clone(); return o; }
  set(p) { for (const k in p) this.bones[k].quaternion.copy(p[k]); }
  aim(n, child, d) { const o = this.bones[n]; if (!o) return; this.g.updateMatrixWorld(true); o.getWorldPosition(a); this.bones[child].getWorldPosition(b); q1.setFromUnitVectors(b.sub(a).normalize(), d); o.getWorldQuaternion(q2); q1.multiply(q2); o.parent.getWorldQuaternion(q2).invert(); o.quaternion.copy(q2.multiply(q1)); }
  spin(n, axis, ang, base) { const o = this.bones[n]; if (!o) return; o.quaternion.copy(base[n]); const pq = (this.pq ??= {})[n] ??= o.parent.getWorldQuaternion(new T.Quaternion()).premultiply(this.g.getWorldQuaternion(new T.Quaternion()).invert()); q1.setFromAxisAngle(axis, ang); q2.copy(pq).invert(); o.quaternion.premultiply(pq).premultiply(q1).premultiply(q2); }
  arms(L, R) { this.aim('L_UpperArm', 'L_Forearm', L[0]); this.aim('L_Forearm', 'L_Hand', L[1]); this.aim('R_UpperArm', 'R_Forearm', R[0]); this.aim('R_Forearm', 'R_Hand', R[1]); for (const s of 'LR') { this.aim(s + '_Hand', s + '_Finger2', (s === 'L' ? L : R)[2] || (s === 'L' ? L : R)[1]); for (let i = 1; i < 5; i++) { const k = `${s}_Finger${i}`; if (this.bones[k + '1']) { this.aim(k, k + '1', V(0, -.25, 1).lerp((s === 'L' ? L : R)[1], .5).normalize()); this.aim(k + '1', k + '2', V(s === 'L' ? -.5 : .5, .3, .8)); } } } }
  customer(hold) {
    const L = [V(.16, -1, .12), V(-.28, .12, 1), V(-.4, .1, 1)], idle = [V(-.18, -1, .06), V(.22, -.05, 1), V(.3, -.1, 1)], up = [V(-.1, -.7, .75), V(.05, .9, .5), V(.05, 1, .3)], eat = [V(-.3, -.52, .75), V(.62, .8, -.16), V(.8, .45, -.4)];
    this.arms(L, hold ? up : idle); this.poses.idle = this.snap(); this.set(this.rest); this.arms(L, eat); this.poses.eat = this.snap(); this.set(this.poses.idle); this.g.updateMatrixWorld(true);
    this.bones.Head.getWorldPosition(a); this.mouthY = a.y + .035; this.hand = this.bones.R_Hand.getWorldPosition(new T.Vector3()); this.lhand = this.bones.L_Hand.getWorldPosition(new T.Vector3()); this.eatK = 0; this.eatT = 0; return this;
  }
  walker() {
    const mk = s => { this.set(this.rest); this.arms([V(.14, -1, -.35 * s), V(.05, -1, .25 - .35 * s)], [V(-.14, -1, .35 * s), V(-.05, -1, .25 + .35 * s)]); this.aim('L_Thigh', 'L_Calf', V(.02, -1, .42 * s)); this.aim('R_Thigh', 'R_Calf', V(-.02, -1, -.42 * s)); this.aim('L_Calf', 'L_Foot', V(0, -1, s > 0 ? .2 : -.75)); this.aim('R_Calf', 'R_Foot', V(0, -1, s < 0 ? .2 : -.75)); return this.snap(); };
    this.poses.A = mk(1); this.poses.B = mk(-1); this.m.traverse(o => { if (o.isMesh) o.castShadow = false; }); return this;
  }
  walk(t, v) { const k = Math.sin(t * v * 3.4) * .5 + .5; for (const n of ['L_UpperArm', 'L_Forearm', 'R_UpperArm', 'R_Forearm', 'L_Thigh', 'R_Thigh', 'L_Calf', 'R_Calf']) this.bones[n].quaternion.slerpQuaternions(this.poses.A[n], this.poses.B[n], k); this.m.position.y = -Math.abs(k - .5) * .05; }
  mood(m) { this.want = m > 0 ? { smile: .85, sad: 0 } : m < 0 ? { smile: 0, sad: 1 } : { smile: .25, sad: 0 }; }
  talk(s) { this.talkT = s; }
  bite() { this.eatT = 1.5; }
  live(t, dt, s) {
    const f = this.f, z = (k, to, r) => f[k] += (to - f[k]) * Math.min(1, dt * r); this.nextBlink -= dt; if (this.nextBlink < -.13) this.nextBlink = 1.6 + Math.random() * 4;
    if (this.eatT > 0) this.eatT -= dt; if (this.talkT > 0) this.talkT -= dt; const e = this.eatT, reach = e > 1.05 ? 1 : 0; this.eatK += (reach - this.eatK) * Math.min(1, dt * 11);
    z('smile', this.want.smile * (e > 0 ? .4 : 1), 5); z('sad', this.want.sad, 5); z('open', e > 1.05 ? .6 : e > 0 ? .18 + Math.sin(t * 16) * .16 : this.talkT > 0 ? .22 + Math.sin(t * 13) * .14 + Math.sin(t * 21) * .12 : 0, 18); z('blink', this.nextBlink < 0 ? 1 : 0, 34);
    for (const o of this.faces) for (const k in f) { const i = o.morphTargetDictionary[k]; if (i != null) o.morphTargetInfluences[i] = f[k]; }
    const P = this.poses; for (const n of ['R_UpperArm', 'R_Forearm', 'R_Hand']) this.bones[n].quaternion.slerpQuaternions(P.idle[n], P.eat[n], this.eatK);
    this.spin('Head', X, .1 + Math.sin(t * .9 + s) * .035 + (e > 1 ? -.1 : 0), P.idle); this.spin('Neck', Y, Math.sin(t * .55 + s * 2) * .13, P.idle); this.spin('Spine1', X, Math.sin(t * 1.5 + s) * .012, P.idle);
  }
}
const X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);
let lastPicks = [];
export function pickName(badge, used, want) { if (want && lib[want]) return want; if (badge === 'inspector' && lib.officer) return 'officer'; if (badge === 'vlogger' && lib.riya) return 'riya'; const all = CAST.filter(n => lib[n] && n !== 'officer' && !used.includes(n)); if (!all.length) all.push(...walkerNames()); const o = all.filter(n => !lastPicks.includes(n)), n = (o.length ? o : all)[Math.floor(Math.random() * (o.length || all.length))]; lastPicks = [...lastPicks, n].slice(-4); return n; }
export const FEMALE = new Set(['asha', 'meena', 'kavya', 'sunita', 'riya']);
export const walkerNames = () => CAST.filter(n => lib[n] && n !== 'officer');
export const animal = n => lib[n] && clone(lib[n]);
