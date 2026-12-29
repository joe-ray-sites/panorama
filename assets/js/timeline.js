/* The Panorama Timeline: the three timeline pages of the workbook as one line you can travel.
   World units are the workbook's own points, so every mark sits where it is printed. */
import * as T from '../vendor/three.module.min.js';
import D from './tldata.js';
import { D as DATES, SKIP, EXTRA, TICK, SUM, text as dateText } from './tldates.js';
import { board } from './flap.js';

const PAL = {
  light: { bg: '#F3EDE5', sky2: '#EADFCF', r: ['#E6DCCB', '#DDDCC9', '#CDD2BE', '#BCC5AF'], sun: '#D9C49A', line: '#A79C88', lit: '#A9853B', mark: '#3B4736', panel: '#FAF7F2', ink: '#25271F', sub: '#6B5114', ttl: '#25271F', shade: '#5B4E37', sa: .16 },
  dark: { bg: '#151A13', sky2: '#20271C', r: ['#1C2319', '#212A1E', '#273223', '#2D3A29'], sun: '#6B6241', line: '#68715A', lit: '#D3BC83', mark: '#EEE7DC', panel: '#20271C', ink: '#EEE7DC', sub: '#D3BC83', ttl: '#EEE7DC', shade: '#000000', sa: .42 }
};
const v3 = h => new T.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const FOV = 26, TAN = Math.tan(FOV * Math.PI / 360);

/* ---------- lettering: a distance-field atlas, so words stay sharp at any zoom ---------- */
const INF = 1e20;
function edt(f, w, h) {
  const n = Math.max(w, h), g = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  const run = (o, s, len) => {
    v[0] = 0; z[0] = -INF; z[1] = INF; g[0] = f[o];
    for (let q = 1, k = 0, s1 = 0; q < len; q++) { g[q] = f[o + q * s]; const q2 = q * q; do { const r = v[k]; s1 = (g[q] - g[r] + q2 - r * r) / (q - r) / 2; } while (s1 <= z[k] && --k > -1); k++; v[k] = q; z[k] = s1; z[k + 1] = INF; }
    for (let q = 0, k = 0; q < len; q++) { while (z[k + 1] < q) k++; const r = v[k], d = q - r; f[o + q * s] = g[r] + d * d; }
  };
  for (let x = 0; x < w; x++) run(x, w, h); for (let y = 0; y < h; y++) run(y * w, 1, w);
}
function atlas(chars) {
  const F = 52, P = 9, W = 1024, cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d', { willReadFrequently: true });
  c.font = `600 ${F}px Archivo, sans-serif`; c.textBaseline = 'alphabetic'; c.fillStyle = '#000';
  const out = new Uint8Array(W * W), G = {}; let ax = 0, ay = 0, rh = 0;
  for (const ch of chars) {
    const m = c.measureText(ch), adv = m.width / F, l = Math.ceil(m.actualBoundingBoxLeft), r = Math.ceil(m.actualBoundingBoxRight), t = Math.ceil(m.actualBoundingBoxAscent), b = Math.ceil(m.actualBoundingBoxDescent), gw = Math.max(0, l + r), gh = Math.max(0, t + b);
    if (!gw || !gh) { G[ch] = { adv }; continue; }
    const w = gw + P * 2, h = gh + P * 2; if (ax + w > W) { ax = 0; ay += rh; rh = 0; } rh = Math.max(rh, h);
    c.clearRect(0, 0, 96, 96); c.fillText(ch, P + l, P + t); const px = c.getImageData(0, 0, Math.min(96, w), Math.min(96, h)), pw = px.width, o = new Float64Array(w * h).fill(INF), n = new Float64Array(w * h);
    for (let y = 0; y < px.height; y++) for (let x = 0; x < pw; x++) { const a = px.data[(y * pw + x) * 4 + 3] / 255, j = y * w + x; if (a >= 1) { o[j] = 0; n[j] = INF; } else if (a > 0) { const d = .5 - a; o[j] = d > 0 ? d * d : 0; n[j] = d < 0 ? d * d : 0; } }
    edt(o, w, h); edt(n, w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const j = y * w + x, d = Math.sqrt(o[j]) - Math.sqrt(n[j]); out[(ay + y) * W + ax + x] = clamp(Math.round(255 - 255 * (d / P * .5 + .5)), 0, 255); }
    G[ch] = { adv, u: ax / W, v: ay / W, uw: w / W, vh: h / W, x: (-l - P) / F, y: (t + P) / F, w: w / F, h: h / F }; ax += w;
  }
  const tex = new T.DataTexture(out, W, W, T.RedFormat, T.UnsignedByteType); tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return { G, tex };
}

export function create({ root, store, go, icon, esc, still, sessions }) {
  const $ = s => root.querySelector(s), cv = $('#tlCanvas'), card = $('#tlCard'), list = $('#tlListView'), map = $('#tlMap'), hint = $('#tlHint');
  const reduce = () => still.matches, M = D.moves, N = D.nodes, X0 = M[0].x, X1 = M[11].x1;
  const moveAt = x => { let i = 0; while (i < 11 && x >= M[i + 1].x - 23) i++; return i; };
  const label = q => `${q.t} (${q.b})`;
  let gl = null, live = false, raf = 0, W = 1, H = 1, sel = -1, quiz = false, shown = new Set(), dirty = true, listOn = false;
  const view = { x: M[0].x + 80, y: 6, s: 2 }, vel = { x: 0, y: 0 }; let fly = null, tilt = 0, tiltY = 0, last = 0;

  /* ---------- list: the same line as plain text, for screen readers and for devices without WebGL ---------- */
  function buildList() {
    list.innerHTML = `<div class="top"><b>Panorama Timeline</b>${gl ? `<button type="button" class="btn soft" data-back>Back to the line</button>` : ''}</div>` + M.map((q, i) => `<section><h3 id="tll${q.n}">${q.n}. ${esc(label(q))}</h3><p class="sm">${esc(SUM[i])}</p><ul>${N.map((k, j) => k.m === q.n ? `<li><button type="button" data-node="${j}"><b>${esc(k.n)}</b>${k.s ? `<small>${esc(k.s)}</small>` : ''}${/\bBC\b/.test(k.n) ? '' : `<small class="yr">${esc(dateText(DATES[j]))}</small>`}</button></li>` : '').join('')}</ul></section>`).join('') + `<p class="note">Dates marked “About” or “Before” are estimates. They and the one-line summaries were written for this app; the rest of the timeline is from the workbook.</p>`;
  }
  function openList(on) {
    listOn = on; list.hidden = !on; $('#tlList').setAttribute('aria-pressed', on); if (!on) { cv.focus({ preventScroll: true }); wake(); return; }
    closeCard(); buildList(); const h = list.querySelector('#tll' + (moveAt(view.x) + 1)); if (h) list.scrollTop = Math.max(0, h.offsetTop - 70); (list.querySelector('[data-back]') || list.querySelector('button')).focus({ preventScroll: true });
  }
  list.addEventListener('click', e => { if (e.target.closest('[data-back]')) return openList(false); const b = e.target.closest('[data-node]'); if (!b) return; const j = +b.dataset.node; if (gl) { openList(false); select(j); } else study(N[j]); });
  const study = k => go(`study/${k.to.slice(1).split('-')[0]}/${k.to}`);

  /* ---------- scene ---------- */
  function init() {
    let r; try { r = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' }); } catch (e) { return null; }
    const dpr = Math.min(devicePixelRatio || 1, 2); r.setPixelRatio(dpr); r.autoClear = false;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 10, 40000), U = {
      px: { value: 1 }, lit: { value: 0 }, cLine: { value: v3('#000000') }, cLit: { value: v3('#000000') }, cMark: { value: v3('#000000') }, cPanel: { value: v3('#000000') }, cShade: { value: v3('#000000') }, sa: { value: .15 },
      far: { value: 0 }, cInk: { value: v3('#000000') }, cSub: { value: v3('#000000') }, cBg: { value: v3('#000000') }, tex: { value: null }, fade: { value: [1, 1, 1, 0, 0] }, uW: { value: 1 }, t: { value: 0 } };

    /* solids */
    const pos = [], off = [], nor = [], role = [], idx = []; let nv = 0;
    // role: 0 line, 1 mark, 2 panel;  grow: how strongly it holds its size when far away
    const vert = (c, o, n, ro, gr) => { pos.push(c[0], c[1], c[2] || 0); off.push(o[0], o[1], o[2]); nor.push(n[0], n[1], n[2]); role.push(ro, gr); return nv++; };
    function tube(pts, rad, ro) {
      const S = 10, closed = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]; if (closed) pts = pts.slice(0, -1); const n = pts.length, rings = [];
      const dir = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
      for (let i = 0; i < n; i++) {
        const a = i ? dir(pts[i - 1], pts[i]) : closed ? dir(pts[n - 1], pts[0]) : null, b = i < n - 1 ? dir(pts[i], pts[i + 1]) : closed ? dir(pts[n - 1], pts[0]) : null, A = a || b, B = b || a;
        let mx = -(A[1] + B[1]), my = A[0] + B[0]; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const k = Math.min(2.4, 1 / Math.max(.3, mx * -A[1] + my * A[0])), ring = [];
        for (let j = 0; j < S; j++) { const t = j / S * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); ring.push(vert(pts[i], [mx * c * rad * k, my * c * rad * k, s * rad], [mx * c, my * c, s], ro, 1)); } rings.push(ring);
      }
      for (let i = 0; i < (closed ? n : n - 1); i++) { const a = rings[i], b = rings[(i + 1) % n]; for (let j = 0; j < S; j++) { const k = (j + 1) % S; idx.push(a[j], a[k], b[j], a[k], b[k], b[j]); } }
      if (!closed) for (const e of [0, n - 1]) add(new T.SphereGeometry(rad, 10, 7), pts[e], ro, 1);
    }
    function add(g, c, ro, gr, dz) { const p = g.attributes.position, m = g.attributes.normal, b = nv; for (let i = 0; i < p.count; i++) vert([c[0], c[1], dz || 0], [p.getX(i), p.getY(i), p.getZ(i)], [m.getX(i), m.getY(i), m.getZ(i)], ro, gr); if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i); g.dispose(); }
    const soft = (w, h, d, rr) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + rr, y); s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr); s.lineTo(x + w, y + h - rr); s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h); s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr); s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .5, bevelSize: .45, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2); return g; };
    for (const p of D.paths) tube(p, 1.45, 0);
    for (const [a, b, c, d] of D.boxes) { tube([[a, b], [c, b], [c, d], [a, d], [a, b]], 1.35, 0); const g = new T.PlaneGeometry(c - a, d - b); add(g, [(a + c) / 2, (b + d) / 2], 2, 0, -.6); }
    for (const [x, y] of D.dots) add(new T.SphereGeometry(1.05, 10, 7), [x, y], 0, .9);
    for (const [x, y, d] of D.arrows) { const g = new T.ConeGeometry(3.1, 6.4, 18); g.rotateZ({ u: 0, d: Math.PI, l: Math.PI / 2, r: -Math.PI / 2 }[d]); add(g, [x, y], 0, .8); }
    for (const k of N) {
      if (k.k === 'tick') add(soft(1.7, 8.6, 2.6, .8), [k.x, k.y], 1, .72);
      else if (k.k === 'tri') { const g = new T.CylinderGeometry(0, 6.2, 8.4, 4, 1).toNonIndexed(); g.rotateY(Math.PI / 4 + .32); g.computeVertexNormals(); g.translate(0, 1.6, 0); add(g, [k.x, k.y], 1, .72); }
      else if (k.k === 'ring') add(new T.TorusGeometry(4.1, 1.3, 12, 30), [k.x, k.y], 1, .72);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('off', new T.Float32BufferAttribute(off, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('role', new T.Float32BufferAttribute(role, 2)); g.setIndex(idx);
    const VS = sh => `attribute vec3 off;attribute vec2 role;uniform float px;varying vec3 vN;varying float vR,vX;void main(){float k=pow(max(1.,.62/px),role.y);vec3 p=position+off*k;${sh ? 'p.xy+=vec2(1.7,-2.6)*k;p.z=-5.;' : ''}vN=normalize(normalMatrix*normal);vR=role.x;vX=position.x+off.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
    const solid = new T.ShaderMaterial({ uniforms: U, vertexShader: VS(0), fragmentShader: `uniform vec3 cLine,cLit,cMark,cPanel;uniform float lit,far;varying vec3 vN;varying float vR,vX;void main(){vec3 n=normalize(vN);float d=max(0.,dot(n,normalize(vec3(-.45,.75,.62)))),hi=pow(max(0.,dot(n,normalize(vec3(-.25,.5,.9)))),22.);float g=1.-smoothstep(lit-26.,lit+26.,vX);if(vR>1.5){gl_FragColor=vec4(cPanel,1.);return;}vec3 c=mix(cLine,cLit,g);if(vR>.5)c=cMark;gl_FragColor=vec4(c*(.7+.4*d)+hi*(vR>.5?.16:.05),1.);}` });
    const shade = new T.ShaderMaterial({ uniforms: U, vertexShader: VS(1), fragmentShader: `uniform vec3 cShade;uniform float sa,far;varying float vR;void main(){if(vR>1.5)discard;gl_FragColor=vec4(cShade,sa*(1.-far));}`, transparent: true, depthWrite: false, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0, stencilZPass: T.IncrementStencilOp });
    const mS = new T.Mesh(g, shade), mB = new T.Mesh(g, solid); mS.renderOrder = 1; mB.renderOrder = 2; mS.frustumCulled = mB.frustumCulled = false; scene.add(mS, mB);

    /* the sin cycle turns */
    const cyc = N.findIndex(k => k.k === 'cycle'), ringG = new T.Group(), rp = []; { const save = [pos.length, off.length, nor.length, role.length, idx.length, nv]; pos.length = off.length = nor.length = role.length = idx.length = 0; nv = 0;
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, tg = new T.TorusGeometry(16.4, 1.4, 10, 8, Math.PI * 2 / 9 * .62); tg.rotateZ(a); add(tg, [0, 0], 0, 0); }
      { const b = new T.SphereGeometry(2.7, 16, 12); b.translate(16.4, 0, 1); add(b, [0, 0], 1, 0); }
      const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rg.setAttribute('off', new T.Float32BufferAttribute(off, 3)); rg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); rg.setAttribute('role', new T.Float32BufferAttribute(role, 2)); rg.setIndex(idx);
      const rm = solid.clone(); rm.uniforms = { ...U, lit: { value: 0 } }; const mm = new T.Mesh(rg, rm); mm.renderOrder = 2; mm.frustumCulled = false; ringG.add(mm); ringG.position.set(N[cyc].x, N[cyc].y, 0); ringG.userData = rm; scene.add(ringG); }

    /* halo on the open mark */
    const halo = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { c: U.cLit, a: { value: 0 }, t: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float a,t;varying vec2 q;void main(){float r=length(q),w=fwidth(r);float o=smoothstep(.62-w,.62,r)*(1.-smoothstep(.70,.70+w,r));float g=(1.-smoothstep(.1,.66,r))*.22;float p=mix(.7,.98,t);o+=smoothstep(p-w,p,r)*(1.-smoothstep(p+.03,p+.03+w,r))*(1.-t)*.7;gl_FragColor=vec4(c,(o+g)*a);}' })); halo.renderOrder = 3; scene.add(halo);

    /* words */
    const quads = [], add1 = (t, x, y, size, o) => quads.push({ t, x, y, size, ...o });
    for (const l of D.labels) add1(l.t, l.x, l.y, l.c === 2 ? 9.4 : l.s || 7, { a: l.a, c: l.c, n: l.n, r: l.r || 0, lead: l.l });
    M.forEach((q, i) => { const cx = (q.x + q.x1) / 2, w = q.t.split(' '), up = i % 2 === 0; let L = [q.t]; if (q.t.length > 12 && w.length > 1) { let best = 1, bd = 99; for (let j = 1; j < w.length; j++) { const d = Math.abs(w.slice(0, j).join(' ').length - w.slice(j).join(' ').length); if (d < bd) { bd = d; best = j; } } L = [w.slice(0, best).join(' '), w.slice(best).join(' ')]; }
      add1(String(q.n), cx, 0, 1, { a: 'c', c: 3, n: -1, scr: [0, up ? 14 : -31, 23] }); L.forEach((s, j) => add1(s, cx, 0, 1, { a: 'c', c: 4, n: -1, scr: [0, up ? 42 + (L.length - 1 - j) * 13.5 : -47 - j * 13.5, 11.5] })); });
    const set = new Set('. '); quads.forEach(q => { for (const ch of q.t) set.add(ch); }); const { G, tex } = atlas(set); U.tex.value = tex;
    const qp = [], qo = [], qu = [], qc = [], qi = [], span = N.map(() => []); let qn = 0;
    const width = (t, s) => { let w = 0; for (const ch of t) w += G[ch].adv * s; return w; };
    const glyph = (q, ch, gx, gy, s) => { const m = G[ch]; if (!m.w) return; const cr = Math.cos(q.r || 0), sr = Math.sin(q.r || 0), co = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const [a, b] of co) { const x = gx + (m.x + a * m.w) * s, y = gy + (m.y - b * m.h) * s; qp.push(q.x, q.y, .1); qo.push(x * cr - y * sr, x * sr + y * cr); qu.push(m.u + a * m.uw, m.v + b * m.vh); qc.push(q.c, 1); } qi.push(qn, qn + 3, qn + 1, qn + 1, qn + 3, qn + 2); if (q.n >= 0) span[q.n].push(qn); qn += 4; };
    const rects = N.map(() => []);
    for (const q of quads) { const s = q.scr ? q.scr[2] : q.size, w = width(q.t, s); let x = (q.a === 'c' ? -w / 2 : q.a === 'r' ? -w : 0) + (q.scr ? q.scr[0] : 0), y = q.scr ? q.scr[1] : 0; if (q.r) y -= s * .35; if (q.n >= 0) rects[q.n].push([q.x + x, q.y - s * .3, q.x + x + w, q.y + s * .85]);
      for (const ch of q.t) { glyph(q, ch, x, y, s); x += G[ch].adv * s; }
      if (q.lead) { const e = q.lead - q.x - 3; for (x += 2; x < e; x += 2.5) glyph(q, '.', x, y, s); } }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(qp, 3)); tg.setAttribute('off', new T.Float32BufferAttribute(qo, 2)); tg.setAttribute('uv', new T.Float32BufferAttribute(qu, 2)); const qca = new T.Float32BufferAttribute(qc, 2); tg.setAttribute('cls', qca); tg.setIndex(qi);
    const words = new T.Mesh(tg, new T.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: `attribute vec2 off,cls;uniform float px,uW,fade[5];varying vec2 vU;varying float vC,vA;void main(){vU=uv;vC=cls.x;int i=int(cls.x+.5);float f=i==0?fade[0]:i==1?fade[1]:i==2?fade[2]:i==3?fade[3]:fade[4];vA=f*cls.y;float k=i>2?1./px:i==2?max(1.,12.5/(9.4*px)):1.;vec3 p=position;if(i>2){float half_=.5*uW/px;}p.xy+=off*k;if(vA<.004)p.z=1e6;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform sampler2D tex;uniform vec3 cInk,cSub,cBg;varying vec2 vU;varying float vC,vA;void main(){float d=texture2D(tex,vU).r,w=fwidth(d)*.72;float a=smoothstep(.5-w,.5+w,d),h=smoothstep(.12,.5,d)*.6;vec3 c=vC>.5&&vC<1.5||vC>2.5&&vC<3.5?cSub:cInk;float o=max(a,h);gl_FragColor=vec4(mix(cBg,c,a/max(o,.001)),o*vA);if(gl_FragColor.a<.004)discard;}` })); words.renderOrder = 4; words.frustumCulled = false; scene.add(words);

    /* ridges behind the line */
    const B = { res: { value: new T.Vector2(1, 1) }, pan: { value: 0 }, z: { value: 1 }, prog: { value: 0 }, bg: U.cBg, sky2: { value: v3('#000000') }, sun: { value: v3('#000000') }, r: { value: [0, 1, 2, 3].map(() => v3('#000000')) } };
    const bs = new T.Scene(), bc = new T.Camera(); const bm = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: B, depthTest: false, depthWrite: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform vec2 res;uniform float pan,z,prog;uniform vec3 bg,sky2,sun,r[4];float h(float n){return fract(sin(n*127.1)*43758.5453);}float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(i),h(i+1.),f);}float rg(float x,float s){float a=0.,k=.56;for(int i=0;i<4;i++){float v=n1(x+s*float(i+1));a+=k*(1.-abs(v*2.-1.));x*=2.07;k*=.46;}return a;}
      float gr(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 p=gl_FragCoord.xy/res.y;float w=res.x/res.y,x=p.x-w*.5;vec3 c=mix(sky2,bg,smoothstep(.3,.95,p.y));vec2 sc=vec2(mix(.36,-.36,prog)*min(w,1.9),.70);float d=length(vec2(x,p.y)-sc),e=1.5/res.y;c=mix(c,sun,(1.-smoothstep(.115-e,.115+e,d))*.34);c=mix(c,sun,(smoothstep(.135-e,.135,d)-smoothstep(.1375,.1375+e,d))*.55);
      for(int i=0;i<4;i++){float f=float(i),q=(x/z)*(1.1+f*.34)+pan*(.06+f*f*.05)+f*17.3;float y=.34-f*.083+(rg(q,3.1+f*5.)-.62)*(.24-f*.04);float a=1.-smoothstep(y-e,y+e,p.y);vec3 k=i==0?r[0]:i==1?r[1]:i==2?r[2]:r[3];k=mix(k,bg,smoothstep(.0,.22,y-p.y)*.42);c=mix(c,k,a);}
      c+=(gr(gl_FragCoord.xy)-.5)*.022;gl_FragColor=vec4(c,1.);}` })); bm.frustumCulled = false; bs.add(bm);

    const theme = () => { const p = PAL[document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light']; U.cLine.value.copy(v3(p.line)); U.cLit.value.copy(v3(p.lit)); U.cMark.value.copy(v3(p.mark)); U.cPanel.value.copy(v3(p.panel)); U.cShade.value.copy(v3(p.shade)); U.sa.value = p.sa; U.cInk.value.copy(v3(p.ink)); U.cSub.value.copy(v3(p.sub)); U.cBg.value.copy(v3(p.bg)); B.sky2.value.copy(v3(p.sky2)); B.sun.value.copy(v3(p.sun)); p.r.forEach((q, i) => B.r.value[i].copy(v3(q))); r.setClearColor(p.bg); };
    theme();
    const vis = () => { for (let i = 0; i < N.length; i++) { const v = !quiz || shown.has(i) || N[i].k === 'text' ? 1 : 0; for (const q of span[i]) for (let j = 0; j < 4; j++) qca.setY(q + j, v); } qca.needsUpdate = true; };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }); cv.addEventListener('webglcontextrestored', () => wake());
    return { r, scene, cam, U, B, bs, bc, theme, vis, ringG, cyc, halo, rects, dpr };
  }

  /* ---------- camera ---------- */
  const sMin = () => (W - (W < 600 ? 34 : 90)) / (X1 - X0), sMax = 7, home = () => clamp(H / 330, 1.62, 2.75);
  const yMax = () => Math.max(0, 74 - H * .22 / view.s), yMin = () => Math.min(0, -112 + H * .3 / view.s);
  function hold() { view.s = clamp(view.s, sMin(), sMax); const half = W / 2 / view.s, a = X0 - 24, b = X1 + 24; view.x = half * 2 > b - a ? (a + b) / 2 : clamp(view.x, a + Math.min(half, 50), b - Math.min(half, 36)); if (view.s < .5) view.y = mix(0, view.y, clamp((view.s - .3) / .2, 0, 1)); view.y = clamp(view.y, yMin(), yMax()); }
  const toWorld = (px, py) => [view.x + (px - W / 2) / view.s, view.y - (py - H / 2) / view.s];
  function zoomAt(f, px, py) { stop(); const a = toWorld(px, py); view.s = clamp(view.s * f, sMin(), sMax); const b = toWorld(px, py); view.x += a[0] - b[0]; view.y += a[1] - b[1]; hold(); wake(); }
  function flyTo(x, y, s, ms = 900) { vel.x = vel.y = 0; s = clamp(s, sMin(), sMax); if (reduce()) { Object.assign(view, { x, y, s }); hold(); fly = null; wake(); return; } const d = Math.abs(x - view.x) * Math.min(s, view.s) / W; fly = { x0: view.x, y0: view.y, s0: view.s, x, y, s, t0: 0, ms: ms * clamp(.7 + d * .16, .7, 1.9), dip: clamp(1 - d * .11, .34, 1) }; wake(); }
  function stop() { fly = null; vel.x = vel.y = 0; }

  function frame(now) {
    raf = 0; if (!live || !gl || listOn) return; const raw = last ? (now - last) / 1000 : .016, dt = Math.min(.05, raw); last = now; let more = false;
    if (fly) { if (!fly.t0) fly.t0 = now; const t = clamp((now - fly.t0) / fly.ms, 0, 1), e = ease(t), dip = Math.pow(fly.dip, Math.sin(Math.PI * t)); view.s = Math.exp(mix(Math.log(fly.s0), Math.log(fly.s), e)) * dip; view.x = mix(fly.x0, fly.x, e); view.y = mix(fly.y0, fly.y, e); if (t >= 1) { fly = null; hold(); } more = true; }
    else if (!ptr.size && (Math.abs(vel.x) > 4 || Math.abs(vel.y) > 4)) { view.x -= vel.x * dt / view.s; view.y += vel.y * dt / view.s; const k = Math.exp(-dt * 3.4); vel.x *= k; vel.y *= k; hold(); more = true; }
    const want = clamp((fly ? (fly.x - fly.x0) * .0004 * Math.sin(Math.PI * clamp((now - fly.t0) / fly.ms, 0, 1)) : -vel.x * .00009), -.16, .16) * (reduce() ? 0 : 1); tilt += (want - tilt) * Math.min(1, dt * 7); if (Math.abs(tilt - want) > .0006 || Math.abs(tilt) > .0006) more = true;
    const { U, B, cam, r, scene, bs, bc, ringG, halo } = gl, s = view.s, dist = H / 2 / TAN / s, far = clamp((.62 - s) / .22, 0, 1);
    U.px.value = s; U.uW.value = W; U.far.value = far; U.lit.value = s < sMin() * 1.05 ? litAt : (litAt += (view.x - litAt) * (1 - Math.exp(-(reduce() ? 9 : raw) * 6))); if (Math.abs(litAt - view.x) > .5 && s >= sMin() * 1.05) more = true; ringG.userData.uniforms.lit.value = U.lit.value > N[gl.cyc].x ? 1e6 : -1e6;
    const nm = W / 12; U.fade.value = [clamp((s - .62) / .3, 0, 1), clamp((s - .8) / .3, 0, 1), clamp((s - .4) / .14, 0, 1), clamp((.52 - s) / .12, 0, 1), nm > 78 ? clamp((.5 - s) / .12, 0, 1) : clamp((.5 - s) / .1, 0, 1) * clamp((s * 480 - 92) / 24, 0, 1)];
    const oy = (W < 744 ? 4 : 0) / s; cam.aspect = W / H; cam.near = dist * .2; cam.far = dist * 3; cam.updateProjectionMatrix(); const ax = -tilt, ay = .0; cam.position.set(view.x + Math.sin(ax) * dist, view.y + oy + Math.sin(ay) * dist, Math.cos(ax) * dist); cam.lookAt(view.x, view.y + oy, 0);
    const tp = now / 1000, near = Math.abs(view.x - N[gl.cyc].x) < W / 2 / s + 30 && s > .5; if (near && !reduce()) { ringG.rotation.z = -tp * .55; more = true; }
    if (sel >= 0) { const k = N[sel], z = Math.max(k.k === 'cycle' ? 64 : k.k === 'cross' ? 84 : k.k === 'frame' || k.k === 'box' ? 0 : 30, 0); halo.visible = z > 0 && k.k !== 'text'; halo.position.set(k.x, k.y, 1); halo.scale.setScalar(z); halo.material.uniforms.a.value = 1; if (!reduce()) { halo.material.uniforms.t.value = (tp * .6) % 1; more = true; } else halo.material.uniforms.t.value = 1; } else halo.visible = false;
    B.pan.value = view.x / 300; B.z.value = Math.pow(s / 2, .12); B.prog.value = clamp((view.x - X0) / (X1 - X0), 0, 1);
    r.clear(); r.render(bs, bc); r.clearDepth(); r.render(scene, cam); chrome(); dates(now); dirty = false;
    if (more) raf = requestAnimationFrame(frame); else last = 0;
  }
  let litAt = 0;
  const wake = () => { dirty = true; if (!raf && live && gl && !listOn) raf = requestAnimationFrame(frame); };

  /* ---------- header, scrubber ---------- */
  let cm = -1, sv = 0; const tw = $('#tlTitle small'), tb = $('#tlTitle b');
  map.innerHTML = `<div class="rail"><div class="win"></div><div class="fillr"></div>` + M.map((q, i) => `<button type="button" style="left:${((q.x - X0) / (X1 - X0) * 100).toFixed(2)}%" data-m="${i}" aria-label="Movement ${q.n}, ${esc(q.t)}">${q.n}</button>`).join('') + '</div>';
  const win = map.querySelector('.win'), fil = map.querySelector('.fillr'), mb = [...map.querySelectorAll('button')], rail = map.querySelector('.rail');
  function chrome() {
    const i = moveAt(view.x), all = view.s < sMin() * 1.25, key = all ? 100 : i, half = W / 2 / view.s, pc = v => clamp((v - X0) / (X1 - X0) * 100, 0, 100);
    win.style.left = pc(view.x - half) + '%'; win.style.width = pc(view.x + half) - pc(view.x - half) + '%'; fil.style.width = pc(view.x) + '%';
    if (key !== cm) { cm = key; tw.textContent = all ? 'Twelve movements' : `Movement ${M[i].n} of 12`; tb.textContent = all ? 'The whole story' : M[i].t; mb.forEach((b, j) => !all && j === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); $('#tlPrev').disabled = !all && i === 0; $('#tlNext').disabled = !all && i === 11; }
    summary(all ? -1 : i); if (performance.now() - sv > 900) { sv = performance.now(); store.set('tl', `${view.x.toFixed(0)},${view.s.toFixed(2)}`); }
  }
  /* ---------- the date board and the line about each movement ---------- */
  const when = $('#tlWhen'), wq = $('#tlWq'), wn = $('#tlWn'), sum = $('#tlSum'), flap = board($('#tlFlap'), reduce);
  const nameOf = i => { const k = N[i]; if (k.n.startsWith('Haggai')) return 'Haggai, Zechariah, Malachi'; if (k.n.startsWith('OR')) return 'Other views'; if (k.n === '1000') return 'Millennium'; return /^[\d, ]+(BC|$)/.test(k.n) && k.s ? k.s.replace(/[“”]/g, '') : k.n.replace(/[()“”]/g, ''); };
  const stops = N.map((k, i) => SKIP.has(i) ? null : { x: k.x, d: DATES[i], i, n: nameOf(i), t: TICK[i] || DATES[i][1] }).filter(Boolean).concat(EXTRA.map(([x, d, n]) => ({ x, d, i: -1, n, t: d[1] }))).sort((a, b) => a.x - b.x);
  let wx = NaN, wt = 0, rest = 0, wk = '';
  const settle = () => { rest = 0; if (!live) return; const s = sel >= 0 ? { d: DATES[sel], n: nameOf(sel), i: sel } : near1(view.x); tag(s); flap.date(s.d); when.setAttribute('aria-label', `${dateText(s.d)}. ${wn.textContent}`); };
  const near1 = x => stops.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a);
  function tag(s) { const hid = quiz && s.i >= 0 && !shown.has(s.i) && N[s.i].k !== 'text', k = s.d[0] + '|' + (hid ? '' : s.n); if (k === wk) return; wk = k; wq.textContent = s.d[0]; wn.textContent = hid ? '' : s.n; }
  function dates() {
    const all = view.s < sMin() * 1.25; root.classList.toggle('all', all); if (all) { wx = NaN; return; } room();
    if (Math.abs(view.x - wx) < .04 && wt === sel) return;
    const first = isNaN(wx); wx = view.x; wt = sel; clearTimeout(rest); rest = setTimeout(settle, first ? 0 : 170); if (first || reduce()) return;
    const x = view.x, j = stops.findIndex(q => q.x > x), a = stops[j < 0 ? stops.length - 1 : Math.max(0, j - 1)], b = stops[j < 0 ? stops.length - 1 : j], n = near1(x); tag(n);
    if (n.d[3]) flap.date(n.d); else if (a.d[3] || b.d[3] || a === b) flap.year(n.t); else flap.year(mix(a.t, b.t, (x - a.x) / (b.x - a.x)));
  }
  /* the caption and the summary step aside when zoomed-in labels need their place */
  const ext = D.labels.map(q => { const w = q.t.length * (q.s || 9) * .52, x0 = q.a === 'c' ? q.x - w / 2 : q.a === 'r' ? q.x - w : q.x; return [x0, x0 + w, q.y]; });
  function room() {
    const h = W / 2 / view.s, a = view.x - h, b = view.x + h; let lo = 0, hi = 0; for (const e of ext) if (e[1] > a && e[0] < b) { if (e[2] < lo) lo = e[2]; if (e[2] > hi) hi = e[2]; }
    const y = v => H / 2 - (v - view.y) * view.s; root.classList.toggle('low', y(lo - 9) > sum.offsetTop - 4); root.classList.toggle('high', y(hi + 9) < when.offsetTop + when.offsetHeight + 2);
  }
  let sk = -2, st = 0;
  function summary(i) { if (i === sk) return; sk = i; sum.classList.remove('on'); clearTimeout(st); if (i >= 0) st = setTimeout(() => { sum.textContent = SUM[i]; room(); sum.classList.add('on'); }, reduce() ? 0 : 320); }
  const startOf = i => { const s = home(), half = W / 2 / s; return M[i].x + Math.min(half - (W < 744 ? 34 : 70), (M[i].x1 - M[i].x) / 2 + 14); };
  function toMove(i, ms) { closeCard(); i = clamp(i, 0, 11); flyTo(startOf(i), 6, home(), ms); }
  const cur = () => view.s < sMin() * 1.25 ? -1 : moveAt((fly ? fly.x : view.x));
  $('#tlPrev').onclick = () => { const i = cur(); toMove(i > 0 && view.x > startOf(i) + 60 && !fly ? i : i - 1); }; $('#tlNext').onclick = () => toMove(cur() + 1); $('#tlTitle').onclick = () => openList(true); $('#tlTitle').setAttribute('aria-label', 'Choose from the list'); 
  { let dr = null; const X = e => { const b = rail.getBoundingClientRect(); return X0 + clamp((e.clientX - b.left) / b.width, 0, 1) * (X1 - X0); };
    map.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); map.setPointerCapture(e.pointerId); dr = { x: e.clientX, m: false }; });
    map.addEventListener('pointermove', e => { if (!dr) return; if (!dr.m && Math.abs(e.clientX - dr.x) < 6) return; if (!dr.m) { dr.m = true; closeCard(); stop(); if (view.s < .7) view.s = home(); } view.x = X(e); hold(); wake(); });
    map.addEventListener('pointerup', e => { if (dr && !dr.m) { const b = rail.getBoundingClientRect(); let best = 0, bd = 1e9; M.forEach((q, i) => { const d = Math.abs(b.left + (q.x - X0) / (X1 - X0) * b.width - e.clientX); if (d < bd) { bd = d; best = i; } }); toMove(best); } dr = null; }); map.addEventListener('pointercancel', () => { dr = null; });
    map.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0) toMove(+b.dataset.m); }); }

  /* ---------- marks and cards ---------- */
  function pick(px, py) {
    const [wx, wy] = toWorld(px, py), pad = 7 / view.s; let best = -1, bd = 1e9;
    gl.rects.forEach((rs, i) => { if (quiz && !shown.has(i) && N[i].k !== 'text') return; for (const q of rs) if (wx > q[0] - pad && wx < q[2] + pad && wy > q[1] - pad && wy < q[3] + pad) { const d = Math.abs(wx - (q[0] + q[2]) / 2) * .02 / view.s; if (d < bd) { bd = d; best = i; } } });
    if (best >= 0) return best; N.forEach((k, i) => { const r = k.k === 'cycle' ? 22 : k.k === 'frame' ? 50 : k.k === 'cross' ? 20 : 0, d = Math.max(0, Math.hypot(k.x - wx, (k.y - wy) * .8) - r) * view.s; if (d < bd) { bd = d; best = i; } }); return bd < 34 ? best : -1;
  }
  function select(i, fromKey) {
    sel = i; hint.classList.add('off'); if (quiz) { shown.add(i); gl.vis(); wk = ''; } const k = N[i], q = M[k.m - 1];
    card.innerHTML = `<p class="k">Movement ${q.n}, ${esc(q.t)}</p><h2>${esc(k.n)}</h2>${k.s ? `<p class="sub">${esc(k.s)}</p>` : ''}<button type="button" class="icon x" data-x aria-label="Close">${icon('close')}</button><div class="row"><button type="button" class="icon" data-step="-1" aria-label="Previous mark"${i ? '' : ' disabled'}>${icon('prev')}</button><button type="button" class="btn" data-go2>Open in Study</button><button type="button" class="icon" data-step="1" aria-label="Next mark"${i < N.length - 1 ? '' : ' disabled'}>${icon('next')}</button></div>`;
    card.hidden = false; card.setAttribute('aria-live', 'polite'); root.classList.add('card-on'); const s = clamp(view.s, home() * .9, 4), ch = card.offsetHeight + 70; flyTo(k.x, W < 744 ? k.y - (ch / 2 - 34) / s : clamp(k.y, -40, 30) * .4, s, 620); if (!fromKey) return;
  }
  function closeCard() { if (card.hidden) return; const had = card.contains(document.activeElement); card.hidden = true; root.classList.remove('card-on'); sel = -1; if (view.y < yMin() + 1 || W < 744) { if (!fly) flyTo(view.x, 6, view.s, 380); } if (had) cv.focus({ preventScroll: true }); wake(); }
  card.addEventListener('click', e => { const st = e.target.closest('[data-step]'); if (st) { const d = +st.dataset.step; select(clamp(sel + d, 0, N.length - 1)); (card.querySelector(`[data-step="${d}"]:not([disabled])`) || card.querySelector('[data-go2]')).focus({ preventScroll: true }); } else if (e.target.closest('[data-x]')) closeCard(); else if (e.target.closest('[data-go2]')) study(N[sel]); });

  /* ---------- hands ---------- */
  const ptr = new Map(); let tap = null, lastTap = 0, tracks = [];
  const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; try { cv.setPointerCapture(e.pointerId); } catch (x) {} const p = at(e); ptr.set(e.pointerId, p); tap = ptr.size === 1 ? { p, t: performance.now(), m: 0, was: !!fly || Math.hypot(vel.x, vel.y) > 60 } : null; stop(); tracks = [[performance.now(), ...p]]; });
  cv.addEventListener('pointermove', e => {
    const o = ptr.get(e.pointerId), n = at(e); if (!o) { if (e.pointerType === 'mouse' && gl) cv.style.cursor = view.s > .6 && pick(n[0], n[1]) >= 0 ? 'pointer' : ''; return; }
    if (tap) { tap.m = Math.max(tap.m, Math.hypot(n[0] - tap.p[0], n[1] - tap.p[1])); if (tap.m < 6) return; hint.classList.add('off'); tap = { ...tap, m: 99 }; }
    if (ptr.size === 1) { view.x -= (n[0] - o[0]) / view.s; view.y += (n[1] - o[1]) / view.s; ptr.set(e.pointerId, n); tracks.push([performance.now(), ...n]); if (tracks.length > 8) tracks.shift(); }
    else { const q = [...ptr].find(z => z[0] !== e.pointerId)[1], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(n[0] - q[0], n[1] - q[1]), m0 = [(o[0] + q[0]) / 2, (o[1] + q[1]) / 2], m1 = [(n[0] + q[0]) / 2, (n[1] + q[1]) / 2], a = toWorld(...m0); if (d0 > 8) view.s = clamp(view.s * d1 / d0, sMin(), sMax); const b = toWorld(...m1); view.x += a[0] - b[0]; view.y += a[1] - b[1]; ptr.set(e.pointerId, n); hint.classList.add('off'); }
    hold(); wake();
  });
  const up = e => {
    if (!ptr.delete(e.pointerId)) return; const now = performance.now(), p = at(e);
    if (tap && tap.m < 6 && e.type === 'pointerup' && now - tap.t < 600) {
      if (tap.was) { tap = null; return; }
      if (view.s < .62) { const w = toWorld(...p)[0], i = moveAt(w); toMove(i); lastTap = 0; }
      else { const i = pick(...p); if (i >= 0) { if (i === sel) closeCard(); else select(i); lastTap = 0; } else if (now - lastTap < 340) { const f = view.s > home() * 1.5 ? home() / view.s : 1.9, a = toWorld(...p), s = clamp(view.s * f, sMin(), sMax); flyTo(a[0] - (p[0] - W / 2) / s, a[1] + (p[1] - H / 2) / s, s, 420); lastTap = 0; } else { lastTap = now; if (sel >= 0) closeCard(); } }
    } else if (!ptr.size && tracks.length > 2 && !reduce()) { const a = tracks.find(t => now - t[0] < 110), b = tracks[tracks.length - 1]; if (a && b !== a && now - b[0] < 60) { const dt = Math.max(.016, (b[0] - a[0]) / 1000); vel.x = clamp((b[1] - a[1]) / dt, -3600, 3600); vel.y = clamp((b[2] - a[2]) / dt, -900, 900); } }
    tap = null; tracks = []; wake();
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); hint.classList.add('off'); const u = e.deltaMode === 1 ? 16 : 1, dx = e.deltaX * u, dy = e.deltaY * u; if (e.shiftKey && !dx) { stop(); view.x += dy / view.s; hold(); wake(); } else if (!e.ctrlKey && Math.abs(dx) > Math.abs(dy)) { stop(); view.x += dx / view.s; hold(); wake(); } else zoomAt(Math.exp(-clamp(dy, -90, 90) * (e.ctrlKey ? .011 : .0032)), ...at(e)); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange']) cv.addEventListener(t, e => e.preventDefault());
  const nearest = () => { let b = 0, bd = 1e9; N.forEach((k, i) => { const d = Math.abs(k.x - view.x); if (d < bd) { bd = d; b = i; } }); return b; };
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (listOn && gl) openList(false); else closeCard(); e.stopPropagation(); return; } if (e.target !== cv || e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key; let ok = true; hint.classList.add('off');
    if (k === 'ArrowRight') select(sel < 0 ? nearest() : Math.min(N.length - 1, sel + 1), 1); else if (k === 'ArrowLeft') select(sel < 0 ? nearest() : Math.max(0, sel - 1), 1); else if (k === '+' || k === '=' || k === 'ArrowUp') zoomBtn(1.5); else if (k === '-' || k === '_' || k === 'ArrowDown') zoomBtn(1 / 1.5); else if (k === '0') fit(); else if (k === 'Home') toMove(0); else if (k === 'End') toMove(11); else if (k === 'PageDown') toMove(cur() + 1); else if (k === 'PageUp') toMove(cur() - 1); else if (k === 'Enter' && sel >= 0) study(N[sel]); else ok = false; if (ok) e.preventDefault();
  });
  const zoomBtn = f => flyTo(view.x, view.y, (fly ? fly.s : view.s) * f, 320), fit = () => { closeCard(); say('Tap a movement to travel there.', 3600); flyTo((X0 + X1) / 2, 0, sMin(), 1100); };
  $('#tlIn').onclick = () => zoomBtn(1.6); $('#tlOut').onclick = () => zoomBtn(1 / 1.6); $('#tlFit').onclick = () => { if (view.s < sMin() * 1.25) toMove(moveAt(litAt || view.x)); else { litAt = view.x; fit(); } }; $('#tlList').onclick = () => openList(!listOn);
  $('#tlQuiz').onclick = () => { quiz = !quiz; shown.clear(); closeCard(); $('#tlQuiz').setAttribute('aria-pressed', quiz); gl.vis(); wk = ''; wx = NaN; say(quiz ? 'Practice: the names are hidden. Say each one, then tap its mark to check.' : 'All names are showing again.', quiz ? 6000 : 2200); wake(); };
  let ht = 0; function say(t, ms) { hint.textContent = t; hint.classList.remove('off'); clearTimeout(ht); ht = setTimeout(() => hint.classList.add('off'), ms); }

  function size() { const b = root.getBoundingClientRect(); if (!b.width || !gl) return; W = b.width; H = b.height; root.classList.toggle('short', H < 540); root.classList.toggle('tiny', H < 400); gl.r.setSize(W, H, false); gl.B.res.value.set(W * gl.dpr, H * gl.dpr); hold(); wake(); }
  new ResizeObserver(() => { if (live) size(); }).observe(root);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { last = 0; wake(); } });

  let ready = null; const start = () => ready || (ready = (async () => { try { await Promise.race([document.fonts.load('600 52px Archivo', 'Aa“”'), new Promise(r => setTimeout(r, 2500))]); } catch (e) {} gl = init(); root.classList.toggle('no-gl', !gl); if (!gl) { listOn = true; list.hidden = false; buildList(); } })());
  let first = true;
  return {
    async show(arg) {
      live = true; await start(); if (!live || !gl) return; last = 0; size(); const m = clamp(parseInt(arg, 10) || 0, 0, 12);
      if (m) { if (listOn) openList(false); closeCard(); if (first) { view.s = home(); view.x = startOf(m - 1); view.y = 6; litAt = view.x; hold(); } else toMove(m - 1); }
      else if (first) { const sv = String(store.get('tl', '')).split(',').map(Number); if (sv.length === 2 && sv[1] > 0) { view.x = sv[0]; view.s = sv[1]; view.y = 6; litAt = view.x; hold(); } else { view.x = (X0 + X1) / 2; view.y = 0; view.s = sMin(); litAt = X0 - 60; hold(); setTimeout(() => { if (live && !fly && !ptr.size && view.s < sMin() * 1.1) toMove(0, 1500); }, reduce() ? 0 : 1100); } }
      if (first) { clearTimeout(ht); ht = setTimeout(() => hint.classList.add('off'), 7500); } first = false; wake();
    },
    hide() { live = false; cancelAnimationFrame(raf); raf = 0; stop(); store.set('tl', `${view.x.toFixed(0)},${view.s.toFixed(2)}`); },
    theme() { if (gl) { gl.theme(); wake(); } },
    view, select, N, time(n = 20) { const g = gl.r.getContext(), px = new Uint8Array(4); let t = performance.now(); for (let i = 0; i < n; i++) { gl.r.render(gl.bs, gl.bc); gl.r.render(gl.scene, gl.cam); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); } return (performance.now() - t) / n; }
  };
}
