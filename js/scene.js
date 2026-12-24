// The 3D street, cart, customers and hand-made puri. No game rules in here.
import * as T from 'three';
import { EffectComposer } from '../vendor/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from '../vendor/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from '../vendor/jsm/environments/RoomEnvironment.js';
import { ITEMS } from './levels.js';
import { Figure, pickName, walkerNames, animal } from './people.js';
import { U, maps, patch, wetGround, fogVolume, shaft, AORenderPass } from './fx.js';

const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
// k: texture kind from fx.js, rx/ry: tiling, sss: subsurface colour, rim: fresnel strength, cau: caustics
const std = (color, roughness = .7, metalness = 0, { k, rx = 1, ry = rx, sss, rim = .25, cau = 0, ...o } = {}) =>
  patch(new T.MeshStandardMaterial({ color, roughness, metalness, ...(k ? maps(k, rx, ry) : {}), ...o }), { rim, sss, caustics: cau });
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const glow = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

const SKY = {
  lane:    ['#27365f', '#d9785a', '#f3b27a'], college: ['#355a8c', '#e39a6c', '#f8cf9a'], office: ['#1c2c55', '#7d5a86', '#e08e6d'],
  market:  ['#1b2238', '#3d425c', '#6c6474'], beach:   ['#2b3f7a', '#e0694a', '#ffb45e'], mela:   ['#120f33', '#35205c', '#7c3a70'],
  wedding: ['#0f1535', '#332a5e', '#8a4a66'],
};

export class Street {
  constructor(canvas) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = .92;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap;
    this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .05, 120);
    const pm = new T.PMREMGenerator(this.r); this.s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; this.s.environmentIntensity = .26;
    this.fx = new EffectComposer(this.r); this.fx.addPass(this.ao = new AORenderPass(this.s, this.cam));
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), .28, .5, 1.05); this.fx.addPass(this.bloom); this.fx.addPass(new OutputPass());
    this.quality = 3; this.slow = 0; this.tweens = []; this.hot = []; this.t = 0; this.people = [null, null, null]; this.going = []; this.shake = 0;
    this.look = new T.Vector2(); this.ray = new T.Raycaster();
    this.lights(); this.cart(); this.makeHeld(); this.setPlace('lane', {});
  }
  lights() {
    this.hemi = new T.HemisphereLight('#a9b8ff', '#5a3320', .55); this.s.add(this.hemi);
    this.key = new T.SpotLight('#ffc98a', 8.5, 9, 1.05, .6, 1.6); this.key.position.set(.35, 2.75, .35); this.key.target.position.set(0, .9, -.7);
    this.key.castShadow = true; this.key.shadow.mapSize.set(1024, 1024); this.key.shadow.bias = -.0004; this.key.shadow.normalBias = .02; this.key.shadow.camera.near = .3; this.key.shadow.radius = 5;
    this.fill = new T.PointLight('#ffb070', 1.5, 6, 1.7); this.fill.position.set(-1.1, 2.1, .1);
    this.rim = new T.DirectionalLight('#7f9cff', .8); this.rim.position.set(-3, 4, -6); this.rim.castShadow = true; this.rim.shadow.mapSize.set(1024, 1024); this.rim.shadow.radius = 7; this.rim.shadow.bias = -.0006; this.rim.shadow.normalBias = .03; Object.assign(this.rim.shadow.camera, { left: -4, right: 4, top: 3.4, bottom: -3, near: .5, far: 14 });
    this.face = new T.PointLight('#ffe2c4', 1.5, 4, 1.5); this.face.position.set(0, 1.95, .5); this.s.add(this.face, this.key, this.key.target, this.fill, this.rim);
  }
  // ---------- the cart ----------
  cart() {
    const g = this.cartG = new T.Group(); this.s.add(g);
    
    const top = this.top = mesh(new T.BoxGeometry(2.7, .05, 1.02), std('#c9c6c0', .34, .85, { k: 'steel', rx: 2, ry: 1 }), 0, .925, 0); g.add(top);
    const trim = canvasTex(1024, 64, (c, w, h) => { c.fillStyle = '#b3202a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 32; i++) { const x = i * 32 + 16; c.fillStyle = '#ffc21a'; c.beginPath(); c.moveTo(x, 6); c.lineTo(x + 13, 32); c.lineTo(x, 58); c.lineTo(x - 13, 32); c.fill(); c.fillStyle = '#0d7a6f'; c.beginPath(); c.arc(x, 32, 6, 0, 7); c.fill(); } });
    g.add(mesh(new T.BoxGeometry(2.74, .1, .03), std('#fff', .5, 0, { map: trim }), 0, .93, -.52));
    const front = this.front = new T.Group(); front.add(mesh(new T.BoxGeometry(2.74, .1, .03), std('#fff', .5, 0, { map: trim }), 0, .9, .525), mesh(new T.BoxGeometry(2.7, .8, .04), std('#7d1620', .55, 0, { k: 'clay', rx: 4 }), 0, .46, .5)); g.add(front);
    // canopy posts, striped awning and sign
    for (const x of [-1.3, 1.3]) g.add(mesh(new T.CylinderGeometry(.022, .022, 1.75, 12), std('#d5b04a', .3, .9), x, 1.78, -.46));
    const stripe = canvasTex(512, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#b3202a' : '#fff1d6'; c.fillRect(i * 32, 0, 32, h); } });
    const aw = mesh(new T.PlaneGeometry(2.8, .9, 28, 6), std('#fff', .85, 0, { map: stripe, side: T.DoubleSide }), 0, 2.66, -.25); aw.rotation.x = -1.25; g.add(aw);
    const sign = canvasTex(1024, 160, (c, w, h) => { c.fillStyle = '#0c5f57'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffc21a'; c.lineWidth = 10; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#ffd34d'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 96px "Baloo 2", "Noto Sans Devanagari", sans-serif'; c.fillText('पानी पूरी', w / 2, h / 2 + 8); });
    g.add(mesh(new T.PlaneGeometry(2.6, .3), new T.MeshStandardMaterial({ map: sign, emissiveMap: sign, emissive: '#fff', emissiveIntensity: .22, roughness: .8 }), 0, 2.42, -.5, false));
    this.bulbs = []; for (let i = 0; i < 9; i++) { const x = -1.2 + i * .3, y = 2.22 - Math.sin((i % 2 ? .6 : 1) * 1.4) * .05; const b = mesh(new T.SphereGeometry(.026, 12, 10), new T.MeshStandardMaterial({ color: '#fff0c0', emissive: '#ffb648', emissiveIntensity: 3.2 }), x, y, -.44, false); g.add(b); this.bulbs.push(b); }
    // glass case heaped with puris
    const pg = this.puriGeo(.07, 22), pm = this.puriMat(); const heap = new T.InstancedMesh(pg, pm, 58); heap.castShadow = heap.receiveShadow = true; const m = new T.Matrix4(), q = new T.Quaternion(), col = new T.Color(); let k = 0;
    for (let l = 0; l < 5; l++) { const n = [18, 15, 12, 8, 5][l]; for (let i = 0; i < n; i++, k++) { const a = i / n * 6.283 + l * .5, R = (i % 3 === 0 ? .45 : 1) * (.225 - l * .04); q.setFromEuler(new T.Euler(rnd(-.6, .6), rnd(0, 6), rnd(-.6, .6))); m.compose(new T.Vector3(-.93 + Math.cos(a) * R, 1.03 + l * .068 + rnd(-.01, .01), -.08 + Math.sin(a) * R * .95), q, new T.Vector3(1, 1, 1).multiplyScalar(rnd(.86, 1.06))); heap.setMatrixAt(k, m); heap.setColorAt(k, col.setHSL(rnd(.08, .105), rnd(.35, .6), rnd(.72, .92))); } } const pg0 = new T.Group(); pg0.add(heap); g.add(pg0);
    const basket = mesh(new T.CylinderGeometry(.34, .27, .13, 40, 1, true), std('#a9713a', .9, 0, { side: T.DoubleSide, k: 'cloth', rx: 6, ry: 1 }), -.93, 1.015, -.08); pg0.add(basket); this.obj = { puri: pg0 };
    this.addHot(heap, 'puri'); this.addHot(basket, 'puri');
    // steel bowls of filling
    const bowl = new T.LatheGeometry([[0, 0], [.07, 0], [.115, .035], [.135, .085], [.142, .088], [.128, .088], [.105, .04], [0, .018]].map(p => new T.Vector2(...p)), 40), steel = std('#dcdcda', .3, 1, { k: 'steel', rx: 3, rim: .4 });
    this.pos = { puri: new T.Vector3(-.93, 1.38, -.08) }; 
    [['aloo', -.36, .0], ['chana', -.06, -.06], ['onion', .24, .0], ['sev', -.29, -.32], ['meetha', .015, -.35]].forEach(([id, x, z]) => {
      const o = new T.Group(); o.position.set(x, .95, z); o.add(mesh(bowl, steel)); g.add(o); this.pos[id] = new T.Vector3(x, 1.06, z); this.fillBowl(o, id); this.addHot(o, id); this.obj[id] = o;
    });
    // clay matkas of flavoured water
    const pot = new T.LatheGeometry([[0, 0], [.08, 0], [.135, .05], [.155, .12], [.135, .19], [.095, .225], [.112, .25], [.1, .252], [.082, .226], [.082, .2]].map(p => new T.Vector2(...p)), 44);
    [['teekha', .58, .06], ['pudina', .95, .06], ['imli', .66, -.32], ['hing', .99, -.32], ['special', .33, -.35]].forEach(([id, x, z]) => {
      const o = new T.Group(); o.position.set(x, .95, z); const clay = std('#9c6040', .9, 0, { k: 'clay', rx: 3, ry: 2 }); o.add(mesh(pot, clay));
      const band = mesh(new T.TorusGeometry(.15, .009, 8, 48), std(ITEMS[id].color, .5), 0, .135, 0); band.rotation.x = Math.PI / 2; o.add(band);
      const w = mesh(new T.CircleGeometry(.086, 32), std(ITEMS[id].color, .06, .1, { cau: .1, rim: .4 }), 0, .222, 0, false); w.rotation.x = -Math.PI / 2; o.add(w); if (id === 'special') { this.ownWater = w; for (const y of [.05, .19]) { const r = mesh(new T.TorusGeometry(y < .1 ? .136 : .136, .007, 8, 48), std('#d9a520', .25, 1), 0, y, 0); r.rotation.x = Math.PI / 2; o.add(r); } } g.add(o); this.pos[id] = new T.Vector3(x, 1.2, z); this.addHot(o, id); this.obj[id] = o;
    });
    this.shaft = shaft(); this.shaft.position.set(.1, 1.78, -.1); g.add(this.shaft);
    // stream and ladle
    this.ladle = new T.Group(); const cup = mesh(new T.SphereGeometry(.045, 20, 12, 0, 6.3, 1.57, 1.57), std('#d8d8d8', .2, 1, { side: T.DoubleSide })); const rod = mesh(new T.CylinderGeometry(.005, .005, .32, 8), steel, .1, .13, 0); rod.rotation.z = -.62; this.ladle.add(cup, rod); this.ladle.visible = false; g.add(this.ladle);
    this.stream = mesh(new T.CylinderGeometry(.006, .009, 1, 10), std('#3f7d20', .1, 0, { transparent: true, opacity: .85 }), 0, 0, 0, false); this.stream.visible = false; g.add(this.stream);
    // stack of leaf plates and a hand-wash bowl
    const st = new T.Group(); for (let i = 0; i < 6; i++) { const d = this.dona(); d.position.y = i * .008; d.rotation.y = i * .9; st.add(d); } st.scale.setScalar(1.75); st.position.set(-.45, .95, .29); g.add(st); this.pos.plate = new T.Vector3(-.45, 1.03, .29); this.addHot(st, 'plate'); this.obj.plate = st;
    const wb = new T.Group(); wb.position.set(.42, .95, .33); wb.scale.setScalar(.95); wb.add(mesh(bowl, steel)); const ww = mesh(new T.CircleGeometry(.12, 32), std('#7fb6c9', .04, .1, { cau: .12, rim: .5 }), 0, .07, 0, false); ww.rotation.x = -Math.PI / 2; wb.add(ww); const tw = mesh(new T.BoxGeometry(.13, .02, .17), std('#e8e2d0', .95, 0, { k: 'cloth', rx: 5 }), .2, .012, .02); wb.add(tw); g.add(wb); this.pos.wash = new T.Vector3(.42, 1.02, .33); this.addHot(wb, 'wash'); this.obj.wash = wb;
    // steel plate in front of the player
    const plate = this.thali = mesh(new T.LatheGeometry([[0, 0], [.17, 0], [.2, .018], [.205, .018], [.172, -.006], [0, -.006]].map(p => new T.Vector2(...p)), 56), steel, 0, .962, .3); g.add(plate);
  }
  // Wide screens use the normal cart; upright phones get a deeper counter with everything in reach.
  layout(tall) {
    if (this.tall === tall) return; this.tall = tall; this.wideL ??= Object.fromEntries(Object.entries(this.pos).map(([k, v]) => [k, [v.x, v.z]]));
    const L = tall ? { puri: [-.6, -.12], aloo: [.02, -.27], chana: [.36, -.27], onion: [.7, -.27], sev: [.19, .04], meetha: [.53, .04], teekha: [-.58, .43], pudina: [-.29, .43], imli: [0, .43], hing: [.29, .43], special: [.58, .43], plate: [-.45, .88], wash: [.45, .88] } : this.wideL;
    for (const k in L) { const [x, z] = L[k], o = this.obj[k]; if (k === 'puri') o.position.set(x + .93, 0, z + .08); else { o.position.x = x; o.position.z = z; } this.pos[k].x = x; this.pos[k].z = z; const l = this.lids?.[k]; if (l) { l.position.x = x; l.position.z = z; } }
    for (const k of ['teekha', 'pudina', 'imli', 'hing', 'special']) this.obj[k].scale.set(tall ? .9 : 1, 1, tall ? .9 : 1);
    this.home.z = tall ? .86 : .3; this.thali.position.z = this.home.z; if (!this.dragging) this.held.position.copy(this.home); this.dragPl = null; const d = tall ? 1.72 : 1.02; this.top.scale.z = d / 1.02; this.top.position.z = d / 2 - .51; this.front.position.z = d - 1.02; this.shaft.visible = !tall; this.top.material.roughness = tall ? .8 : .34; this.top.material.metalness = tall ? .3 : .85; this.top.material.color.set(tall ? '#77716a' : '#c9c6c0');
  }
  dona() { return mesh(new T.LatheGeometry([[0, 0], [.028, 0], [.06, .03], [.066, .034], [.058, .03], [.026, .005], [0, .005]].map(q => new T.Vector2(...q)), 9), std('#8f7434', .85, 0, { k: 'cloth', rim: 0, side: T.DoubleSide })); }
  givePlate(slot) { const p = this.people[slot]; if (!p) return; const d = this.dona(), to = p.plate.getWorldPosition(new T.Vector3()); this.s.add(d); this.tw(.35, k => { d.position.lerpVectors(this.pos.plate, to, k); d.position.y += Math.sin(k * 3.14) * .15; }, () => { this.s.remove(d); p.plate.visible = true; }); }
  takePlate(slot) { const p = this.people[slot]; if (p) p.plate.visible = false; }
  // Lids cover anything not on today's menu.
  lock(open) { this.lids ??= {}; const own = this.obj.special.visible = open.includes('special'); if (own) this.ownWater.material.color.set(ITEMS.special.color); for (const id of Object.keys(ITEMS)) { if (id === 'special') continue; if (!this.lids[id]) { const q = this.pos[id], pot = ITEMS[id].pani; const l = new T.Group(); l.add(mesh(new T.CylinderGeometry(pot ? .118 : .135, pot ? .122 : .145, .012, 36), std('#cfcfcc', .3, 1, { k: 'steel', rx: 3 })), mesh(new T.SphereGeometry(.018, 14, 10), std('#cfcfcc', .3, 1), 0, .02, 0)); l.position.set(q.x, pot ? 1.212 : 1.078, q.z); this.cartG.add(l); this.lids[id] = l; } this.lids[id].visible = !open.includes(id); } }
  project(v) { const q = v.clone().project(this.cam); return [(q.x * .5 + .5) * this.w, (.5 - q.y * .5) * this.h]; }
  dragTo(nx, ny) { this.ray.setFromCamera(new T.Vector2(nx, ny), this.cam); const pl = this.dragPl ??= new T.Plane().setFromNormalAndCoplanarPoint(new T.Vector3(0, .9, .445).normalize(), this.home), v = this.ray.ray.intersectPlane(pl, new T.Vector3()); if (v) { v.z = Math.max(-.95, v.z); this.held.position.lerp(v, .7); } }
  dropHeld() { const f = this.held.position.clone(); this.tw(.2, k => this.held.position.lerpVectors(f, this.home, k)); }
  // Which customer is under a screen point, above the counter edge.
  personAt(x, y) { const edge = this.project(new T.Vector3(0, .95, -.5))[1]; if (y > edge + 20) return -1; let b = -1, bd = this.w * .2; this.people.forEach((p, i) => { if (!p) return; const d = Math.abs(this.project(new T.Vector3(p.g.position.x, 1.4, -.9))[0] - x); if (d < bd) { bd = d; b = i; } }); return b; }
  fillBowl(o, id) {
    const c = ITEMS[id].color;
    if (id === 'meetha') { const d = mesh(new T.CircleGeometry(.122, 32), std(c, .08), 0, .072, 0, false); d.rotation.x = -Math.PI / 2; o.add(d); return; }
    const n = { aloo: 70, chana: 80, onion: 90, sev: 130 }[id], geo = this.bitGeo(id), im = new T.InstancedMesh(geo, std('#fff', .65), n), m = new T.Matrix4(), q = new T.Quaternion(), k = new T.Color(); im.castShadow = im.receiveShadow = true;
    for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), R = Math.sqrt(Math.random()) * .108; q.setFromEuler(new T.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))); m.compose(new T.Vector3(Math.cos(a) * R, .072 + (1 - R / .11) * .045 + rnd(-.008, .008), Math.sin(a) * R), q, new T.Vector3(1, 1, 1).multiplyScalar(rnd(.8, 1.25))); im.setMatrixAt(i, m); im.setColorAt(i, k.set(c).offsetHSL(rnd(-.015, .015), 0, rnd(-.07, .09))); }
    const base = mesh(new T.CircleGeometry(.118, 28), std(c, .9), 0, .066, 0, false); base.rotation.x = -Math.PI / 2; o.add(im, base);
  }
  bitGeo(id) { return { aloo: () => new T.IcosahedronGeometry(.015, 0), chana: () => new T.SphereGeometry(.0125, 10, 8), onion: () => new T.BoxGeometry(.015, .007, .012), sev: () => new T.CylinderGeometry(.0024, .0024, .04, 5), meetha: () => new T.SphereGeometry(.012, 10, 8) }[id](); }
  puriMat() { return std('#eda93c', .58, 0, { k: 'puri', rx: 2, ry: 1, side: T.DoubleSide, vertexColors: true, sss: '#ff9a3a', rim: .3, normalScale: new T.Vector2(.42, .42) }); }
  puriGeo(r, seg, open = 0) {
    const g = new T.SphereGeometry(r, seg * 2, seg, 0, Math.PI * 2, open, Math.PI - open), p = g.attributes.position, c = [], v = new T.Vector3(), k = new T.Color();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(), b = Math.sin(n.x * 9 + n.y * 4) * Math.sin(n.y * 8 + 1) * Math.sin(n.z * 7 + 2); v.multiplyScalar(1 + b * .014); v.y *= .92; p.setXYZ(i, v.x, v.y, v.z); const s = T.MathUtils.clamp((.88 + b * .32 + n.y * .1), .5, 1.1); k.setRGB(s, s * (.93 + b * .1), s * .88); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
  }
  // ---------- the puri being made ----------
  makeHeld() {
    this.home = new T.Vector3(0, 1.055, .3); const h = this.held = new T.Group(); h.position.copy(this.home); h.visible = false; const m = this.puriMat();
    this.whole = mesh(this.puriGeo(.092, 30), m); this.shell = mesh(this.puriGeo(.092, 30, .82), m); this.shell.visible = false;
    const inside = mesh(new T.SphereGeometry(.086, 24, 14, 0, 6.3, 1.05, 2.05), std('#a86d24', .9, 0, { side: T.BackSide })); inside.visible = false; this.inside = inside;
    this.water = mesh(new T.CircleGeometry(.06, 32), std('#3f7d20', .05, .1, { cau: .13, rim: .4 }), 0, 0, 0, false); this.water.rotation.x = -Math.PI / 2; this.water.visible = false; this.bits = new T.Group();
    h.add(this.whole, this.shell, inside, this.water, this.bits); this.s.add(h);
  }
  newPuri() { const h = this.held; this.bits.clear(); this.water.visible = this.shell.visible = this.inside.visible = false; this.whole.visible = h.visible = true; h.scale.setScalar(1); h.rotation.set(.42, 0, 0); this.whole.rotation.y = this.shell.rotation.y = rnd(0, 6); this.tw(.22, k => { h.position.lerpVectors(this.pos.puri, this.home, k); h.position.y += Math.sin(k * 3.14) * .16; }); }
  press(v) { if (this.held.visible) this.whole.scale.set(1 + v * .05, 1 - v * .13, 1 + v * .05); }
  crack(broken) {
    this.whole.scale.set(1, 1, 1); this.whole.visible = false; const n = broken ? 14 : 6, m = this.puriMat();
    for (let i = 0; i < n; i++) { const s = mesh(new T.CircleGeometry(rnd(.012, broken ? .04 : .022), 5), m); s.geometry.setAttribute('color', new T.Float32BufferAttribute(new Array(s.geometry.attributes.position.count * 3).fill(.9), 3)); const p = this.held.position.clone().add(new T.Vector3(rnd(-.04, .04), .06, rnd(-.04, .04))), d = new T.Vector3(rnd(-.35, .35), rnd(.4, .9), rnd(-.2, .4)); this.s.add(s); this.tw(.6, k => { const t = k * .6; s.position.set(p.x + d.x * t, Math.max(.96, p.y + d.y * t - 4 * t * t), p.z + d.z * t); s.rotation.set(k * 9, k * 7, 0); }, () => { s.geometry.dispose(); this.s.remove(s); }); }
    if (broken) this.held.visible = false; else this.shell.visible = this.inside.visible = true;
  }
  addFill(id) {
    const g = this.bitGeo(id), m = std(ITEMS[id].color, id === 'meetha' ? .15 : .65), n = id === 'sev' ? 16 : 10, lvl = this.bits.children.length / 10;
    for (let i = 0; i < n; i++) { const b = mesh(g, m), a = rnd(0, 6.28), R = Math.sqrt(Math.random()) * .047, to = new T.Vector3(Math.cos(a) * R, -.012 + lvl * .014 + rnd(0, .014), Math.sin(a) * R), from = this.pos[id].clone().sub(this.home).add(new T.Vector3(rnd(-.03, .03), 0, rnd(-.03, .03))); b.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); this.bits.add(b); b.visible = false; this.tw(.24 + i * .008, k => { b.visible = true; b.position.lerpVectors(from, to, k); b.position.y += Math.sin(k * 3.14) * .13; }); }
  }
  pour(id, v) {
    const on = id != null; this.ladle.visible = this.stream.visible = on; if (!on) return; const c = ITEMS[id].color, p = this.held.position;
    this.ladle.position.set(p.x + .035, p.y + .2, p.z); this.ladle.rotation.z = .7; const top = p.y + .18, y = p.y - .02 + v * .06; this.stream.scale.y = top - y; this.stream.position.set(p.x, (top + y) / 2, p.z); this.stream.material.color.set(c);
    this.water.visible = true; this.water.material.color.set(c); this.water.position.y = -.03 + Math.min(1, v) * .092; this.water.scale.setScalar(.75 + .25 * Math.sin(Math.min(1, v) * 2.2));
  }
  serve(slot, ok) {
    const p = this.people[slot]; const h = this.held, from = h.position.clone(); const to = p ? p.g.position.clone().add(new T.Vector3(0, p.mouthY, .16)) : from; h.visible = false;
    const c = h.clone(); c.visible = true; this.s.add(c); this.tw(.34, k => { c.position.lerpVectors(from, to, k); c.position.y += Math.sin(k * 3.14) * .14; c.scale.setScalar(1 - k * .35); }, () => { this.s.remove(c); if (p) { p.bite(); this.mood(slot, ok ? 1 : -1); } });
  }
  toss() { this.held.visible = false; }
  // ---------- customers ----------
  // Things worn by special customers, pinned to the head so they move with it.
  wear(p, o, dy, z) { if (!p.mouthY) { p.g.updateMatrixWorld(true); p.mouthY = p.bones.Head.getWorldPosition(new T.Vector3()).y + .035; } o.position.set(p.g.position.x, p.mouthY + dy, z); p.g.add(o); p.g.updateMatrixWorld(true); p.bones.Head?.attach(o); }
  shades() { const o = new T.Group(), m = std('#0b0b0d', .12, .4); for (const x of [-.034, .034]) { const l = mesh(new T.SphereGeometry(.027, 18, 12), m, x, 0, 0, false); l.scale.set(1.08, .82, .35); o.add(l); } o.add(mesh(new T.BoxGeometry(.03, .006, .006), m, 0, .006, .004, false)); for (const x of [-.068, .068]) o.add(mesh(new T.BoxGeometry(.004, .008, .09), m, x, .004, -.045, false)); return o; }
  dress(p, sp) {
    const g = p.g;
    if (sp === 'star') { this.wear(p, this.shades(), .068, .142); this.flashes = 0; }
    if (sp === 'neta') [-.4, .4].forEach((x, i) => { const n = ['vikas', 'rahul', 'imran'].filter(q => q !== p.name)[i]; let f; try { f = new Figure(n).walker(); } catch { return; } f.walk(0, 0); f.g.position.set(0, 0, 0); this.wear(f, this.shades(), .068, .142); f.g.position.set(x, 0, -.5); f.g.scale.setScalar(1.05); g.add(f.g); });
    if (sp === 'tour') { const h = new T.Group(), m = std('#d8bf84', .9, 0, { k: 'cloth', rx: 5 }); h.add(mesh(new T.CylinderGeometry(.17, .18, .012, 32), m), mesh(new T.CylinderGeometry(.085, .1, .09, 28), m, 0, .045, 0), mesh(new T.CylinderGeometry(.1, .102, .022, 28), std('#7d1f1f', .8), 0, .016, 0)); this.wear(p, h, .155, .0); }
    if (sp === 'boy') { const r = new T.Group(); r.add(mesh(new T.CylinderGeometry(.004, .004, .2, 8), std('#2f6b2a', .7)), mesh(new T.SphereGeometry(.026, 14, 12), std('#c4122a', .5, 0, { k: 'cloth' }), 0, .11, 0)); r.position.copy(p.hand).add(new T.Vector3(.0, .07, .05)); r.rotation.z = -.2; g.add(r); }
  }
  flashTick(dt) {                       // fans' cameras while a star is here
    const on = this.people.some(p => p?.sp === 'star'); this.flashL ??= (() => { const m = mesh(new T.SphereGeometry(.045, 10, 8), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 9 }), 0, 0, 0, false); m.visible = false; this.s.add(m); return m; })();
    this.flashT = (this.flashT ?? 0) - dt; if (this.flashT < 0) { this.flashL.visible = false; if (on) { if (this.flashT < -.75 - Math.random()) { this.flashT = .09; this.flashL.position.set(rnd(-2, 2), rnd(1.3, 1.75), rnd(-3.4, -2.6)); this.flashL.visible = true; } } else this.flashT = 0; }
  }
  addPerson(slot, badge, sp, want) {
    const p = new Figure(pickName(badge, this.people.filter(Boolean).map(q => q.name), want)).customer(badge === 'vlogger'), x = [-.82, 0, .82][slot], g = p.g; p.seed = rnd(0, 9); this.people[slot] = p; g.traverse(o => { if (o.isMesh) o.userData.person = g; });
    p.sp = sp; if (sp) { this.dress(p, sp); g.traverse(o => { if (o.isMesh) o.userData.person = g; }); }
    const dona = p.plate = this.dona(); dona.visible = false; dona.position.copy(p.lhand).add(new T.Vector3(-.03, .035, .1)); g.add(dona);
    if (badge === 'vlogger') { const h = p.hand; g.add(mesh(new T.BoxGeometry(.075, .15, .009), std('#111', .2, .6), h.x + .02, h.y + .14, h.z + .05), mesh(new T.TorusGeometry(.055, .007, 8, 30), new T.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 1.2 }), h.x + .02, h.y + .27, h.z + .05, false)); }
    this.s.add(g); p.mood(0); const side = x || rnd(-1, 1);
    this.tw(.9, k => { g.position.set(x + Math.sign(side) * (1 - k) * 2.6, Math.abs(Math.sin(k * 12)) * .012, -.93 - (1 - k) * .5); g.rotation.y = -Math.sign(side) * (1 - k) * 1.3; });
  }
  dropPerson(slot) { const p = this.people[slot]; if (!p) return; this.people[slot] = null; const x = p.g.position.x, d = Math.sign(x || rnd(-1, 1)); this.going.push(p); this.tw(1.1, k => { p.g.position.x = x + d * k * 3; p.g.position.z = -.93 - k * .6; p.g.rotation.y = d * Math.min(1, k * 3) * 1.4; }, () => { this.s.remove(p.g); this.going.splice(this.going.indexOf(p), 1); }); }
  clearPeople() { for (const p of this.people) if (p) this.s.remove(p.g); this.people = [null, null, null]; }
  // ---------- the street dog ----------
  dogIn() {
    const g = this.dog = new T.Group(), d = this.dogM = animal('dog'); d.rotation.x = -.5; g.add(d); g.traverse(o => o.userData.dog = true); g.scale.setScalar(1.12);
    this.dogB = {}; d.traverse(o => { if (o.isBone) this.dogB[o.name] = { o, q: o.quaternion.clone() }; }); const x = pick([-.41, .41]); this.s.add(g); this.tw(.5, k => g.position.set(x, -.4 + k * .72, -1.2));
  }
  dogOut() { const g = this.dog; if (!g) return; this.dog = null; const x = g.position.x; this.tw(.5, k => g.position.set(x + k * .3, .32 - k * .9, -1.2 - k * .3), () => this.s.remove(g)); }
  mood(slot, m) { this.people[slot]?.mood(m); }
  // ---------- places ----------
  setPlace(id, { rain } = {}) {
    if (this.place) { this.s.remove(this.place); this.place.traverse(o => { if (o.isSkinnedMesh || o.userData.keep) return; o.geometry?.dispose(); if (o.material) { if (o.material.map && o.material.map !== glow) o.material.map.dispose(); o.material.dispose(); } }); }
    const g = this.place = new T.Group(); this.s.add(g); this.movers = []; this.spin = null; const c = rain ? ['#1a2130', '#39404f', '#5e6372'] : SKY[id];
    this.s.background = canvasTex(4, 512, (x, w, h) => { const q = x.createLinearGradient(0, 0, 0, h); q.addColorStop(0, c[0]); q.addColorStop(.34, c[1]); q.addColorStop(.52, c[2]); q.addColorStop(1, c[2]); x.fillStyle = q; x.fillRect(0, 0, w, h); });
    this.s.fog = new T.Fog(new T.Color(c[1]).lerp(new T.Color(c[2]), .4), 9, 46); this.hemi.color.set(c[1]).lerp(new T.Color('#fff'), .35); this.hemi.intensity = id === 'college' ? .95 : .62; this.rim.color.set(c[2]);
    
    const ground = mesh(new T.PlaneGeometry(90, 60), std(id === 'beach' ? '#a9845c' : id === 'wedding' ? '#2f4a2b' : '#3b3a40', rain ? .5 : .95, 0, { k: id === 'beach' || id === 'wedding' ? 'sand' : 'asphalt', rx: 45, ry: 30, rim: 0, normalScale: new T.Vector2(.6, .6) }), 0, 0, -14, false); ground.rotation.x = -Math.PI / 2; g.add(ground);
    this.wet = null; if (id !== 'beach' && id !== 'wedding') { this.wet = wetGround(768); this.wet.material.uniforms.uWet.value = rain ? 1 : .42; g.add(this.wet); }
    this.fogV = fogVolume(new T.Color(c[1]).multiplyScalar(.55), rain ? .34 : id === 'college' ? .13 : .2, [new T.Vector3(-6.2, 4.3, -5.1), new T.Vector3(6.2, 4.3, -5.1), new T.Vector3(-2, 3.6, -7), new T.Vector3(2.4, 3.6, -7)]); g.add(this.fogV);
    const sprite = (x, y, z, s, col, o = .9) => { const p = new T.Sprite(new T.SpriteMaterial({ map: glow, color: col, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); p.position.set(x, y, z); p.scale.setScalar(s); g.add(p); return p; };
    const string = (x1, x2, y, z, cols, n = 22) => { const im = new T.InstancedMesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial(), n), m = new T.Matrix4(); for (let i = 0; i < n; i++) { const k = i / (n - 1); m.setPosition(x1 + (x2 - x1) * k, y - Math.sin((k * 3 % 1) * 3.14) * .5, z); im.setMatrixAt(i, m); im.setColorAt(i, new T.Color(cols[i % cols.length]).multiplyScalar(1.6)); } g.add(im); };
    const names = { lane: ['Sharma Kirana', 'Tailor', 'Milk Dairy', 'Chemist'], college: ['Xerox', 'Book Depot', 'Hostel', 'Chai Point'], office: ['Tech Park', 'Bank', 'Cafe', 'Metro'], market: ['Saree House', 'Jewellers', 'Mobile Shop', 'Sweets', 'Shoes'], mela: ['Toys', 'Bangles', 'Kulfi', 'Games'], wedding: [], beach: ['Coconut', 'Kulfi'] }[id];
    const facade = (w, h, name, tall) => canvasTex(256, 512, (x, W, H) => {
      const base = pick(['#8a5f4d', '#6f7f8c', '#a98a5f', '#7c5b78', '#5f8078', '#93705a']); x.fillStyle = tall ? '#3a4660' : base; x.fillRect(0, 0, W, H); for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .09})`; x.fillRect(Math.random() * W, Math.random() * H, 3, Math.random() * 46); }
      const cols = tall ? 8 : 4, rows = Math.round(h * (tall ? 1.6 : .85)); for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) { const cw = W / cols, ch = (H - 150) / rows, X = k * cw + cw * .2, Y = r * ch + ch * .18; x.fillStyle = Math.random() < .55 ? pick(['#ffd88a', '#ffc268', '#fff0c9', '#bfe0ff']) : '#1d2230'; x.fillRect(X, Y, cw * .6, ch * .62); x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(X + cw * .28, Y, 3, ch * .62); if (!tall && Math.random() < .4) { x.fillStyle = pick(['#c23b4b', '#e6e1d2', '#2f8f83']); x.fillRect(X, Y + ch * .5, cw * .3, ch * .3); } }
      if (name) { x.fillStyle = pick(['#a81f2b', '#0c5f57', '#22408c', '#7a2b78']); x.fillRect(0, H - 146, W, 46); x.fillStyle = '#ffe9b0'; x.font = '700 30px "Baloo 2",sans-serif'; x.textAlign = 'center'; x.fillText(name, W / 2, H - 112); x.fillStyle = '#ffdca0'; x.fillRect(12, H - 96, W - 24, 96); for (let i = 0; i < 26; i++) { x.fillStyle = pick(['#a5382d', '#285f86', '#d08a22', '#4d7a42', '#74406d']); x.fillRect(16 + (i % 13) * 17.4, H - 88 + (i > 12 ? 40 : 0), 13, 30); } }
    });
    if (id !== 'beach' && id !== 'wedding') { let x = -17, i = 0; while (x < 17) { const tall = id === 'office' && i % 2, w = rnd(2.6, 4), h = tall ? rnd(10, 16) : id === 'mela' ? rnd(2.4, 3) : rnd(4.5, 8), t = facade(w, h, tall ? '' : names[i % names.length], tall), z = -8.2 - rnd(0, 1.4) - (tall ? 5 : 0); const m = mesh(new T.BoxGeometry(w, h, 3), new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: .42, roughness: .9 }), x + w / 2, h / 2, z, false); g.add(m); sprite(x + w / 2, .9, z + 1.7, 3, '#ffb45c', .3); x += w + rnd(.02, .3); i++; } }
    if (id === 'beach') { const sea = mesh(new T.PlaneGeometry(90, 26), std('#2d5f86', .18, .5, { k: 'sand', rx: 14, ry: 5, cau: .02, rim: 1 }), 0, .02, -26, false); sea.rotation.x = -Math.PI / 2; g.add(sea); sprite(3, 3.2, -44, 15, '#ffb060', .95); sprite(3, 3.2, -43.5, 5, '#fff0c0', 1); for (const [x, z] of [[-5.5, -7], [-3.6, -10], [5.2, -8], [7.8, -11]]) { const h = rnd(4.4, 6); const tr = mesh(new T.CylinderGeometry(.09, .16, h, 10), std('#4d3524', .95), x, h / 2, z, false); g.add(tr); for (let k = 0; k < 9; k++) { const l = mesh(new T.PlaneGeometry(.34, 2.1, 1, 6), std('#1f4a2c', .8, 0, { side: T.DoubleSide }), 0, 0, 0, false), p = l.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 1.05; p.setY(i, y); p.setZ(i, -y * y * .28); p.setX(i, p.getX(i) * (1 - y / 2.3)); } l.position.set(x, h, z); l.rotation.set(1.1, 0, 0); l.rotation.order = 'YXZ'; l.rotation.y = k * .7; g.add(l); } } string(-9, 9, 3.6, -6.5, ['#ffd98a']); }
    if (id === 'mela') { const w = this.spin = new T.Group(); w.position.set(3.6, 6.4, -17); for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, sp = mesh(new T.BoxGeometry(.06, 5.6, .06), std('#777', .5, .8), Math.sin(a) * 2.8, Math.cos(a) * 2.8, 0, false); sp.rotation.z = -a; w.add(sp); for (const R of [2.4, 4, 5.6]) { const b = mesh(new T.SphereGeometry(.11, 8, 6), new T.MeshBasicMaterial({ color: new T.Color(['#ff4d6d', '#ffd23f', '#3fd0c9', '#ff9b3f'][k % 4]).multiplyScalar(1.5) }), Math.sin(a) * R, Math.cos(a) * R, .1, false); w.add(b); } } g.add(w); for (let k = 0; k < 4; k++) string(-10, 10, 4.6 - k * .35, -6 - k * 1.3, ['#ff4d6d', '#ffd23f', '#3fd0c9', '#ff9b3f']); }
    if (id === 'wedding') { for (let k = 0; k < 13; k++) { const d = mesh(new T.CylinderGeometry(.75, .95, 6, 18, 1, true), std(k % 2 ? '#a5243f' : '#f0c46a', .8, 0, { emissive: k % 2 ? '#5c0f20' : '#7a5520', emissiveIntensity: .5 }), -10.5 + k * 1.75, 3, -10, false); d.scale.z = .3; g.add(d); } const arch = mesh(new T.TorusGeometry(1.7, .2, 14, 50, Math.PI), std('#e88a1c', .8, 0, { k: 'sand', rx: 8, ry: 2, emissive: '#7a3a00', emissiveIntensity: .5 }), 0, 1.9, -8.4, false); g.add(arch); for (const s of [-1.7, 1.7]) g.add(mesh(new T.CylinderGeometry(.2, .2, 1.9, 14), arch.material, s, .95, -8.4, false)); for (let k = 0; k < 5; k++) string(-10, 10, 5 - k * .25, -4.5 - k * 1.1, ['#ffd98a', '#fff1cc']); for (const x of [-5, -2.5, 2.5, 5]) sprite(x, 2.4, -8, 2.6, '#ffc060', .55); }
    for (const x of [-6.2, 6.2]) { g.add(mesh(new T.CylinderGeometry(.05, .07, 4.4, 10), std('#33363d', .5, .7), x, 2.2, -5.2, false)); sprite(x, 4.35, -5.1, 2.8, '#ffc27a', .85); }
    if (id === 'lane' || id === 'market') string(-8, 8, 3.9, -6.2, id === 'market' ? ['#ffd23f', '#ff6b4d', '#3fd0c9'] : ['#ffd98a']);
    // walkers and traffic in the background
    this.placeId = id; this.crowd();
    if (id === 'lane' || id === 'market') { const c = animal('cow'); if (c) { c.position.set(id === 'lane' ? -2.9 : 3.1, 0, -4.4); c.rotation.y = 1.2; g.add(c); } }
    if (!['wedding', 'mela', 'beach'].includes(id)) for (let i = 0; i < 3; i++) { const o = new T.Group(), y = i % 2 ? '#f2b41b' : '#1f7a4a'; o.add(mesh(new T.BoxGeometry(1.7, .7, .9), std('#1f6b3f', .4, .3), 0, .65, 0, false), mesh(new T.BoxGeometry(1.35, .62, .88), std(y, .5), -.1, 1.3, 0, false), mesh(new T.BoxGeometry(.7, .4, .9), std('#1a2028', .1, .5), .05, 1.25, .02, false)); for (const wx of [-.55, .6]) { const wh = mesh(new T.CylinderGeometry(.22, .22, .95, 18), std('#141414', .8), wx, .22, 0, false); wh.rotation.x = Math.PI / 2; o.add(wh); } const d = i % 2 ? 1 : -1; const l = new T.Sprite(new T.SpriteMaterial({ map: glow, color: '#fff0c8', blending: T.AdditiveBlending, depthWrite: false, transparent: true })); l.position.set(.95, .7, .3); l.scale.setScalar(1.3); o.add(l); o.rotation.y = d > 0 ? 0 : Math.PI; o.position.set(rnd(-14, 14), 0, -6.7 - i * .1); g.add(o); this.movers.push({ o, v: d * rnd(1.8, 3), w: 17 }); }
    if (this.w) this.applyQ(); this.rain = null; if (rain) { const n = 900, a = new Float32Array(n * 6); this.rainV = []; for (let i = 0; i < n; i++) this.rainV.push([rnd(-6, 6), rnd(0, 6), rnd(-9, -.75)]); const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(a, 3)); this.rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#b8c8e0', transparent: true, opacity: .4 })); this.rain.frustumCulled = false; g.add(this.rain); }
  }
  // Real people walking behind the customers. Called again when more characters finish loading.
  crowd() {
    this.movers = this.movers.filter(m => { if (m.fig) this.place.remove(m.o); return !m.fig; }); const names = walkerNames(); if (!names.length) return;
    const n = Math.round({ lane: 4, office: 6, college: 7, market: 8, mela: 9, wedding: 8, beach: 4 }[this.placeId] * (this.quality > 1 ? 1 : .5));
    for (let i = 0; i < n; i++) { const fig = new Figure(names[i % names.length]).walker(), v = rnd(.55, 1) * pick([-1, 1]), o = fig.g; o.rotation.y = v > 0 ? Math.PI / 2 : -Math.PI / 2; o.position.set(rnd(-8, 8), 0, rnd(-6, -3.2)); this.place.add(o); this.movers.push({ o, v, w: 9, fig }); }
  }
  power(on) { this.shaft.visible = on && !this.tall; this.key.intensity = on ? 8.5 : 1.2; this.fill.intensity = on ? 1.5 : .2; this.face.intensity = on ? 1.5 : .5; this.bulbs.forEach(b => b.material.emissiveIntensity = on ? 3.2 : 0); }
  // ---------- plumbing ----------
  tw(d, f, done) { f(0); this.tweens.push({ t: 0, d, f, done }); }
  addHot(o, id) { o.traverse(m => m.userData.item = id); this.hot.push(o); }
  hit(nx, ny) {
    const X = (nx * .5 + .5) * this.w, Y = (.5 - ny * .5) * this.h, far = v => { const q = this.project(v); return Math.hypot(q[0] - X, q[1] - Y); }; if (this.held.visible && far(this.held.position) < Math.max(46, this.w * .055)) return { item: 'held' };
    let n = null, nd = Math.max(30, this.w * .034); for (const k in this.pos) { if (k === 'special' && !this.obj.special.visible) continue; const d = far(this.pos[k]); if (d < nd) { nd = d; n = k; } } if (n) return { item: n };
    let h = this.hitRay(nx, ny); if (h?.item === 'special' && !this.obj.special.visible) h = null; if (h?.item || h?.dog) return h; let b = null, bd = 44; for (const k in this.pos) { if (k === 'special' && !this.obj.special.visible) continue; const d = far(this.pos[k]); if (d < bd) { bd = d; b = k; } } return b ? { item: b } : h;
  }
  hitRay(nx, ny) {
    this.ray.setFromCamera(new T.Vector2(nx, ny), this.cam); const all = this.ray.intersectObjects([...this.hot, ...this.people.filter(Boolean).map(p => p.g), ...(this.dog ? [this.dog] : [])], true)[0]; if (!all) return null;
    if (all.object.userData.dog) return { dog: true }; if (all.object.userData.item) return { item: all.object.userData.item }; const i = this.people.findIndex(p => p && p.g === all.object.userData.person); return i < 0 ? null : { person: i };
  }
  size(w, h) {
    this.w = w; this.h = h; const a = w / h; this.layout(a < .8); const pr = Math.min(devicePixelRatio || 1, [1, 1, 1.4, 2][this.quality]); this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.fx.setPixelRatio(pr); this.fx.setSize(w, h); this.cam.aspect = a;
    const need = 2 * Math.atan(Math.tan(.5) / a) * 57.3; this.cam.fov = this.tall ? T.MathUtils.clamp(2 * Math.atan(.34 / a) * 57.3, 44, 68) : T.MathUtils.clamp(need, 40, 62); this.back = this.tall ? 2.5 : a < 1 ? 1.75 + (1 - a) * 1.1 : 1.55; this.cam.updateProjectionMatrix();
  }
  frame(dt) {
    this.t += dt; const t = this.t; U.uT.value = t; U.uSun.value.copy(this.key.position).sub(this.key.target.position).add(this.v3 ??= new T.Vector3(0, 0, -.4)).normalize().transformDirection(this.cam.matrixWorldInverse);
    for (const w of [...this.tweens]) { w.t += dt; const k = Math.min(1, w.t / w.d); w.f(k); if (k === 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done?.(); } }
    for (const m of this.movers) { m.o.position.x += m.v * dt; if (Math.abs(m.o.position.x) > m.w) m.o.position.x = -Math.sign(m.v) * m.w; if (m.fig) m.fig.walk(t + m.v * 9, Math.abs(m.v) + .5); }
    if (this.dog) { this.dogM.rotation.z = Math.sin(t * 2.1) * .05; this.dogM.rotation.y = Math.sin(t * 1.3) * .12; }
    if (this.spin) this.spin.rotation.z += dt * .12;
    for (const p of [...this.people, ...this.going]) if (p) p.live(t, dt, p.seed);
    if (this.rain) { const a = this.rain.geometry.attributes.position; this.rainV.forEach((v, i) => { v[1] -= dt * 9; if (v[1] < 0) v[1] = 6; a.setXYZ(i * 2, v[0], v[1], v[2]); a.setXYZ(i * 2 + 1, v[0] + .02, v[1] + .17, v[2]); }); a.needsUpdate = true; }
    this.flashTick(dt); const lk = this.look; this.cam.position.set(lk.x * .07 + Math.sin(t * .5) * .006, (this.tall ? 2.35 : 1.86) + lk.y * .03 + Math.sin(t * .8) * .004, this.back); const ly = this.tall ? 1.05 : 1.07, lz = this.tall ? -.3 : -.5; this.filmK = (this.filmK || 0) + ((this.film ? 1 : 0) - (this.filmK || 0)) * Math.min(1, dt * 5); const k = this.filmK, fx = this.film?.x ?? this.filmX ?? 0; this.filmX = fx;
    const pw = this.tall ? .3 : 1; this.cam.position.x += fx * .45 * k * pw; this.cam.position.y -= .12 * k * pw; this.cam.position.z -= .3 * k * pw; this.cam.rotation.z = 0; this.cam.lookAt(lk.x * .05 + fx * .75 * k * (this.tall ? .12 : 1), ly + (this.tall ? .12 : .3) * k, lz); if (k > .01) this.cam.rotateZ(Math.sin(t * .9) * .012 * k);   // slow push-in on the speaker
    if (this.quality > 0) this.fx.render(dt); else this.r.render(this.s, this.cam);
  }
  // 3: everything, 2: no reflection, 1: also no AO, 0: also no fog volume or bloom
  applyQ() { const q = this.quality; this.ao.ao = q > 1; if (this.wet) this.wet.visible = q > 2; this.fogV.visible = q > 0; this.rim.castShadow = q > 1; this.size(this.w, this.h); }
  adapt(ms) { this.slow = this.slow * .96 + ms * .04; if (this.slow > 36 && this.quality > 0 && this.t > (this.nextQ || 3)) { this.quality--; this.nextQ = this.t + 4; this.applyQ(); } }
}
