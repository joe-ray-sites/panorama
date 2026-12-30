/* The solid shape of the Panorama Timeline: its line, marks, branches, boxes and arrows, each where the workbook prints it.
   The Timeline page, the opening and the home picture's line all come from this. World units are the workbook's own points. */
import * as T from '../vendor/three.module.min.js';
import full from './tldata.js';

const D = full;
export const FOV = 26, TIP = Math.max(...D.arrows.map(a => a[0])) + 3.2, CYCLE = D.nodes.find(k => k.k === 'cycle');
/* px: screen dots per unit; smear: how far a mark is drawn out sideways when the line races by */
export const vertex = sh => `attribute vec3 off;attribute vec2 role;uniform float px,smear;varying vec3 vN;varying float vR,vX;void main(){float k=pow(max(1.,.62/px),role.y);vec3 p=position+off*k;${sh ? 'p.xy+=vec2(1.7,-2.6)*k;p.z=-5.;' : ''}if(role.x>.5&&role.x<1.5)p.x+=sign(off.x)*smear;vN=normalize(normalMatrix*normal);vR=role.x;vX=position.x+off.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
export const fragment = `uniform vec3 cLine,cLit,cMark,cPanel;uniform float lit,far,alpha,fill;varying vec3 vN;varying float vR,vX;void main(){vec3 n=normalize(vN);float d=max(0.,dot(n,normalize(vec3(-.45,.75,.62)))),hi=pow(max(0.,dot(n,normalize(vec3(-.25,.5,.9)))),22.);float g=1.-smoothstep(lit-26.,lit+26.,vX);if(vR>1.5){gl_FragColor=vec4(cPanel,alpha*fill);return;}vec3 c=mix(cLine,cLit,g);if(vR>.5)c=cMark;gl_FragColor=vec4(c*(.7+.4*d)+hi*(vR>.5?.16:.05),alpha);}`;

/* The opening leaves out movements 2 and 3, a long straight stretch, and joins 1 to 4 at the dots between movements. */
const [m1, m2, , m4] = D.moves, SKIP = m4.x - m2.x;
export const START = m1.x + SKIP;
const trimmed = () => { const gone = x => x > m2.x - 4 && x < m4.x - 4, at = x => x < m2.x ? x + SKIP : x, keep = (list, i) => list.filter(v => !gone(v[i])).map(v => { v = { ...v }; v[i] = at(v[i]); return v; });
  return { paths: D.paths.filter(p => !gone(p[0][0])).map(p => p.map(([x, y]) => [at(x), y])), boxes: D.boxes, dots: keep(D.dots, 0).map(v => [v[0], v[1]]), arrows: keep(D.arrows, 0).map(v => [v[0], v[1], v[2]]), nodes: keep(D.nodes, 'x') }; };

export function shape(short) {
  const D = short ? trimmed() : full;
  let pos = [], off = [], nor = [], role = [], idx = [], nv = 0;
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
  for (const k of D.nodes) {
    if (k.k === 'tick') add(soft(1.7, 8.6, 2.6, .8), [k.x, k.y], 1, .72);
    else if (k.k === 'tri') { const g = new T.CylinderGeometry(0, 6.2, 8.4, 4, 1).toNonIndexed(); g.rotateY(Math.PI / 4 + .32); g.computeVertexNormals(); g.translate(0, 1.6, 0); add(g, [k.x, k.y], 1, .72); }
    else if (k.k === 'ring') add(new T.TorusGeometry(4.1, 1.3, 12, 30), [k.x, k.y], 1, .72);
  }
  const geometry = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('off', new T.Float32BufferAttribute(off, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('role', new T.Float32BufferAttribute(role, 2)); g.setIndex(idx); pos = []; off = []; nor = []; role = []; idx = []; nv = 0; return g; };
  const line = geometry();
  // the sin cycle is its own piece, because it turns
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, tg = new T.TorusGeometry(16.4, 1.4, 10, 8, Math.PI * 2 / 9 * .62); tg.rotateZ(a); add(tg, [0, 0], 0, 0); }
  { const b = new T.SphereGeometry(2.7, 16, 12); b.translate(16.4, 0, 1); add(b, [0, 0], 1, 0); }
  return { line, cycle: geometry() };
}

/* The timeline dressed for the sky of the opening and the home picture. */
export function dressed(dark) {
  const scene = new T.Scene();
  const hex = h => new T.Vector3(...[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)/255)), { line, cycle } = shape(true);
  const paint = dark ? { line:'#D9BE7C', mark:'#F6F0E6', panel:'#1B2017', shade:'#000000', sa:.42, edge:'#1B2017' } : { line:'#A9853B', mark:'#3B4736', panel:'#FFFFFF', shade:'#5B4E37', sa:.2, edge:'#F6F0E6' };
  const uniforms = { px:{value:1}, smear:{value:0}, alpha:{value:1}, fill:{value:.4}, lit:{value:1e6}, far:{value:0}, sa:{value:paint.sa}, rim:{value:1.5}, cLine:{value:hex(paint.line)}, cLit:{value:hex(paint.line)}, cMark:{value:hex(paint.mark)}, cPanel:{value:hex(paint.panel)}, cShade:{value:hex(paint.shade)} };
  const solid = new T.ShaderMaterial({ uniforms, transparent:true, vertexShader: vertex(0), fragmentShader: fragment });
  const shade = new T.ShaderMaterial({ uniforms, transparent:true, depthWrite:false, vertexShader: vertex(1), fragmentShader:`uniform vec3 cShade; uniform float sa,alpha; varying float vR; void main(){ if(vR>1.5) discard; gl_FragColor=vec4(cShade,sa*alpha); }` });
  // a thin edge in the colour of the sky: unseen up there, it keeps the line clear where the mountain rises behind it
  const edge = new T.ShaderMaterial({ uniforms:{ px:uniforms.px, smear:uniforms.smear, rim:uniforms.rim, c:{value:hex(paint.edge)} }, vertexShader: 'uniform float rim;' + vertex(0).replace('vec3 p=position+off*k;', 'vec3 p=position+off*k+vec3(normal.xy*rim/px,-4.);'), fragmentShader:`uniform vec3 c; varying float vR; void main(){ if(vR>1.5) discard; gl_FragColor=vec4(c,1.); }` });
  const wheel = new T.Mesh(cycle, solid); wheel.position.set(CYCLE.x, CYCLE.y, 0);
  [new T.Mesh(line, shade), new T.Mesh(line, edge), new T.Mesh(line, solid), wheel].forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i; scene.add(m); });
  return { scene, uniforms, wheel, free() { line.dispose(); cycle.dispose(); } };
}
