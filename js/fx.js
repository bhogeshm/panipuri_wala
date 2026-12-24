// Realism kit: procedural noise, normal/roughness maps, subsurface, fresnel rim,
// caustics, planar reflection and sliced volumetric fog.
import * as T from 'three';
import { Pass, FullScreenQuad } from '../vendor/jsm/postprocessing/Pass.js';
import { Reflector } from '../vendor/jsm/objects/Reflector.js';

// ---------- procedural noise -> normal + roughness maps ----------
const N = 256;
function lattice(seed) { let s = seed * 9301 + 49297; return Array.from({ length: 4096 }, () => (s = (s * 16807) % 2147483647) / 2147483647); }
function fbm(seed, freq, oct, sx = 1, sy = 1) {           // tileable value noise, 0..1
  const P = lattice(seed), out = new Float32Array(N * N); let amp = 1, sum = 0, f = freq;
  for (let o = 0; o < oct; o++, f *= 2, sum += amp, amp *= .5) {
    const fx = Math.max(1, Math.round(f * sx)), fy = Math.max(1, Math.round(f * sy)), at = (x, y) => P[((x % fx) * 57 + (y % fy) * 131 + o * 977) & 4095];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N * fx, v = y / N * fy, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
      out[y * N + x] += amp * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b);
    }
  }
  return out.map(v => v / sum);
}
function toTex(fill) { const d = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { fill(i, d, i * 4); d[i * 4 + 3] = 255; } const t = new T.DataTexture(d, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
function normalOf(h, k) { return toTex((i, d, o) => { const x = i % N, y = i / N | 0, g = (a, b) => h[((b + N) % N) * N + (a + N) % N], dx = (g(x - 1, y) - g(x + 1, y)) * k, dy = (g(x, y - 1) - g(x, y + 1)) * k, l = Math.hypot(dx, dy, 1); d[o] = (dx / l * .5 + .5) * 255; d[o + 1] = (dy / l * .5 + .5) * 255; d[o + 2] = (1 / l * .5 + .5) * 255; }); }
const roughOf = (h, lo, hi) => toTex((i, d, o) => { const v = (lo + (hi - lo) * h[i]) * 255; d[o] = 255; d[o + 1] = v; d[o + 2] = 255; });
const spec = {                    // seed, frequency, octaves, stretch x/y, bump, roughness range
  puri:    [3, 7, 5, 1, 1, 7, .55, 1],   clay: [5, 9, 5, 1, .5, 5, .75, 1],
  skin:    [7, 46, 2, 1, 1, 1.3, .7, 1], cloth: [9, 60, 2, 1, 1, 3.5, .8, 1],
  steel:   [11, 5, 4, .4, 14, .9, .45, 1], asphalt: [13, 22, 4, 1, 1, 6, .6, 1],
  sand:    [17, 12, 4, 1, 1, 5, .8, 1],  hair: [19, 3, 4, 14, 1, 5, .5, 1],
};
const cache = {};
export function maps(kind, rx = 1, ry = rx) {
  const key = kind + rx + '_' + ry; if (cache[key]) return cache[key]; const s = spec[kind];
  const src = cache['src' + kind] ??= (() => { const h = fbm(s[0], s[1], s[2], s[3], s[4]); return { n: normalOf(h, s[5]), r: roughOf(h, s[6], s[7]) }; })();
  const rep = t => { const c = t.clone(); c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
  return cache[key] = { normalMap: rep(src.n), roughnessMap: rep(src.r) };
}

// ---------- shared light uniforms and the material patch ----------
export const U = { uSun: { value: new T.Vector3(0, 1, 0) }, uSunCol: { value: new T.Color('#ffd0a0') }, uRim: { value: new T.Color('#8fa8ff') }, uT: { value: 0 } };
const CAUSTIC = `float caustic(vec2 p,float t){vec2 i=p;float c=1.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+2));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);}`;
export function patch(m, { rim = 0, sss = null, caustics = 0 } = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uSss: { value: new T.Color(sss || '#000') }, uRimK: { value: rim }, uCau: { value: caustics } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP;uniform vec3 uSun,uSunCol,uRim,uSss;uniform float uRimK,uCau,uT;${CAUSTIC}`)
      .replace('#include <opaque_fragment>', `{
        vec3 V=normalize(vViewPosition);float nl=dot(normal,uSun);
        outgoingLight+=uRim*uRimK*pow(1.-saturate(dot(normal,V)),3.5);
        float wrap=saturate((nl+.55)/1.55)-saturate(nl),thru=pow(saturate(dot(V,-normalize(uSun+normal*.45))),3.);
        outgoingLight+=uSss*(diffuseColor.rgb*.6+.12)*(wrap*.3+thru*.4)*uSunCol;
        if(uCau>0.)outgoingLight+=(diffuseColor.rgb*2.+.15)*uSunCol*uCau*min(1.6,caustic(vOP.xy*uCau*60.+3.,uT*.9));
      }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'pp'; return m;
}

// ---------- planar reflection for the wet street ----------
export function wetGround(size) {
  const r = new Reflector(new T.PlaneGeometry(60, 34), { textureWidth: size, textureHeight: size, multisample: 0, shader: {
    name: 'WetStreet', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uN: { value: null }, uWet: { value: .5 }, uT: U.uT },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vW;void main(){vU=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse,uN;uniform float uWet,uT;varying vec4 vU;varying vec3 vW;
      void main(){vec3 n=texture2D(uN,vW.xz*.55).xyz*2.-1.,b=texture2D(uN,vW.xz*.07).xyz*2.-1.;
      vec2 rp=vec2(sin(vW.x*9.+uT*3.),cos(vW.z*8.-uT*2.6))*.0025*uWet;vec2 o=n.xy*.035+rp;vec4 u=vU;vec3 c=vec3(0.);
      for(int i=-2;i<=2;i++){vec4 q=u;q.xy+=(o+vec2(0.,float(i)*.012))*q.w;c+=texture2DProj(tDiffuse,q).rgb*.2;}
      float puddle=smoothstep(.12-uWet*.5,.42-uWet*.3,b.x+b.y+.2);float f=.06+.94*pow(1.-max(0.,normalize(cameraPosition-vW).y),3.);
      gl_FragColor=vec4(c,clamp(f*mix(.3,1.,puddle)*(.35+uWet),0.,.85)*smoothstep(26.,10.,-vW.z));}` } });
  r.material.uniforms.uT = U.uT; r.material.uniforms.uN.value = maps('asphalt').normalMap; r.material.transparent = true; r.material.depthWrite = false; r.rotation.x = -Math.PI / 2; r.position.set(0, .012, -16); r.renderOrder = -1; return r;
}

// ---------- volumetric fog: noise volume drawn as depth-tested slices, lit by the street lamps ----------
export function fogVolume(color, dens, lamps) {
  const g = new T.Group(), L = Array.from({ length: 4 }, (_, i) => lamps[i] || new T.Vector3(0, -99, 0));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: U.uT, uC: { value: new T.Color(color) }, uD: { value: dens }, uL: { value: L }, uW: { value: new T.Color('#ffc48a') } },
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 w;uniform float uT,uD;uniform vec3 uC,uW,uL[4];
      float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){vec3 p=w*.75+vec3(uT*.16,-uT*.03,uT*.05);float d=n(p)*.6+n(p*2.1)*.28+n(p*4.3)*.12;d=smoothstep(.28,.85,d)*exp(-w.y*.32)*uD;
      float s=0.;for(int i=0;i<4;i++){vec3 q=w-uL[i];float r=length(q);s+=.5/(1.+r*r*.9)+smoothstep(.35,0.,length(q.xz)/max(.3,-q.y+.3)-.35)*step(q.y,0.)*.22;}
      gl_FragColor=vec4(uC+uW*s*.55,clamp(d*(.6+s),0.,.5));}` });
  for (let i = 0; i < 9; i++) { const p = new T.Mesh(new T.PlaneGeometry(34, 8), m); p.position.set(0, 4, -9.4 + i * .85); p.renderOrder = 5 + i; g.add(p); }
  return g;
}
// Light shaft under the cart lamp.
export function shaft() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: U.uT, uK: { value: 1 } },
    vertexShader: 'varying vec2 v;varying vec3 n,e;void main(){v=uv;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec2 v;varying vec3 n,e;uniform float uT,uK;void main(){float f=pow(abs(dot(normalize(n),normalize(e))),2.2);float d=.8+.2*sin(v.x*40.+uT*.7)*sin(v.y*13.-uT*.4);gl_FragColor=vec4(1.,.76,.45,f*v.y*v.y*.035*d*uK);}' });
  return new T.Mesh(new T.CylinderGeometry(.12, 1.15, 1.7, 40, 1, true), m);
}

// ---------- ambient occlusion (half-res, from depth) and depth of field, combined into the frame ----------
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class AORenderPass extends Pass {
  constructor(scene, cam) {
    super(); this.scene = scene; this.cam = cam; this.ao = true; this.needsSwap = true;
    this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4, depthTexture: new T.DepthTexture(4, 4) });
    this.art = new T.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.m = new T.ShaderMaterial({ vertexShader: VS, uniforms: { d: { value: null }, P: { value: new T.Matrix4() }, I: { value: new T.Matrix4() }, r: { value: new T.Vector2() } }, fragmentShader: `varying vec2 v;uniform sampler2D d;uniform mat4 P,I;uniform vec2 r;
      vec3 pos(vec2 u){vec4 q=I*vec4(vec3(u,texture2D(d,u).x)*2.-1.,1.);return q.xyz/q.w;}
      void main(){vec3 p=pos(v);if(p.z<-9.){gl_FragColor=vec4(1.);return;}
      vec3 a=pos(v+vec2(r.x,0.))-p,b=p-pos(v-vec2(r.x,0.)),c=pos(v+vec2(0.,r.y))-p,e=p-pos(v-vec2(0.,r.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(e.z)?c:e));
      float an=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),o=0.;
      for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,t=an+float(i)*2.4;vec2 s=vec2(cos(t),sin(t))*k*.13*P[1][1]/-p.z*.5*vec2(r.x/r.y,1.);vec3 w=pos(v+s)-p;float l=length(w);o+=max(0.,dot(w/max(l,1e-4),n)-.12)*smoothstep(.22,.02,l);}
      gl_FragColor=vec4(vec3(clamp(1.-o/14.*2.6,0.,1.)),1.);}` });
    this.c = new T.ShaderMaterial({ vertexShader: VS, uniforms: { t: { value: null }, a: { value: null }, r: this.m.uniforms.r, k: { value: 1 }, d: this.m.uniforms.d, I: this.m.uniforms.I, z: { value: .011 }, asp: { value: 1 } }, fragmentShader: `varying vec2 v;uniform sampler2D t,a,d;uniform vec2 r;uniform float k,z,asp;uniform mat4 I;
      float dep(vec2 u){vec4 q=I*vec4(vec3(u,texture2D(d,u).x)*2.-1.,1.);return -q.z/q.w;}
      float coc(float x){return smoothstep(3.5,8.5,x)*z;}
      void main(){vec4 c=texture2D(t,v);float w=coc(dep(v));
      if(w>.0004){vec3 m=c.rgb;float n=1.;for(int i=0;i<28;i++){float f=sqrt((float(i)+.5)/28.),g=float(i)*2.4;vec2 u=v+vec2(cos(g)/asp,sin(g))*f*w;float e=smoothstep(3.2,4.,dep(u));vec3 q=min(texture2D(t,u).rgb,vec3(6.));e*=1.+dot(q,vec3(.25));m+=q*e;n+=e;}c.rgb=m/n;}
      float s=0.;for(int x=0;x<4;x++)for(int y=0;y<4;y++)s+=texture2D(a,v+(vec2(x,y)-1.5)*r).x;
      float o=mix(1.,s/16.,k);gl_FragColor=vec4(c.rgb*mix(vec3(o),vec3(1.),(1.-o)*vec3(.3,.12,.08)),1.);}` });
    this.q1 = new FullScreenQuad(this.m); this.q2 = new FullScreenQuad(this.c);
  }
  setSize(w, h) { this.rt.setSize(w, h); const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); this.art.setSize(a, b); this.m.uniforms.r.value.set(1 / a, 1 / b); }
  render(R, write) {
    R.setRenderTarget(this.rt); R.clear(); R.render(this.scene, this.cam);
    const u = this.m.uniforms; u.d.value = this.rt.depthTexture; u.P.value.copy(this.cam.projectionMatrix); u.I.value.copy(this.cam.projectionMatrixInverse); this.c.uniforms.asp.value = this.cam.aspect;
    if (this.ao) { R.setRenderTarget(this.art); this.q1.render(R); }
    this.c.uniforms.t.value = this.rt.texture; this.c.uniforms.a.value = this.art.texture; this.c.uniforms.k.value = this.ao ? 1 : 0;
    R.setRenderTarget(this.renderToScreen ? null : write); this.q2.render(R);
  }
}
