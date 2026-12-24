// Mondo infinito: terreno, cielo, vegetazione e neve. Tutto calcolato sulla GPU.
// "d" e' la distanza percorsa dal Polo Nord; ogni bioma e' centrato su d = i * SEG.
import * as THREE from 'three';

export const SEG = 1100, HOOD = SEG * 4; // da HOOD in poi comincia il quartiere (quartiere.js)
const C = (h) => new THREE.Color(h);
const V = (...a) => new THREE.Vector4(...a);

// ampiezza rilievi, inizio e fine del corridoio piatto, quota base
const SHAPE = [V(30, 24, 95, 0), V(82, 15, 62, -3), V(100, 17, 66, 0), V(20, 24, 120, 0), V(3, 120, 260, 0)];
const ROUGH = [0.45, 0.85, 1, 0.05, 0];

const LOOK = [
  { top: '#050f33', hor: '#34609c', gnd: '#24406e', sky: '#6d95d8', moon: '#bcd4ff', aur: 0.95, fog: 0.0052, snow: 1 },
  { top: '#030b26', hor: '#12616b', gnd: '#123c4c', sky: '#4f9fae', moon: '#b5f0e4', aur: 1.5, fog: 0.0042, snow: 0.45 },
  { top: '#131b3d', hor: '#6c7eae', gnd: '#36456e', sky: '#8a9ed0', moon: '#d9e2ff', aur: 0.0, fog: 0.0066, snow: 1.8 },
  { top: '#1a1658', hor: '#c26a80', gnd: '#5c3160', sky: '#a678bd', moon: '#ffc3a4', aur: 0.0, fog: 0.0044, snow: 0.35 },
  { top: '#070d38', hor: '#8a4f58', gnd: '#4a3348', sky: '#7f80c4', moon: '#ffd0a0', aur: 0.0, fog: 0.0048, snow: 0.7 },
].map((l) => ({ ...l, top: C(l.top), hor: C(l.hor), gnd: C(l.gnd), sky: C(l.sky), moon: C(l.moon) }));

const LOW = ['#dbe8ff', '#4a6a72', '#e3ebff', '#5c6b4c', '#4b4248'].map(C);
const HIGH = ['#ffffff', '#eef8ff', '#ffffff', '#a3946a', '#4b4248'].map(C);
const ROCK = ['#6f86b5', '#2c4450', '#57648c', '#4f5a44', '#40363c'].map(C);

export const U = {
  uS: { value: 0 }, uT: { value: 0 },
  uA: { value: SHAPE }, uR: { value: ROUGH },
  uLow: { value: LOW }, uHigh: { value: HIGH }, uRock: { value: ROCK },
  uTop: { value: C('#000') }, uHor: { value: C('#000') }, uGnd: { value: C('#000') }, uSky: { value: C('#000') },
  uMoonC: { value: C('#000') }, uMoon: { value: new THREE.Vector3(0.42, 0.42, -0.8).normalize() },
  uYaw: { value: 0 }, uMoon0: { value: new THREE.Vector3(0.42, 0.42, -0.8).normalize() },
  uFog: { value: 0.005 }, uAur: { value: 1 }, uStorm: { value: 0 }, uFlash: { value: 0 },
  // zone senza vegetazione ne' case: x, distanza, raggio
  uEx: { value: [new THREE.Vector3(-43, 3880, 47), new THREE.Vector3(46, 4120, 47), new THREE.Vector3(-36, 3010, 17), new THREE.Vector3(0, 9999, 1)] },
};

const LIB = /* glsl */`
uniform float uS,uT,uFog,uFlash; uniform vec4 uA[5]; uniform float uR[5];
uniform vec3 uHor,uGnd,uSky,uMoonC,uMoon;
vec2 bio(float d){ float b=clamp(d/${SEG}.,0.,3.9999); float i=floor(b); return vec2(i,smoothstep(.35,.65,b-i)); }
float river(float d){ return smoothstep(4470.,4490.,d)*(1.-smoothstep(4522.,4542.,d)); }
float H(float x,float d){
  vec2 b=bio(d); int i=int(b.x); vec4 a=mix(uA[i],uA[i+1],b.y); float r=mix(uR[i],uR[i+1],b.y);
  float m=smoothstep(a.y,a.z,abs(x));
  float ridge=(1.-abs(sin(x*.029+1.4*sin(d*.017))))*(.35+.65*(1.-abs(sin(d*.025+1.2*sin(x*.021)))));
  ridge+=.28*(1.-abs(sin(x*.083+d*.041)))*(1.-abs(sin(d*.09-x*.03)));
  float hill=.5+.5*sin(x*.05+d*.03)*cos(d*.043-x*.02);
  float det=sin(x*.23+d*.16)*sin(d*.27-x*.13);
  return a.w+m*a.x*(mix(hill,ridge,r)+det*.05)-river(d)*9.5-step(4396.,d)*.6;
}
vec3 lit(vec3 c,vec3 n){
  float k=max(dot(n,uMoon),0.);
  float f=max(dot(n,normalize(vec3(-.4,.55,.7))),0.);
  return c*(uMoonC*(k*.85+uFlash*1.5)+mix(uGnd,uSky,n.y*.5+.5)*.62+uSky*f*.3);
}
vec3 fogged(vec3 c,float z){ return mix(uHor,c,exp(-uFog*uFog*z*z)); }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;

const LEN = 460;

function terrain() {
  const cell = 5, nx = 92, nz = LEN / cell;
  const g = new THREE.PlaneGeometry(nx * cell, nz * cell, nx, nz);
  g.rotateX(-Math.PI / 2); g.translate(0, 0, 40 - LEN / 2);
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: LIB + /* glsl */`
      varying float vH,vD; varying vec3 vW; varying float vZ;
      void main(){
        vec3 p=position; p.z+=mod(uS,${cell}.);
        vD=uS-p.z; vH=H(p.x,vD); p.y=max(vH,-1.-7.*river(vD));
        vW=p; vec4 v=viewMatrix*vec4(p,1.); vZ=-v.z; gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: LIB + /* glsl */`
      uniform vec3 uLow[5],uHigh[5],uRock[5];
      varying float vH,vD; varying vec3 vW; varying float vZ;
      void main(){
        vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(n.y<0.) n=-n;
        vec2 b=bio(vD); int i=int(b.x);
        vec3 lo=mix(uLow[i],uLow[i+1],b.y),hi=mix(uHigh[i],uHigh[i+1],b.y),ro=mix(uRock[i],uRock[i+1],b.y);
        vec3 c=mix(lo,hi,smoothstep(4.,30.,vH));
        c=mix(ro,c,smoothstep(.5,.78,n.y));
        if(vD>4396. && vD<4640. && abs(vW.x)>12.) c=vec3(.13,.17,.09); else if(vD>=4640.) c=vec3(.2,.175,.175);
        vec3 col;
        if(vH<-.95-7.*river(vD)){
          vec3 V=normalize(cameraPosition-vW);
          vec2 q=vec2(vW.x,vD);
          vec3 wn=normalize(vec3(.09*sin(q.x*.7+uT*1.3+sin(q.y*.4)),1.,.12*sin(q.y*.9-uT*1.6+q.x*.3)));
          float fr=pow(1.-max(dot(V,wn),0.),3.);
          float sp=pow(max(dot(reflect(-V,wn),uMoon),0.),90.);
          col=mix(vec3(.004,.03,.05),uHor*1.1,fr)+uMoonC*sp*2.4;
        } else {
          col=lit(c,n);
          vec2 g=floor(vec2(vW.x,vD)*5.); float s=hash(g);
          float snow=smoothstep(.5,.75,lo.b)*step(vZ,75.);
          col+=snow*step(.991,s)*(.5+.5*sin(uT*3.+s*900.))*.6*(1.-vZ/75.);
          // strada illuminata a Roma
          float city=(b.x>2.5?b.y:0.)*step(vD,4396.); float ax=abs(vW.x);
          if(city>.01 && ax<16.){
            float dash=step(ax,.16)*step(.5,fract(vD/7.));
            float curb=smoothstep(.25,.05,abs(ax-9.));
            float lamp=exp(-pow(length(vec2(ax-9.5,mod(vD,26.)-13.))/6.,2.));
            col+=city*(vec3(.5)*dash*.4+vec3(.3)*curb*.5+vec3(1.,.55,.22)*lamp*.42);
          }
        }
        gl_FragColor=vec4(fogged(col,vZ),1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

function sky() {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop,uHor,uMoon0,uMoonC; uniform float uYaw,uT,uAur,uStorm,uFlash; varying vec3 vD;
      float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
      void main(){
        vec3 d=normalize(vD); float cy=cos(uYaw),sy=sin(uYaw); d.xz=vec2(d.x*cy-d.z*sy,d.x*sy+d.z*cy); float y=max(d.y,0.);
        vec3 c=mix(uHor,uTop,1.-pow(1.-min(y*1.7,1.),3.4));
        float clear=1.-uStorm;
        vec2 sp=vec2(atan(d.x,-d.z)*60.,asin(clamp(d.y,-1.,1.))*60.); vec2 id=floor(sp); float h=hash(id);
        vec2 o=vec2(hash(id+7.),hash(id+13.))*.6+.2; float r=length(fract(sp)-o);
        c+=step(.86,h)*smoothstep(.1*(.4+h*.6),0.,r)*(.6+.4*sin(uT*2.+h*600.))*smoothstep(.04,.3,y)*1.8*clear;
        float md=dot(d,uMoon0); float disc=smoothstep(.9978,.9983,md);
        float crater=noise(d.xy*55.)*.28;
        c=mix(c,uMoonC*(1.55-crater),disc*mix(1.,.25,uStorm));
        c+=uMoonC*(pow(max(md,0.),60.)*.32+pow(max(md,0.),9.)*.1)*(1.-disc);
        if(uAur>.01 && d.y>0.){
          vec3 a=vec3(0.);
          for(int i=0;i<14;i++){
            float k=float(i)/14.; vec2 p=d.xz/(d.y+.22)*(1.+k*.42);
            float w=noise(p*.9+uT*.03)*2.6+noise(p*2.3-uT*.05)*.7;
            float band=pow(1.-abs(sin(p.x*1.05+w+uT*.05)),7.);
            float ray=.55+.45*noise(vec2(p.x*9.+w*3.,uT*.4));
            a+=band*ray*mix(vec3(.05,1.,.55),vec3(.62,.16,1.),k)*(1.-k)*.17;
          }
          c+=a*uAur*smoothstep(.02,.28,y)*smoothstep(1.,.5,y);
        }
        float cl=noise(d.xz/(y+.12)*2.+uT*.1)*.6+noise(d.xz/(y+.12)*5.-uT*.16)*.4;
        c=mix(c,uHor*(.45+cl*.8),uStorm*.75);
        c+=uFlash*vec3(.6,.7,1.)*(.4+cl);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10; return mesh;
}

// Oggetti ripetuti lungo il percorso. dens = densita' per bioma.
export function props(geo, n, dens, place, opt = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', geo.attributes.position); g.setAttribute('color', geo.attributes.color);
  if (geo.index) g.setIndex(geo.index);
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const p = place(i, n);
    a.set([p.x, p.z, p.r ?? Math.random() * 6.28, Math.random()], i * 4);
    b.set([p.sx, p.sy, p.sz ?? p.sx, Math.random()], i * 4);
  }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
  g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uDens: { value: dens } },
    vertexShader: LIB + /* glsl */`
      attribute vec3 color; attribute vec4 iA,iB; uniform float uDens[5]; uniform vec3 uEx[4];
      varying vec3 vC,vW,vL; varying float vZ,vQ;
      void main(){
        float rel=mod(iA.y-uS+40.,${LEN}.)-40.; float d=uS+rel;
        vec2 b=bio(d); int i=int(b.x); float den=mix(uDens[i],uDens[i+1],b.y);
        float y=H(iA.x,d);
        float ok=step(d,4392.)*step(iA.w,den)*step(-.6,y)*step(y,${(opt.maxY ?? 42).toFixed(1)});
        for(int k=0;k<4;k++) ok*=step(uEx[k].z,length(vec2(iA.x-uEx[k].x,d-uEx[k].y)));
        ok*=smoothstep(${LEN - 40}.,${LEN - 90}.,rel);
        vec3 p=position*iB.xyz*ok; vL=position*iB.xyz; vQ=iB.w;
        float c=cos(iA.z),s=sin(iA.z); p.xz=mat2(c,s,-s,c)*p.xz;
        p+=vec3(iA.x,y-.15,-rel);
        vC=color; vW=p; vec4 v=viewMatrix*vec4(p,1.); vZ=-v.z; gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: LIB + /* glsl */`
      varying vec3 vC,vW,vL; varying float vZ,vQ;
      void main(){
        vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));
        vec3 c=vC; vec3 e=vec3(0.);
        ${opt.city ? `
        vec3 w1=vec3(.62,.36,.2),w2=vec3(.55,.24,.17),w3=vec3(.6,.47,.34);
        c*=vQ<.35?w1:(vQ<.65?w2:w3);
        if(abs(n.y)<.5){
          vec3 ln=normalize(cross(dFdx(vL),dFdy(vL)));
          float u=abs(ln.x)>.5?vL.z:vL.x; vec2 q=vec2(u/2.3,vL.y/3.1); vec2 f=fract(q);
          float wi=step(.3,f.x)*step(f.x,.7)*step(.28,f.y)*step(f.y,.78);
          float on=step(.56,hash(floor(q)+floor(vQ*97.)));
          c=mix(c,vec3(.06,.05,.09),wi); e+=wi*on*mix(vec3(1.3,.68,.24),vec3(1.1,.85,.55),vQ)*.75;
          c*=1.-.35*step(.94,f.y);
        } else c=vec3(.42,.36,.38);` : `
        if(vC.r>1.) e=vC*.5;`}
        gl_FragColor=vec4(fogged(lit(min(c,1.),n)+e,vZ),1.);
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}

export function snowfall(n) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { p.set([Math.random(), Math.random(), Math.random()], i * 3); r[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('r', new THREE.BufferAttribute(r, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...U, uAmt: { value: 1 }, uPx: { value: 1 }, uFall: { value: 0 }, uWind: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float r; uniform float uS,uT,uAmt,uPx,uFall,uWind; varying float vA;
      void main(){
        vec3 b=vec3(70.,44.,80.); vec3 q=position*b;
        q.y-=uFall*(.7+r*.6); q.x+=uWind+sin(uT*.7+r*40.)*1.2; q.z+=uS*.9;
        vec3 o=cameraPosition-b*.5-vec3(0.,0.,b.z*.46);
        q=mod(q-o,b)+o;
        vec4 v=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*v;
        gl_PointSize=min((.07+.13*r)*uPx/max(-v.z,1.),uPx*.02);
        vA=step(r,uAmt)*smoothstep(1.5,7.,-v.z)*smoothstep(75.,35.,-v.z);
      }`,
    fragmentShader: `varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.95,.97,1.),smoothstep(.5,.1,d)*vA*.8); }`,
  });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; return mesh;
}

export function createWorld(scene, geos, q) {
  const S = sky(); scene.add(S, terrain());
  const R = Math.random;
  const side = (a, b) => (R() < 0.5 ? -1 : 1) * (a + R() * (b - a));
  const tree = (a, b, s0, s1) => () => { const s = s0 + R() * (s1 - s0); return { x: side(a, b), z: R() * LEN, sx: s * (0.85 + R() * 0.3), sy: s * (0.9 + R() * 0.35) }; };
  scene.add(props(geos.pine, Math.round(1500 * q), [0.85, 0.75, 0.9, 0.05, 0], tree(20, 135, 1.5, 3.4)));
  scene.add(props(geos.cypress, Math.round(420 * q), [0, 0, 0, 0.9, 0.0], tree(19, 110, 1.6, 3)));
  scene.add(props(geos.umbrella, 90, [0, 0, 0, 0.12, 0.8], () => ({ x: side(12, 13.6), z: R() * LEN, sx: 1.2 + R() * 0.5, sy: 1.3 + R() * 0.6 })));
  scene.add(props(geos.house, 90, [0.25, 0.9, 0.35, 0.3, 0], () => { const s = 1.1 + R() * 0.7; return { x: side(20, 48), z: R() * LEN, sx: s, sy: s }; }, { maxY: 13 }));
  const cols = [-118, -100, -83, -67, -52, -38, -24, 24, 38, 52, 67, 83, 100, 118];
  const rows = 27;
  scene.add(props(geos.block, cols.length * rows, [0, 0, 0, 0, 1], (i) => ({
    x: cols[i % cols.length] + (R() - 0.5) * 2, z: (Math.floor(i / cols.length) + 0.5) * (LEN / rows), r: 0,
    sx: 10 + R() * 3, sy: 8 + R() * 13, sz: 11 + R() * 4,
  }), { city: true }));
  const snow = snowfall(Math.round(2600 * q)); scene.add(snow);
  scene.fog = new THREE.FogExp2(0, 0.005);

  const moonLight = new THREE.DirectionalLight('#fff', 2);
  const fill = new THREE.DirectionalLight('#fff', 1);
  const hemi = new THREE.HemisphereLight('#fff', '#fff', 1);
  moonLight.castShadow = true; moonLight.shadow.mapSize.set(1024, 1024); moonLight.shadow.radius = 5;
  Object.assign(moonLight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
  moonLight.shadow.bias = -0.002; moonLight.shadow.normalBias = 0.05;
  scene.add(moonLight, moonLight.target, fill, hemi);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.ShadowMaterial({ opacity: 0.42, color: '#050a24' }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0.04, -12); ground.receiveShadow = true; scene.add(ground);

  const w = { dim: 1, storm: 0, flash: 0, wind: 0, snowMul: 1, ground, snow, moonLight };
  w.update = (s, dt, yaw = 0) => {
    const c0 = Math.cos(yaw), s0 = Math.sin(yaw), m0 = U.uMoon0.value; U.uYaw.value = yaw; U.uMoon.value.set(m0.x * c0 + m0.z * s0, m0.y, -m0.x * s0 + m0.z * c0);
    U.uS.value = s; U.uT.value += dt;
    const b = Math.min(Math.max(s / SEG, 0), 3.9999), i = Math.floor(b);
    let f = Math.min(Math.max((b - i - 0.3) / 0.35, 0), 1); f = f * f * (3 - 2 * f);
    const A = LOOK[i], B = LOOK[i + 1], mix = (k) => A[k] + (B[k] - A[k]) * f;
    for (const [u, k] of [['uTop', 'top'], ['uHor', 'hor'], ['uGnd', 'gnd'], ['uSky', 'sky'], ['uMoonC', 'moon']]) U[u].value.lerpColors(A[k], B[k], f);
    U.uFog.value = mix('fog') * (1 + w.storm * 0.9); U.uAur.value = mix('aur') * (1 - w.storm);
    w.flash = Math.max(0, w.flash - dt * 3.2); U.uFlash.value = w.flash; U.uStorm.value = w.storm;
    scene.fog.color.copy(U.uHor.value); scene.fog.density = U.uFog.value;
    moonLight.color.copy(U.uMoonC.value); moonLight.intensity = (2.3 + w.flash * 4) * w.dim;
    fill.color.copy(U.uSky.value); fill.position.set(-8, 11, 14); fill.intensity = 2.1 * w.dim;
    hemi.color.copy(U.uSky.value); hemi.groundColor.copy(U.uGnd.value); hemi.intensity = 1.9 * w.dim;
    moonLight.position.set(14, 24, -26); moonLight.target.position.set(0, 0, -10);
    const su = snow.material.uniforms;
    su.uAmt.value = Math.min(1, mix('snow') * 0.55 * w.snowMul + w.storm * 0.6);
    su.uFall.value += dt * (2.2 + w.storm * 9); w.wind += dt * w.storm * 16; su.uWind.value = w.wind;
  };
  return w;
}
