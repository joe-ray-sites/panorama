/* Loading screen. The Panorama Timeline, the same one the Timeline page draws, runs past from Genesis to
   Revelation while the land behind it grows slowly out of the ground, with trees and then snow coming last.
   The camera lifts, a circle closes round the view, and the title settles over the ridge.
   The timeline comes to rest with its end at the right edge and stays there until the home page takes over, whose picture has it in the same place (.hero-line, made by tools/mountain/line.html).
   Every frame is a pure function of t (seconds): create(canvas, await load()).renderAt(t). */
import * as THREE from '../vendor/three.module.min.js';
import { FOV, START, TIP, dressed } from './tlshape.js';

/* seconds: the land wakes from left to right over WAKE, each place takes GROW to rise, and the camera stops at REST.
   The timeline runs over RUN, slowing by the same amount every second from its quick start until it stops. */
export const DURATION = 8.9, TITLE = 6.7;
const WAKE = 2.46, GROW = 4.7, REST = 7.4, RUN = [.15, 7];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
const out = (t) => 1 - Math.pow(1 - clamp(t), 3);
const seg = (t, a, b) => clamp((t - a) / (b - a));

/* The land, its colours and its trees are made by tools/mountain/make.py. land.bin holds a grid of heights
   (each a one-byte step from its neighbours), then five bytes a tree, the most visible first. */
const GX = 476, GZ = 351, W = 19, D = 14, Q = .003, NEAR = 8.6;
export async function load({ dark, base = 'assets/' } = {}) {
  const get = async u => { const r = await fetch(base + u); if (!r.ok) throw new Error(u); return r; };
  const pic = async u => { const i = new Image(), o = URL.createObjectURL(await (await get(u)).blob()); i.src = o; try { await i.decode(); } finally { URL.revokeObjectURL(o); } return i; };
  const d = dark ? '-dark' : '', still = pic(`mountain-${innerWidth < innerHeight ? 'tall' : 'wide'}${d}.webp`); still.catch(() => {});
  const [bin, map] = await Promise.all([get('land.bin').then(r => r.arrayBuffer()), pic(`land${d}.webp`)]);
  return { bin: new Uint8Array(bin), map, still };
}

export function create(canvas, data, opt = {}) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  let dpr = Math.min(devicePixelRatio || 1, small ? 3 : 2);
  R.setPixelRatio(dpr);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 80);

  /* ---- sky ---- */
  const U = { uT:{value:0}, uSun:{value:0}, uDark:{value: opt.dark ? 1 : 0}, uAspect:{value:1} };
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
  const N = GX*GZ, H = new Float32Array(N), pos = new Float32Array(N*3), idx = new Uint32Array((GX-1)*(GZ-1)*6), bin = data.bin;
  for (let j = 0, k = 0; j < GZ; j++) for (let i = 0; i < GX; i++, k++) {
    H[k] = (i && j ? H[k-1] + H[k-GX] - H[k-GX-1] : i ? H[k-1] : j ? H[k-GX] : 0) + (bin[k] - 128)*Q;
    pos[k*3] = (i/(GX-1) - .5)*W; pos[k*3+1] = H[k]; pos[k*3+2] = NEAR - j/(GZ-1)*D;
  }
  for (let j = 0, q = 0; j < GZ-1; j++) for (let i = 0; i < GX-1; i++) { const a = j*GX+i; idx[q++]=a; idx[q++]=a+1; idx[q++]=a+GX; idx[q++]=a+1; idx[q++]=a+GX+1; idx[q++]=a+GX; }
  // the same land with its ridges smoothed away, and which way that softer land faces
  const S = H.slice(), low = new Float32Array(N*3);
  for (let pass = 0, B = new Float32Array(N), r = 9; pass < 3; pass++) {
    for (let j = 0; j < GZ; j++) { let sum = 0; const at = i => S[j*GX + Math.min(GX-1, Math.max(0, i))]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < GX; i++) { B[j*GX+i] = sum/(2*r+1); sum += at(i+r+1) - at(i-r); } }
    for (let i = 0; i < GX; i++) { let sum = 0; const at = j => B[Math.min(GZ-1, Math.max(0, j))*GX + i]; for (let j = -r; j <= r; j++) sum += at(j); for (let j = 0; j < GZ; j++) { S[j*GX+i] = sum/(2*r+1); sum += at(j+r+1) - at(j-r); } }
  }
  for (let k = 0; k < N; k++) { const c = W/(GX-1)*2, i = k % GX, up = k >= GX ? S[k-GX] : S[k], dn = k < N-GX ? S[k+GX] : S[k]; low[k*3] = S[k]; low[k*3+1] = (S[k-(i>0)] - S[k+(i<GX-1)])/c; low[k*3+2] = (dn - up)/c; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('low', new THREE.BufferAttribute(low, 3)); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const picture = (img, mip) => { const t = new THREE.Texture(img); t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mip ? 8 : 1; t.needsUpdate = true; R.initTexture(t); return t; };
  const LU = Object.assign({ uMap:{value: picture(data.map, true)} }, U);
  /* How a place grows: the line reaches it, the ground swells into a broad hill, then ridges and peaks push up out of the hill.
     g runs 0 to 1 over GROW seconds; low is the hill's height, y the finished one. */
  const RISE = `uniform float uT; float ease(float x){ x=clamp(x,0.,1.); return x*x*(3.-2.*x); }
    float grown(float x){ float s=acos(clamp(1.-2.*(x+8.)/16.,-1.,1.))/3.14159265; return clamp((uT-.2-s*${WAKE})/${GROW.toFixed(2)},0.,1.); }
    float lift(float y,float low,float g){ return -.34+(low+.34)*ease(g/.8)+(y-low)*ease((g-.22)/.78); }`;
  const AIR = `uniform float uSun,uDark; vec3 air(vec3 c,float d){ c*=mix(vec3(.60,.65,.74),vec3(1.),uSun); return mix(c,mix(vec3(.885,.83,.77),vec3(.25,.24,.2),uDark),smoothstep(8.6,17.,d)*.6); }`;
  const land = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms:LU,
    vertexShader:`${RISE} attribute vec3 low; varying vec2 u; varying float d,g,y; varying vec3 n;
      void main(){ g=grown(position.x); y=position.y; vec3 p=position; p.y=lift(y,low.x,g); n=normalize(vec3(low.y*ease(g/.8)*1.5,1.,low.z*ease(g/.8)*1.5)); u=vec2(p.x/${W}.+.5,(${NEAR}-p.z)/${D}.); vec4 m=modelViewMatrix*vec4(p,1.); d=-m.z; gl_Position=projectionMatrix*m; }`,
    // young land is plain meadow; high ground bares its rock as it climbs, and the snow settles last
    fragmentShader:`${AIR} ${NOISE} uniform sampler2D uMap; varying vec2 u; varying float d,g,y; varying vec3 n;
      void main(){ vec3 pic=texture2D(uMap,u).rgb, meadow=mix(vec3(.47,.485,.285),vec3(.20,.195,.115),uDark), rock=mix(vec3(.50,.455,.39),vec3(.22,.195,.16),uDark);
        float high=smoothstep(.35,.8,y), white=smoothstep(mix(.44,.26,uDark),mix(.60,.36,uDark),pic.b)*high, form=.62+.55*max(0.,dot(normalize(n),vec3(-.78,.50,.37)));
        vec3 young=mix(meadow,rock,high*smoothstep(.25,.6,g))*form;
        vec2 q=vec2(u.x*19.,u.y*14.); float grit=vn(q*vec2(16.,9.))*.45+vn(q*vec2(41.,24.)+7.)*.33+vn(q*90.)*.22; vec3 bare=mix(vec3(.27,.245,.215),vec3(.66,.605,.53),smoothstep(.2,.8,grit))*mix(1.,.5,uDark)*mix(.45,1.12,smoothstep(mix(.4,.24,uDark),mix(.95,.58,uDark),pic.g));
        vec3 c=mix(young,mix(pic,bare,white*(1.-smoothstep(.70,.98,g+(grit-.5)*.12))),mix(.45,1.,smoothstep(.12+.2*high,.62+.2*high,g)));
        c=air(c,d); vec3 mist=mix(vec3(.875,.81,.745),vec3(.25,.24,.2),uDark); gl_FragColor=vec4(mix(c,mist,(1.-smoothstep(0.,.55,g))*smoothstep(1.5,13.,d)*.9),1.); }` }));
  land.frustumCulled = false; scene.add(land);

  /* ---- trees: they come up once the ground under them has risen ---- */
  const max = (bin.length - N)/5 | 0, T = Math.min(max, small ? 20000 : max), kinds = [[], []];
  for (let n = 0, o = N; n < T; n++, o += 5) {
    const x = ((bin[o] | bin[o+1] << 8)/65535 - .5)*W, z = NEAR - (bin[o+2] | bin[o+3] << 8)/65535*D, b = bin[o+4];
    const u = (x/W + .5)*(GX-1), v = (NEAR - z)/D*(GZ-1), i = Math.min(GX-2, u|0), j = Math.min(GZ-2, v|0), a = u-i, c = v-j, k = j*GX+i;
    const on = A => (A[k]*(1-a) + A[k+1]*a)*(1-c) + (A[k+GX]*(1-a) + A[k+GX+1]*a)*c;
    kinds[b >> 3 & 1].push(x, on(H) - .002, z, .010 + (b & 7)*.0045, (b >> 4 & 3)/3, (b >> 6)/3 + n*.618 % 1, on(S));
  }
  const fir = [], oak = [];
  for (let t = 0; t < 2; t++) for (let i = 0; i < 5; i++) { const y = .08 + t*.36, r = .21 - .07*t, a = i*1.2566 + t*.6, b = a + 1.2566; fir.push(Math.cos(a)*r, y, Math.sin(a)*r, 0, t ? 1 : .72, 0, Math.cos(b)*r, y, Math.sin(b)*r); }
  { const g = new THREE.IcosahedronGeometry(.36, 0).attributes.position.array; for (let i = 0; i < g.length; i += 3) oak.push(g[i], g[i+1]*1.1 + .46, g[i+2]); }
  const treeGeo = [fir, oak].map((shape, i) => { const g = new THREE.InstancedBufferGeometry(), b = new THREE.InstancedInterleavedBuffer(new Float32Array(kinds[i]), 7);
    g.setAttribute('position', new THREE.Float32BufferAttribute(shape, 3)); g.setAttribute('ip', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('it', new THREE.InterleavedBufferAttribute(b, 3, 4)); g.instanceCount = kinds[i].length/7;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms:LU,
      vertexShader:`${RISE} ${AIR} attribute vec4 ip; attribute vec3 it; varying vec3 c;
        void main(){ float k=grown(ip.x), f=fract(it.y), up=ease((k-.52-fract(it.y*7.3)*.26)/.22); float a=it.y*9.; vec3 p=position; p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz; float side=clamp(dot(normalize(vec3(p.x,.12,p.z)),vec3(-.83,.43,.34))*.75+.25,0.,1.);
          vec4 m=viewMatrix*vec4(vec3(ip.x,lift(ip.y,it.z,k),ip.z)+p*ip.w*up,1.); gl_Position=projectionMatrix*m;
          vec3 g=${i ? 'mix(vec3(.27,.32,.15),vec3(.50,.47,.22),f)' : 'mix(vec3(.13,.19,.115),vec3(.25,.31,.17),f)'}; g*=mix(.62,1.5,side*it.x)*mix(.62,1.08,position.y); c=air(g*mix(vec3(1.),vec3(.50,.44,.38),uDark),-m.z); }`,
      fragmentShader:`varying vec3 c; void main(){ gl_FragColor=vec4(c,1.); }` })); m.frustumCulled = false; scene.add(m); return g; });

  /* ---- the finished picture: once the camera rests, the same view at full quality fades in over the live one ---- */
  const still = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent:true, depthTest:false, depthWrite:false, uniforms:{ uPic:{value:null}, uMix:{value:0}, uS:{value:1} },
    vertexShader:`varying vec2 v; uniform float uS; void main(){ v=vec2(.5+position.x*.5*uS,uv.y); gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 v; uniform sampler2D uPic; uniform float uMix; void main(){ gl_FragColor=vec4(texture2D(uPic,v).rgb,uMix*smoothstep(0.,.04,v.x)*smoothstep(1.,.96,v.x)); }` }));
  const front = new THREE.Scene(); front.add(still); let shape = 0, seenAt = -1, gone = false;
  data.still.then(img => { if (gone) return; still.material.uniforms.uPic.value = picture(img, false); shape = img.naturalWidth/img.naturalHeight; fit(); }).catch(() => {});
  function fit() { still.material.uniforms.uS.value = shape ? w/h/shape : 1; }

  /* ---- the timeline: the very shape on the Timeline page, travelling past in the sky just above the land, in that page's colours ---- */
  const { scene: over, uniforms: TU, wheel, free } = dressed(opt.dark);
  const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), tc = new THREE.PerspectiveCamera(FOV, 1, 10, 40000);
  function travel(t) {
    const s = Math.min(clamp(w/850, 1.15, 1.9), Math.max(.8, h/480)), dist = h/2/Math.tan(FOV*Math.PI/360)/s, half = w/2/s, to = TIP - half + (w < 600 ? 14 : 28)/s;
    const way = to - (START - half - 8), left = 1 - seg(t, ...RUN), x = to - way*left*left, speed = left < 1 ? 2*way*left/(RUN[1] - RUN[0]) : 0, tilt = Math.min(.2, speed*.00006);
    TU.px.value = s; TU.smear.value = speed/60*.1; wheel.rotation.z = -t*.9;
    tc.aspect = w/h; tc.near = dist*.2; tc.far = dist*3; tc.position.set(x - Math.sin(tilt)*dist, 0, Math.cos(tilt)*dist); tc.lookAt(x, 0, 0);
    // its lowest branch hangs just clear of the horizon, which sits at this share of the height before the land rises
    const y = h*(w < h ? .61 : .645) - 50*s - 6; tc.setViewOffset(w, h, 0, h/2 - y, w, h);
  }

  /* ---- the lens: outside the circle the picture softens and pales ---- */
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent:true, depthTest:false, uniforms:{ uR:{value:9}, uC:{value:new THREE.Vector2()}, uAspect:U.uAspect, uDraw:{value:0}, uPx:{value:.002}, uVeil:{value:0}, uDark:U.uDark, uT:U.uT, uRes:{value:new THREE.Vector2(1,1)} },
    vertexShader:`varying vec2 v; void main(){ v=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 v; uniform float uR,uAspect,uDraw,uPx,uVeil,uDark,uT; uniform vec2 uC,uRes; ${NOISE}
      void main(){ vec2 p=vec2(v.x*uAspect,v.y)-uC; float r=length(p), o=smoothstep(0.,uPx*1.5,r-uR);
        vec3 veil=mix(vec3(.905,.865,.82),vec3(.1,.115,.09),uDark);
        float a=o*uVeil*(.62-.22*smoothstep(0.,1.4,-v.y+.2));
        float th=atan(p.x,-p.y)/6.2831853+.5; float ring=(1.-smoothstep(uPx*.9,uPx*2.1,abs(r-uR)))*step(th,uDraw);
        vec3 c=mix(veil,vec3(1.),ring); float al=max(a,ring*.92);
        gl_FragColor=vec4(c,al); }` }));
  lens.renderOrder = 5; const top = new THREE.Scene(); top.add(lens);

  let w = 1, h = 1;
  function resize(W2, H2) { w = W2 || canvas.clientWidth || innerWidth; h = H2 || canvas.clientHeight || innerHeight; R.setSize(w, h, false); U.uAspect.value = w/h; lens.material.uniforms.uRes.value.set(w*dpr, h*dpr); lens.material.uniforms.uPx.value = 2/h; if (shape) fit(); }
  resize();

  /* where the circle sits, in CSS px; the title markup uses the same numbers */
  function circle() { const r = Math.min(w*.44, h*.36, 330); return { x: w/2, y: h*.46, r }; }

  function renderAt(t) {
    const rise = .5 - .5*Math.cos(Math.PI*seg(t, .6, REST)), closeC = ease(seg(t, 5.8, 7.3)), sun = seg(t, 2.4, REST);
    U.uT.value = t; U.uSun.value = sun;
    const asp = w/h, c = circle();
    // camera: from low and close to a high, level view of the ridge
    const back = asp < 1 ? 11.6 : 10.2;
    cam.aspect = asp; cam.fov = asp < 1 ? 38 : 30;
    cam.position.set(-1.1 + rise*1.35, .42 + rise*1.15, 8.0 + rise*(back - 8.0));
    const lookY = asp < 1 ? 1.75 : 1.5; cam.lookAt(-.1 + rise*.45, .62 + rise*(lookY - .62), -2);
    cam.updateProjectionMatrix();
    travel(t);
    // lens
    const u = lens.material.uniforms; const R0 = Math.hypot(asp, 1) * 1.05, r1 = c.r/(h/2);
    u.uR.value = R0 + (r1 - R0)*closeC; u.uC.value.set(0, -(c.y/(h/2) - 1) * closeC); u.uDraw.value = seg(t, 6, 7.5); u.uVeil.value = closeC;
    // the picture is framed for upright or wide screens (above); it fits only the shape it was made for
    const fits = shape && (shape < 1) === (asp < 1); if (fits && t >= REST && seenAt < 0) seenAt = opt.rest ? t - 1 : t;
    const mix = still.material.uniforms.uMix.value = fits && seenAt >= 0 ? ease(seg(t, seenAt, seenAt + .8)) : 0;
    R.autoClear = false; R.clear(); if (mix < 1 || w/h > shape*.9) R.render(scene, cam); if (mix) R.render(front, oc); R.clearDepth(); R.render(over, tc); R.render(top, oc);
  }
  /* a slow device draws fewer dots rather than fewer frames */
  function lighten() { if (dpr <= 1) return false; dpr = Math.max(1, dpr*.7); R.setPixelRatio(dpr); resize(w, h); return true; }
  return { renderAt, resize, circle, lighten, ready: data.still, renderer: R, dispose() { gone = true; R.dispose(); geo.dispose(); free(); treeGeo.forEach(g => g.dispose()); try { R.forceContextLoss(); } catch (e) {} } };
}
