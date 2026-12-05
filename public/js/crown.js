// Couronne en or 3D (Three.js), construite entièrement en code : bandeau, joncs, pierres, perles.
import * as THREE from 'three';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (t, a, b) => clamp((t - a) / (b - a));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const outExpo = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));
const outBack = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

const PEAKS = 5;
const R = 1.25;   // rayon du bandeau
const T = 0.07;   // épaisseur
const H0 = 0.52;  // hauteur de base
const topY = (a) =>
  H0 + 0.95 * Math.pow(0.5 + 0.5 * Math.cos(a * PEAKS), 2.6) + 0.26 * Math.pow(0.5 + 0.5 * Math.cos(a * PEAKS + Math.PI), 8);

// Bandeau découpé en pointes, avec une vraie épaisseur (4 surfaces).
function bandGeometry(seg = 480) {
  const pos = [];
  const index = [];
  const P = (r, y) => (a) => [Math.sin(a) * r, typeof y === 'function' ? y(a) : y, Math.cos(a) * r];
  const strip = (f0, f1) => {
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(...f0(a), ...f1(a));
    }
    for (let i = 0; i < seg; i++) {
      const v = base + i * 2;
      index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  };
  const ri = R - T;
  strip(P(R, 0), P(R, topY));     // face extérieure
  strip(P(R, topY), P(ri, topY)); // tranche haute
  strip(P(ri, topY), P(ri, 0));   // face intérieure
  strip(P(ri, 0), P(R, 0));       // tranche basse
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(240,210,150,0.42)');
  g.addColorStop(0.2, 'rgba(225,190,125,0.22)');
  g.addColorStop(0.45, 'rgba(214,176,106,0.07)');
  g.addColorStop(0.7, 'rgba(214,176,106,0.015)');
  g.addColorStop(1, 'rgba(214,176,106,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Studio de joaillier : fond sombre + grands panneaux lumineux => reflets contrastés sur l'or.
function studioEnvironment() {
  const env = new THREE.Scene();
  env.background = new THREE.Color('#3a4260');
  const panel = (w, h, color, intensity, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    env.add(m);
  };
  panel(14, 6, '#fff3dc', 2.6, [0, 6, 1]);        // plafond
  panel(5, 10, '#ffffff', 2.2, [-7, 1, 3]);       // softbox gauche
  panel(4, 9, '#ffe2b0', 1.8, [7, 0, 3]);         // softbox droite chaude
  panel(12, 3, '#ffffff', 1.8, [0, -1, 7]);       // bande frontale
  panel(14, 6, '#c9a15a', 0.9, [0, -6, 0]);       // sol doré (rebond chaud)
  panel(8, 5, '#3a5be0', 1.2, [0, 0, -7]);        // fond bleu
  panel(2, 2, '#ffffff', 6, [3, 4, -6]);          // point d'éclat
  return env;
}

export function createCrown(canvas, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studioEnvironment(), 0.02).texture;

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0, 8);

  // Lumières : une clé chaude (qui balaie pour l'éclat) et un contre-jour bleu.
  const key = new THREE.DirectionalLight(0xfff0d0, 2.4);
  key.position.set(-4, 5, 4);
  const rim = new THREE.DirectionalLight(0x6d8bff, 3);
  rim.position.set(4, -1, -3);
  scene.add(key, rim);

  // Matériaux
  const gold = new THREE.MeshStandardMaterial({ color: '#e7ac4c', metalness: 1, roughness: 0.14, side: THREE.DoubleSide, envMapIntensity: 1.35 });
  const pearl = new THREE.MeshPhysicalMaterial({ color: '#f6f0e4', metalness: 0.1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, iridescence: 0.5 });
  const sapphire = new THREE.MeshPhysicalMaterial({ color: '#2448d0', metalness: 0.35, roughness: 0.05, clearcoat: 1, flatShading: true, emissive: '#0b1c70', emissiveIntensity: 0.5 });
  const diamond = new THREE.MeshStandardMaterial({ color: '#eef3ff', metalness: 1, roughness: 0.03, flatShading: true });

  // Hiérarchie : root (position globale) > scroller (défilement) > tilt (souris) > intro > spinner (rotation lente)
  const root = new THREE.Group();
  const scroller = new THREE.Group();
  const tilt = new THREE.Group();
  const intro = new THREE.Group();
  const spinner = new THREE.Group();
  const crown = new THREE.Group();
  root.add(scroller);
  scroller.add(tilt);
  tilt.add(intro);
  intro.add(spinner);
  spinner.add(crown);
  crown.position.y = -0.78;
  tilt.rotation.x = 0.38;
  scene.add(root);

  const band = new THREE.Mesh(bandGeometry(), gold);
  crown.add(band);

  const rimGeo = new THREE.TorusGeometry(R + 0.012, 0.046, 20, 220);
  const rimBottom = new THREE.Mesh(rimGeo, gold);
  rimBottom.rotation.x = Math.PI / 2;
  rimBottom.position.y = 0.03;
  const rimTop = new THREE.Mesh(rimGeo, gold);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 0.48;
  crown.add(rimBottom, rimTop);

  const gems = [];
  const sapphireGeo = new THREE.OctahedronGeometry(0.12, 0);
  const diamondGeo = new THREE.IcosahedronGeometry(0.055, 0);
  for (let i = 0; i < PEAKS * 2; i++) {
    const a = (i / (PEAKS * 2)) * Math.PI * 2;
    const big = i % 2 === 0;
    const m = new THREE.Mesh(big ? sapphireGeo : diamondGeo, big ? sapphire : diamond);
    m.position.set(Math.sin(a) * (R + 0.025), 0.255, Math.cos(a) * (R + 0.025));
    m.rotation.y = a;
    m.userData.base = big ? new THREE.Vector3(0.85, 1.2, 0.45) : new THREE.Vector3(1, 1, 0.7);
    m.scale.copy(m.userData.base);
    gems.push(m);
    crown.add(m);
  }

  const tips = [];
  const pearlGeo = new THREE.SphereGeometry(0.09, 32, 16);
  const beadGeo = new THREE.SphereGeometry(0.05, 24, 12);
  for (let i = 0; i < PEAKS * 2; i++) {
    const a = (i / (PEAKS * 2)) * Math.PI * 2;
    const main = i % 2 === 0;
    const m = new THREE.Mesh(main ? pearlGeo : beadGeo, main ? pearl : gold);
    const r = R - T / 2;
    m.userData.y = topY(a) + (main ? 0.075 : 0.04);
    m.position.set(Math.sin(a) * r, m.userData.y, Math.cos(a) * r);
    tips.push(m);
    crown.add(m);
  }

  // Halo doré derrière la couronne
  // Lumière ajoutée sans toucher à l'alpha du canvas : pas de voile sur la page.
  const glowBlend = {
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, opacity: 0.9, ...glowBlend }));
  halo.scale.setScalar(6.5);
  halo.position.z = -1.2;
  scroller.add(halo);

  // Étincelles qui scintillent autour
  const N = window.innerWidth < 700 ? 140 : 240;
  const pPos = new Float32Array(N * 3);
  const pScale = new Float32Array(N);
  const pPhase = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 1.8 + Math.pow(Math.random(), 0.6) * 3.4;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pPos[i * 3 + 1] = r * Math.cos(ph) * 0.7;
    pPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    pScale[i] = 0.35 + Math.pow(Math.random(), 3) * 1.6;
    pPhase[i] = Math.random() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aScale', new THREE.BufferAttribute(pScale, 1));
  pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    ...glowBlend,
    uniforms: { uTime: { value: 0 }, uSize: { value: 70 * renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float aScale; attribute float aPhase;
      uniform float uTime; uniform float uSize;
      varying float vTw;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        vTw = 0.5 + 0.5 * sin(uTime * 1.7 + aPhase);
        gl_PointSize = uSize * aScale * (0.35 + 0.65 * vTw) / -mv.z;
      }`,
    fragmentShader: /* glsl */ `
      varying float vTw;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float core = pow(smoothstep(0.5, 0.0, d), 5.0);
        float flare = max(0.0, 1.0 - abs(c.x) * 18.0) * smoothstep(0.5, 0.0, abs(c.y))
                    + max(0.0, 1.0 - abs(c.y) * 18.0) * smoothstep(0.5, 0.0, abs(c.x));
        float a = (core + flare * 0.4) * vTw;
        gl_FragColor = vec4(mix(vec3(1.0, 0.82, 0.5), vec3(1.0), core), a);
      }`,
  });
  const sparkles = new THREE.Points(pGeo, sparkMat);
  scroller.add(sparkles);

  // ---------- Placement selon l'écran ----------
  const view = { w: 1, h: 1 };
  let mode = 'loader';
  const loaderTarget = () => ({ x: 0, y: view.w < view.h ? view.h * 0.02 : 0, s: Math.min(1.15, view.w / 3.6) });
  const heroTarget = () => {
    if (view.w / view.h < 1.05) return { x: 0, y: view.h * 0.29, s: Math.min(0.8, view.w / 4.1) };
    return { x: view.w * 0.245, y: -view.h * 0.01, s: Math.min(1.3, view.w / 6.6) };
  };

  let flight = null;
  function resize() {
    flight?.progress(1); // un envol en cours se termine avant de recalculer la place
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    view.w = view.h * camera.aspect;
    const t = mode === 'hero' ? heroTarget() : loaderTarget();
    root.position.set(t.x, t.y, 0);
    root.scale.setScalar(t.s);
  }
  resize();

  // ---------- Assemblage piloté par la progression du chargement (0 → 1) ----------
  function setAssembly(t) {
    band.scale.y = Math.max(0.001, outCubic(range(t, 0.02, 0.45)));
    const rb = outExpo(range(t, 0.05, 0.42));
    rimBottom.position.y = lerp(-1.8, 0.03, rb);
    rimBottom.scale.setScalar(lerp(1.7, 1, rb));
    const rt = outExpo(range(t, 0.15, 0.52));
    rimTop.position.y = lerp(2.6, 0.48, rt);
    rimTop.scale.setScalar(lerp(1.7, 1, rt));
    gems.forEach((g, i) => {
      const k = Math.max(0.0001, outBack(range(t, 0.38 + i * 0.022, 0.62 + i * 0.022)));
      g.scale.copy(g.userData.base).multiplyScalar(k);
    });
    tips.forEach((m, i) => {
      const k = range(t, 0.55 + i * 0.03, 0.82 + i * 0.03);
      m.position.y = m.userData.y + (1 - outCubic(k)) * 1.4;
      m.scale.setScalar(Math.max(0.0001, Math.min(1, k * 2.5)));
    });
    intro.rotation.y = (1 - outCubic(t)) * -Math.PI * 1.6;
    halo.material.opacity = 0.9 * outCubic(t);
  }
  setAssembly(reduced ? 1 : 0);

  // Éclat : la lumière clé traverse la couronne
  function glint() {
    const tl = gsap.timeline();
    tl.fromTo(key.position, { x: -7 }, { x: 7, duration: 1.3, ease: 'power2.inOut' }, 0)
      .to(key, { intensity: 6, duration: 0.65, ease: 'power2.in', yoyo: true, repeat: 1 }, 0);
    return tl;
  }

  // Vol vers sa place dans le hero
  function toHero(duration = 1.6) {
    mode = 'hero';
    const t = heroTarget();
    const tl = gsap.timeline();
    tl.to(root.position, { x: t.x, y: t.y, duration, ease: 'expo.inOut' }, 0)
      .to(root.scale, { x: t.s, y: t.s, z: t.s, duration, ease: 'expo.inOut' }, 0)
      .to(intro.rotation, { y: `+=${Math.PI * 2}`, duration: duration + 0.4, ease: 'expo.inOut' }, 0);
    flight = tl;
    return tl;
  }

  // ---------- Interaction ----------
  const pointer = { x: 0, y: 0 };
  const scroll = { p: 0 };
  let active = true;
  const clock = new THREE.Clock();

  function tick() {
    requestAnimationFrame(tick);
    if (!active) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (!reduced) {
      // Mouvement réduit demandé par le système : couronne et étincelles restent immobiles.
      spinner.rotation.y += dt * 0.32;
      tilt.rotation.x = lerp(tilt.rotation.x, 0.38 + pointer.y * 0.2, 0.05);
      tilt.rotation.z = lerp(tilt.rotation.z, -pointer.x * 0.14, 0.05);
      tilt.position.y = Math.sin(t * 1.1) * 0.06;
      scroller.position.y = lerp(scroller.position.y, scroll.p * view.h * 0.35, 0.12);
      scroller.rotation.y = lerp(scroller.rotation.y, scroll.p * Math.PI * 0.9, 0.12);
      sparkles.rotation.y = t * 0.05;
      sparkMat.uniforms.uTime.value = t;
    }
    renderer.render(scene, camera);
  }
  tick();

  return {
    resize,
    setAssembly,
    glint,
    toHero,
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setScroll(p) { scroll.p = p; },
    setActive(v) { active = v; },
  };
}
