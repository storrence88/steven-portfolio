/**
 * The ASCII gem — a brilliant-cut stone rendered in type.
 *
 * Pipeline: a ~600-tri flat-shaded gem is rendered to a render target the
 * exact size of the character grid (one texel = one cell), then a fullscreen
 * pass maps each cell's luminance onto a 16-glyph atlas, tinted ruby phosphor
 * with scanline modulation. No postprocessing lib, no AsciiEffect, no assets.
 */
import {
  AmbientLight,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { gsap } from 'gsap';

const GLYPHS = [' ', '.', "'", ':', ';', '-', '=', '+', '*', 'x', 'o', '#', '%', '@', '▓', '█'];

const PHOSPHOR = new Color('#ff4633');
const BLOOM = new Color('#ffb1a3');

const FALLBACK_ART = `
              ______________
         .==~'  '  .  '  '~==.
      .=~  .  '  .  :  .  '  ~=.
    .=' '  .  '  \\  :  /  '  ' '=.
   ==--..__'__..--==+==--..__'__..--==
    ~.  '  ~-.  '  \\:/  '  .-~  ' .~
      ~.  .  '~.    :    .~'  .  .~
        ~.  '  .~.  :  .~ '   .~
          ~.  '   \\ : /    .~
            ~.  '  .:.  ' .~
              ~.   \\:/  .~
                ~. .:. .~
                  ~\\:/~
                    V
`;

function buildGlyphAtlas() {
  const cell = 64;
  const canvas = document.createElement('canvas');
  canvas.width = cell * GLYPHS.length;
  canvas.height = cell;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.floor(cell * 0.82)}px ui-monospace, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  GLYPHS.forEach((g, i) => {
    ctx.fillText(g, i * cell + cell / 2, cell * 0.54);
  });
  const tex = new CanvasTexture(canvas);
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  return tex;
}

function buildGem() {
  // Crown + pavilion with 9-fold symmetry: reads as a CUT stone, not a blob.
  const group = new Group();
  const mat = new MeshStandardMaterial({
    color: 0xd8cfc4,
    flatShading: true,
    roughness: 0.32,
    metalness: 0.18,
  });
  const crown = new Mesh(new CylinderGeometry(0.62, 1, 0.42, 9), mat);
  crown.position.y = 0.21;
  const pavilion = new Mesh(new ConeGeometry(1, 1.5, 9), mat);
  pavilion.rotation.x = Math.PI;
  pavilion.position.y = -0.75;
  group.add(crown, pavilion);
  return group;
}

const FRAG = /* glsl */ `
  precision mediump float;
  uniform sampler2D uScene;
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform float uGlyphs;
  uniform vec3 uColor;
  uniform vec3 uBloom;
  uniform float uShift;
  varying vec2 vUv;

  float lum(vec2 cellCenter) {
    vec3 c = texture2D(uScene, cellCenter).rgb;
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  float glyphAlpha(float l, vec2 cellUv) {
    float idx = floor(clamp(l, 0.0, 0.999) * uGlyphs);
    vec2 atlasUv = vec2((idx + cellUv.x) / uGlyphs, cellUv.y);
    return texture2D(uAtlas, atlasUv).a;
  }

  void main() {
    // mild CRT barrel
    vec2 c = vUv - 0.5;
    vec2 uv = vUv + c * dot(c, c) * 0.07;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;

    vec2 cell = floor(uv * uGrid);
    vec2 cellUv = fract(uv * uGrid);
    vec2 center = (cell + 0.5) / uGrid;

    float l = lum(center);
    float g = glyphAlpha(l, cellUv);

    // scanline: dim alternating rows slightly
    float scan = 0.86 + 0.14 * sin(uv.y * uGrid.y * 6.28318 * 0.5);

    vec3 tint = mix(uColor, uBloom, smoothstep(0.5, 0.95, l));
    vec3 col = tint * g * scan;

    // chromatic spike (click): offset r/b glyph fields by whole cells
    if (uShift > 0.0001) {
      vec2 off = vec2(uShift, 0.0);
      float gr = glyphAlpha(lum(center + off), cellUv);
      float gb = glyphAlpha(lum(center - off), cellUv);
      col.r = max(col.r, gr * uColor.r * scan);
      col.b = max(col.b, gb * 0.45 * scan);
    }

    // halation: faint raw glow beneath the glyphs
    col += uColor * l * 0.07;
    float alpha = max(g * smoothstep(0.02, 0.06, l), l * 0.10);
    gl_FragColor = vec4(col, alpha);
  }
`;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

export function mountFallback(container) {
  const pre = document.createElement('pre');
  pre.className = 'gem-fallback';
  pre.setAttribute('aria-hidden', 'true');
  pre.textContent = FALLBACK_ART;
  container.appendChild(pre);
  return { destroy() { pre.remove(); }, canvas: null };
}

export function createAsciiGem(container, { coarse = false } = {}) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    return mountFallback(container);
  }

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(coarse ? 1 : Math.min(window.devicePixelRatio, 1.5));
  container.appendChild(renderer.domElement);

  // -- gem scene -----------------------------------------------------------
  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 20);
  camera.position.set(0, 0.1, 3.7);

  const gem = buildGem();
  scene.add(gem);

  scene.add(new AmbientLight(0xffffff, 0.12));
  const keyLight = new PointLight(0xffffff, 28, 0, 1.8); // pointer-tracked
  keyLight.position.set(2, 2, 3);
  scene.add(keyLight);
  const orbitLight = new PointLight(0xff6a55, 16, 0, 1.9); // autonomous
  orbitLight.position.set(-2, -1, 2.5);
  scene.add(orbitLight);
  const fillLight = new PointLight(0xff8866, 9, 0, 1.6); // lifts the pavilion
  fillLight.position.set(0, -2.6, 1.8);
  scene.add(fillLight);

  // -- ascii post pass -------------------------------------------------------
  const postScene = new Scene();
  const postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const atlas = buildGlyphAtlas();

  let rt = null;
  const uniforms = {
    uScene: { value: null },
    uAtlas: { value: atlas },
    uGrid: { value: new Vector2(100, 60) },
    uGlyphs: { value: GLYPHS.length },
    uColor: { value: PHOSPHOR },
    uBloom: { value: BLOOM },
    uShift: { value: 0 },
  };
  const quad = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true })
  );
  postScene.add(quad);

  // -- sizing: one RT texel per character cell -------------------------------
  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    // mono glyphs are ~2x taller than wide; pick cols from width, rows from aspect
    const targetCols = coarse ? 60 : Math.round(Math.min(116, Math.max(64, w / 8.5)));
    const targetRows = Math.max(24, Math.round(targetCols * (h / w) * 0.52));
    uniforms.uGrid.value.set(targetCols, targetRows);

    if (rt) rt.dispose();
    rt = new WebGLRenderTarget(targetCols, targetRows, {
      minFilter: LinearFilter,
      magFilter: LinearFilter,
    });
    uniforms.uScene.value = rt.texture;
  }
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(container);

  // -- interaction state, lerped in the RAF loop (never set from callbacks) --
  const state = {
    spin: 0.15,          // rad/s
    pointerX: 0,         // -1..1, target
    pointerY: 0,
    px: 0,               // lerped
    py: 0,
  };

  function onPointerMove(e) {
    state.pointerX = (e.clientX / window.innerWidth) * 2 - 1;
    state.pointerY = (e.clientY / window.innerHeight) * 2 - 1;
  }
  if (!coarse) window.addEventListener('pointermove', onPointerMove, { passive: true });

  function spike() {
    gsap.killTweensOf(state);
    gsap.killTweensOf(uniforms.uShift);
    gsap.to(state, { spin: 2.6, duration: 0.18, ease: 'power2.out' });
    gsap.to(state, { spin: 0.15, duration: 1.6, delay: 0.18, ease: 'power3.out' });
    gsap.to(uniforms.uShift, { value: 0.06, duration: 0.1, ease: 'power2.out' });
    gsap.to(uniforms.uShift, { value: 0, duration: 0.7, delay: 0.12, ease: 'power2.out' });
  }
  container.addEventListener('pointerdown', spike);

  // -- render loop, paused when offscreen or tab hidden -----------------------
  let visible = true;
  let raf = 0;
  let last = 0;
  let elapsed = 0;

  const io = new IntersectionObserver((entries) => {
    // batched records arrive oldest-first; only the newest reflects current state
    visible = entries[entries.length - 1].isIntersecting;
    if (visible && !document.hidden) start(); else stop();
  });
  io.observe(container);

  function onVisibility() {
    if (document.hidden) stop();
    else if (visible) start();
  }
  document.addEventListener('visibilitychange', onVisibility);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000 || 0, 0.05);
    last = now;
    elapsed += dt;
    const t = elapsed;

    gem.rotation.y += state.spin * dt;
    gem.rotation.x = 0.18 + Math.sin(t * 0.4) * 0.06;

    // pointer-tracked key light (damped)
    state.px += (state.pointerX - state.px) * 0.05;
    state.py += (state.pointerY - state.py) * 0.05;
    keyLight.position.set(2 + state.px * 2.5, 2 - state.py * 2.5, 3);

    // autonomous orbiting glints — facets flare even when the pointer idles
    orbitLight.position.set(Math.sin(t * 0.5) * 2.6, Math.sin(t * 0.33) * 1.6, 2.2 + Math.cos(t * 0.5) * 0.8);

    if (!rt) return;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCamera);
  }

  function start() {
    if (!raf) { last = performance.now(); frame(last); }
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
  }
  start();

  return {
    canvas: renderer.domElement,
    spike,
    destroy() {
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerdown', spike);
      if (rt) rt.dispose();
      atlas.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
