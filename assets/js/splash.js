/* Loading screen. The workbook's timeline is one line that runs from Genesis to
   Revelation; here that line crosses an empty dawn sky, and the land rises
   under each of its twelve marks as it passes. The camera lifts, a circle closes
   round the view, and the title settles over the ridge.
   Every frame is a pure function of t (seconds): create(canvas).renderAt(t). */
import * as THREE from '../vendor/three.module.min.js';

export const DURATION = 5.4;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
const out = (t) => 1 - Math.pow(1 - clamp(t), 3);
const seg = (t, a, b) => clamp((t - a) / (b - a));

/* ---- noise ---- */
const P = new Uint8Array(512);
{ let s = 20260; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a = Array.from({length:256}, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const G = [[1,0],[-1,0],[0,1],[0,-1],[.7,.7],[-.7,.7],[.7,-.7],[-.7,-.7]];
function n2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, a = X & 255, b = Y & 255;
  const g = (h, dx, dy) => { const q = G[h & 7]; return q[0]*dx + q[1]*dy; };
  const f = (t) => t*t*t*(t*(t*6-15)+10), fu = f(u), fv = f(v);
  const l = (p, q, t) => p + (q - p) * t;
  return l(l(g(P[P[a]+b],u,v), g(P[P[a+1]+b],u-1,v), fu), l(g(P[P[a]+b+1],u,v-1), g(P[P[a+1]+b+1],u-1,v-1), fu), fv);
}
function ridged(x, y, oct) {
  let a = .5, f = 1, s = 0, w = 1;
  for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(n2(x*f, y*f)) * 1.7; n *= n * w; w = clamp(n * 1.7); s += n * a; f *= 2.05; a *= .5; }
  return s;
}
/* the skyline: a twin-topped mountain left of centre with long shoulders */
export function height(x, z) {
  const g = (cx, cz, sx, sz, h) => h * Math.exp(-((x-cx)**2)/(sx*sx) - ((z-cz)**2)/(sz*sz));
  const big = g(-.35, -1.3, 2.5, 2.4, 1.6) + g(1.25, -1.9, 2.3, 2.2, 1.42) + g(4.6, -2.6, 3.4, 2.6, 1.05) + g(-4.8, -2.4, 3.6, 2.6, .92)
            + g(8.6, -3, 3.4, 3, 1.2) + g(-9, -3, 3.6, 3, 1.15);
  const r = ridged(x*.34 + 3.1, z*.34 + 7.7, 6);
  const fine = n2(x*2.6, z*2.6) * .05 + n2(x*6, z*6) * .018;
  const front = clamp((4.6 - z) / 3);
  return (big * (.30 + r * .52) + r * .13 + fine) * (.4 + .6*front) - .3;
}

export function create(canvas, opt = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.keep });
  const dpr = opt.dpr || Math.min(devicePixelRatio || 1, small ? 2 : 1.75);
  R.setPixelRatio(dpr);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 80);

  /* ---- sky ---- */
  const U = { uT:{value:0}, uSun:{value:0}, uDark:{value: opt.dark ? 1 : 0}, uAspect:{value:1}, uGrain:{value: 1} };
  const NOISE = `float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest:false, depthWrite:false, uniforms:U,
    vertexShader:`varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`varying vec2 v; uniform float uT,uSun,uDark,uAspect; ${NOISE}
    float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){
      vec2 p=vec2(v.x*uAspect,v.y);
      vec3 lo=mix(vec3(.875,.795,.715),vec3(.27,.255,.215),uDark), hi=mix(vec3(.925,.9,.875),vec3(.115,.135,.11),uDark), cl=mix(vec3(.968,.945,.922),vec3(.36,.345,.30),uDark), sh=mix(vec3(.77,.745,.725),vec3(.15,.165,.14),uDark);
      vec3 c=mix(lo,hi,smoothstep(.15,.95,v.y));
      float f=fbm(p*vec2(1.7,2.5)+vec2(uT*.012,.3)), g=fbm(p*vec2(3.4,5.)+vec2(uT*.02,3.7));
      c=mix(c,sh,smoothstep(.40,.68,f)*.6*smoothstep(.2,.8,v.y));
      c=mix(c,cl,smoothstep(.44,.62,f*.62+g*.42)*.85);
      c=mix(c,mix(vec3(.95,.86,.76),vec3(.40,.34,.25),uDark),uSun*.32*exp(-6.*pow(v.y-.36,2.)*4.));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`.replace('#include <colorspace_fragment>', '') }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  /* ---- land ---- */
  const NX = opt.nx || (small ? 190 : 250), NZ = opt.nz || (small ? 130 : 160), W = 19, D = 14;
  const pos = new Float32Array(NX*NZ*3), nor = new Float32Array(NX*NZ*3), idx = new Uint32Array((NX-1)*(NZ-1)*6);
  const H = new Float32Array(NX*NZ);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = (i/(NX-1) - .5) * W, z = 8.6 - (j/(NZ-1)) * D; H[k] = height(x, z);
    pos[k*3] = x; pos[k*3+1] = H[k]; pos[k*3+2] = z;
  }
  const sx = W/(NX-1), sz = D/(NZ-1);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const l = H[k - (i>0)], r = H[k + (i<NX-1)], n = H[k - (j>0)*NX], f = H[k + (j<NZ-1)*NX];
    let a = -(r-l)/(2*sx), b = 1, c = (f-n)/(2*sz); const m = Math.hypot(a,b,c); nor[k*3]=a/m; nor[k*3+1]=b/m; nor[k*3+2]=c/m;
  }
  for (let j = 0, q = 0; j < NZ-1; j++) for (let i = 0; i < NX-1; i++) { const a = j*NX+i; idx[q++]=a; idx[q++]=a+1; idx[q++]=a+NX; idx[q++]=a+1; idx[q++]=a+NX+1; idx[q++]=a+NX; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const LU = Object.assign({ uFront:{value:-12}, uLift:{value:1} }, U);
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms:LU,
    vertexShader:`uniform float uFront; varying vec3 n; varying vec3 w; varying float d;
      void main(){ float k=clamp((uFront-position.x)/3.2,0.,1.); k=1.-pow(1.-k,3.);
        vec3 p=position; p.y=mix(-.34,p.y,k); n=normalize(mix(vec3(0,1,0),normal,k)); w=p; vec4 m=modelViewMatrix*vec4(p,1.); d=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader:`uniform float uSun,uDark; varying vec3 n; varying vec3 w; varying float d; ${NOISE}
      void main(){
        vec3 N=normalize(n); float tex=vn(w.xz*9.)*.5+vn(w.xz*27.+4.)*.3+vn(w.xz*70.)*.2;
        N=normalize(N+vec3(tex-.5,0.,tex-.5)*.42);
        vec3 L=normalize(vec3(-.86,.44,.06)); float lam=dot(N,L); float lit=smoothstep(.12,.74,lam)*mix(.35,1.,uSun);
        vec3 deep=mix(vec3(.225,.285,.205),vec3(.085,.115,.08),uDark), green=mix(vec3(.365,.405,.27),vec3(.15,.185,.12),uDark), olive=mix(vec3(.555,.525,.32),vec3(.31,.30,.185),uDark), gold=mix(vec3(.80,.685,.43),vec3(.66,.555,.34),uDark);
        vec3 c=mix(deep,green,smoothstep(-.35,.36,lam)); c=mix(c,olive,smoothstep(.0,.55,lit)); c=mix(c,gold,smoothstep(.5,1.,lit)*.85);
        float bare=smoothstep(.55,.95,w.y+tex*.35-.35)*smoothstep(.4,.62,tex); c=mix(c,mix(vec3(.78,.70,.58),vec3(.5,.45,.36),uDark),bare*.35*lit);
        c*=.82+tex*.36;
        vec3 fog=mix(vec3(.875,.80,.725),vec3(.25,.24,.2),uDark); float a=smoothstep(7.6,14.5,d)*.8; c=mix(c,fog,a);
        gl_FragColor=vec4(c,1.);
      }` }));
  scene.add(land);

  /* ---- the line and its twelve marks (screen-space: always crisp) ---- */
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false });
  const over = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lineMat); over.add(bar);
  const ticks = Array.from({ length: 12 }, () => { const m = new THREE.Mesh(bar.geometry, lineMat.clone()); over.add(m); return m; });
  const lead = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0xb1853a, transparent: true, depthTest: false })); over.add(lead);

  /* ---- the lens: outside the circle the picture softens and pales ---- */
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent:true, depthTest:false, uniforms:{ uR:{value:9}, uC:{value:new THREE.Vector2()}, uAspect:U.uAspect, uDraw:{value:0}, uPx:{value:.002}, uVeil:{value:0}, uDark:U.uDark, uT:U.uT, uRes:{value:new THREE.Vector2(1,1)} },
    vertexShader:`varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 v; uniform float uR,uAspect,uDraw,uPx,uVeil,uDark,uT; uniform vec2 uC,uRes; ${NOISE}
      void main(){ vec2 p=vec2(v.x*uAspect,v.y)-uC; float r=length(p), o=smoothstep(0.,uPx*1.5,r-uR);
        vec3 veil=mix(vec3(.905,.865,.82),vec3(.1,.115,.09),uDark);
        float a=o*uVeil*(.62-.22*smoothstep(0.,1.4,-v.y+.2));
        float th=atan(p.x,-p.y)/6.2831853+.5; float ring=(1.-smoothstep(uPx*.9,uPx*2.1,abs(r-uR)))*step(th,uDraw);
        float g=(h21(gl_FragCoord.xy+fract(uT)*61.)-.5);
        vec3 c=mix(veil,vec3(1.),ring); float al=max(a,ring*.92);
        vec3 gr=vec3(g>0.?1.:0.); float ga=abs(g)*.17;
        float fa=al+ga*(1.-al); gl_FragColor=vec4((c*al+gr*ga*(1.-al))/max(fa,1e-4),fa); }` }));
  lens.renderOrder = 5; const top = new THREE.Scene(); top.add(lens);

  let w = 1, h = 1;
  function resize(W2, H2) { w = W2 || canvas.clientWidth || innerWidth; h = H2 || canvas.clientHeight || innerHeight; R.setSize(w, h, false); U.uAspect.value = w/h; lens.material.uniforms.uRes.value.set(w*dpr, h*dpr); lens.material.uniforms.uPx.value = 2/h; }
  resize();

  /* where the circle sits, in CSS px; the title markup uses the same numbers */
  function circle() { const r = Math.min(w*.44, h*.36, 330); return { x: w/2, y: h*.46, r }; }

  function renderAt(t) {
    const draw = ease(seg(t, .25, 2.75)), rise = ease(seg(t, .5, 4)), closeC = ease(seg(t, 2.7, 3.9)), sun = seg(t, 1.6, 4.4);
    U.uT.value = t; U.uSun.value = sun; LU.uFront.value = -11 + draw * 26;
    const asp = w/h, c = circle();
    // camera: from low and close to a high, level view of the ridge
    const back = asp < 1 ? 11.6 : 10.2;
    cam.aspect = asp; cam.fov = asp < 1 ? 38 : 30;
    cam.position.set(-1.1 + rise*1.35, .42 + rise*1.15, 8.0 + rise*(back - 8.0));
    const lookY = asp < 1 ? 1.75 : 1.5; cam.lookAt(-.1 + rise*.45, .62 + rise*(lookY - .62), -2);
    cam.updateProjectionMatrix();
    // line
    const px = 2/w, py = 2/h, y0 = -(h*.60)*py + 1, L = 0, len = 2, fade = 1 - seg(t, 2.9, 3.7);
    bar.scale.set(Math.max(1e-4, len*draw), 2*py, 1); bar.position.set(-1 + len*draw/2, y0, 0); lineMat.opacity = .95*fade;
    ticks.forEach((m, i) => { const x = -1 + 2*(i + .5)/12, k = out(seg(draw, (i + .5)/12, (i + .5)/12 + .07)); m.scale.set(2*px, 15*py*k + 1e-5, 1); m.position.set(x, y0, 0); m.material.opacity = .95*fade*k; });
    lead.scale.set(4.5*px, 4.5*py, 1); lead.position.set(-1 + 2*draw, y0, 0); lead.material.opacity = draw > .001 && draw < .999 ? 1 : 0;
    // lens
    const u = lens.material.uniforms; const R0 = Math.hypot(asp, 1) * 1.05, r1 = c.r/(h/2);
    u.uR.value = R0 + (r1 - R0)*closeC; u.uC.value.set(0, -(c.y/(h/2) - 1) * closeC); u.uDraw.value = seg(t, 2.9, 4.1); u.uVeil.value = closeC;
    R.autoClear = false; R.clear(); R.render(scene, cam); if (opt.bare) return; R.render(over, oc); R.render(top, oc);
  }
  return { renderAt, resize, circle, duration: DURATION, renderer: R, dispose() { R.dispose(); geo.dispose(); try { R.forceContextLoss(); } catch (e) {} } };
}
