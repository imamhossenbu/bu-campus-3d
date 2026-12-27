// BU campus in 3D: test version. World units are metres: x = east, y = up, z = south.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createAir } from './air.js?v=12';
import { createTools } from './tools.js?v=12';
import { createWalk } from './walk.js?v=12';

tellApp('start'); // every file has arrived

const D = window.CAMPUS;
const $ = (id) => document.getElementById(id);
const phone = matchMedia('(pointer: coarse)').matches;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (list) => list[Math.floor(rnd() * list.length)];

// Gate signs are painted with this font, so wait for it (but never for long)
const NAME = 'বরিশাল বিশ্ববিদ্যালয়';
await Promise.race([document.fonts.load('700 90px "Anek Bangla"', NAME + ' গেট নম্বর ১২৩ BARISHAL'), new Promise((ok) => setTimeout(ok, 4000))]).catch(() => {});

const canvas = $('view');
/** Soft shadows need the GPU to compare depths while reading a texture. Where that is broken the whole campus turns dark, so try it on one pixel. */
function comparesDepth() {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const gl = c.getContext('webgl2');
  if (!gl) return false;
  const part = (type, src) => { const q = gl.createShader(type); gl.shaderSource(q, '#version 300 es\nprecision highp float;precision highp sampler2DShadow;' + src); gl.compileShader(q); return q; };
  const prog = gl.createProgram();
  gl.attachShader(prog, part(gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(0,0,0,1);gl_PointSize=4.;}'));
  gl.attachShader(prog, part(gl.FRAGMENT_SHADER, 'uniform sampler2DShadow m;out vec4 o;void main(){o=vec4(texture(m,vec3(.5,.5,.25)),texture(m,vec3(.5,.5,.75)),0,1);}'));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT32F, 1, 1, 0, gl.DEPTH_COMPONENT, gl.FLOAT, new Float32Array([0.5]));
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.drawArrays(gl.POINTS, 0, 1);
  const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return px[0] > 200 && px[1] < 50; // nearer than the stored depth: lit; farther: in shadow
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, phone ? 1.75 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = comparesDepth() ? THREE.PCFShadowMap : THREE.BasicShadowMap;
renderer.shadowMap.autoUpdate = false; // nothing moves, so shadows are drawn once
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 2, 6000);

const fill = new THREE.HemisphereLight(0xeaf4ff, 0x8c8a68, 2.1);
scene.add(fill);
const sun = new THREE.DirectionalLight(0xfff1d6, 2.9);
sun.position.set(-330, 520, 330); // from the south-west, so the gate fronts are lit
sun.castShadow = true;
sun.shadow.mapSize.setScalar(phone ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -430, right: 430, top: 430, bottom: -430, near: 50, far: 1500 });
sun.shadow.normalBias = 0.6;
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);

// ------------------------------------------------------------------ textures

function paint(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
const tile = (w, h, draw) => {
  const t = paint(w, h, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

const WALL = phone ? 256 : 512; // sharp enough to walk past
const bay = (draw) => tile(WALL, WALL, (g) => { g.scale(WALL / 128, WALL / 128); draw(g); });
const bricks = (g) => {
  g.fillStyle = '#c9a894'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 32; y++) for (let x = -1; x < 8; x++) { const t = rnd(); g.fillStyle = `rgb(${188 + t * 18},${117 + t * 15},${95 + t * 13})`; g.fillRect(x * 16 + (y % 2) * 8 + 0.35, y * 4 + 0.35, 15.3, 3.3); }
};
/** One bay of one floor; walls repeat it. The left edge is plain wall. */
const wallTex = {
  acad: bay((g) => { // orange tiles, arched windows
    g.fillStyle = '#e08748'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 5) { g.fillStyle = `rgba(130,60,20,${0.02 + rnd() * 0.05})`; g.fillRect(0, y, 128, 1); }
    g.fillStyle = '#cc7038'; g.fillRect(0, 0, 128, 7); g.fillStyle = '#0002'; g.fillRect(0, 7, 128, 4);
    const arch = (x, y, w, h) => { g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2.6); g.quadraticCurveTo(x + w / 2, y - w / 5, x + w, y + w / 2.6); g.lineTo(x + w, y + h); g.closePath(); g.fill(); };
    g.fillStyle = '#c0672f'; arch(16, 30, 96, 68);
    g.fillStyle = '#f2ece2'; arch(21, 37, 86, 58);
    g.fillStyle = '#2f4450'; arch(25, 42, 78, 49);
    g.fillStyle = '#6c8d97'; g.fillRect(25, 74, 78, 17);
    g.fillStyle = '#f2ece2'; for (const x of [42, 62.5, 83]) g.fillRect(x, 44, 3, 47); g.fillRect(25, 63, 78, 3);
  }),
  hall: bay((g) => { // dusty pink, a window and an arched balcony in turn
    g.fillStyle = '#c07d6c'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 6) { g.fillStyle = `rgba(90,35,30,${0.03 + rnd() * 0.08})`; g.fillRect(0, y, 128, 2); }
    g.fillStyle = '#a5665a'; g.fillRect(0, 0, 128, 9); g.fillRect(0, 9, 6, 119);
    g.fillStyle = '#efe4da'; g.fillRect(16, 40, 34, 46);
    g.fillStyle = '#4a4f55'; g.fillRect(20, 44, 26, 38);
    g.fillStyle = '#efe4da'; g.fillRect(32, 44, 3, 38);
    g.fillStyle = '#43302d'; g.beginPath(); g.moveTo(64, 112); g.lineTo(64, 44); g.quadraticCurveTo(91, 12, 118, 44); g.lineTo(118, 112); g.fill();
    g.fillStyle = '#7f9a9c'; g.fillRect(74, 52, 34, 34);
    g.fillStyle = '#d29a89'; g.fillRect(62, 84, 58, 30);
    g.fillStyle = '#9c5f53'; for (let x = 68; x < 116; x += 9) g.fillRect(x, 90, 4, 18);
  }),
  mosque: bay((g) => { // reddish brick with pale joints, white window under a shallow pointed arch
    bricks(g);
    g.fillStyle = '#9c5e4a'; g.beginPath(); g.moveTo(24, 50); g.lineTo(24, 42); g.lineTo(64, 22); g.lineTo(104, 42); g.lineTo(104, 50); g.fill();
    g.fillStyle = '#5b3a30'; g.beginPath(); g.moveTo(34, 50); g.lineTo(34, 46); g.lineTo(64, 31); g.lineTo(94, 46); g.lineTo(94, 50); g.fill();
    g.fillStyle = '#eef0ee'; g.fillRect(34, 50, 60, 50); g.fillStyle = '#54707a'; g.fillRect(38, 54, 52, 42);
    g.fillStyle = '#eef0ee'; g.fillRect(62, 54, 4, 42);
  }),
  house: bay((g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#d2d2cc'; g.fillRect(0, 0, 128, 9);
    g.fillStyle = '#5a686c'; g.fillRect(40, 38, 48, 48);
    g.fillStyle = '#c9cbc6'; g.fillRect(62, 38, 4, 48); g.fillRect(34, 86, 60, 5);
  }),
};
const roofTex = tile(256, 256, (g) => {
  g.fillStyle = '#c9c2b5'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(80,72,60,${rnd() * 0.09})` : `rgba(255,250,240,${rnd() * 0.12})`;
    g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 26, 3 + rnd() * 14, rnd() * 3, 0, 7); g.fill();
  }
});

// ------------------------------------------------------------------ ground, painted from the map data

const G = { x: -480, z: -600, w: 960, h: 1100 };
const line = (g, p, close) => { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); };
const SAND = [
  ['#cfc199', [[-116, 22], [-83, 12], [-64, 13], [-52, 24], [-14, 16], [21, 20], [22, 90], [-12, 101], [-76, 97], [-112, 103]]],
  ['#cdbf96', [[43, -81], [125, -97], [127, -8.6], [95, -0.2], [59.5, 2], [44, -21.7], [45, -62]]],
  ['#bd9f74', [[23, -165], [118, -203], [122, -120], [30, -97]]],
  ['#b7a578', [[222, -416], [240, -418], [248, -376], [228, -368]]],
  ['#c9bb94', [[272, -232], [300, -228], [292, -162], [274, -165]]],
  ['#d3c7a4', [[166, 172], [205, 172], [262, 122], [350, 84], [420, 60], [420, 232], [200, 322], [168, 318]]],
  ['#d3c7a4', [[-462, -532], [-312, -520], [-316, -250], [-420, -292], [-462, -300]]],
  ['#bda987', [[-192, 188], [-110, 188], [-108, 262], [-140, 268]]],
  ['#cbb894', [[-160, -20], [-117, -22], [-112, -14], [-117, -4], [-116, 2], [-131, 2], [-131, -4], [-160, -4]]], // paved court behind the main gate
  ['#c9bb99', [[30, 188], [52, 176], [72, 197], [38, 208]]], // forecourt of gate 1
  ['#c4b99c', [[4, 100], [29, 93.5], [37, 95], [34, 101], [28, 106], [27.5, 113], [18, 113], [14, 105]]], // wide meeting of the roads north of gate 1
  ['#a48a5e', [[-165.7, -206], [-127, -223], [-107.4, -138], [-144.3, -119], [-163, -163]]], // walled plot beside the VC's residence
  ['#a98f68', [[-90, -152], [-64, -158], [-55, -143], [-60, -136], [-84, -138]]], // yard of the classroom
  ['#c9b79a', [[-84, -52], [-75, -66], [-66, -52], [-74, -47]]],
  ['#b3977a', [[-10, 8], [27, 7], [28, 18], [-12, 19]]], // where the buses turn
];
const roadLook = { trunk: [10, '#5d5f60', 'tar'], trunk_link: [6, '#5d5f60', 'tar'], residential: [4.4, '#a9a294', 'slab'], unclassified: [4.4, '#b3a98f', 'slab'], entry: [8, '#c4b99c', 'slab'], lane: [3.8, '#bab29f', 'slab'], lane2: [6, '#bfae8f', 'slab'], service: [5.4, '#b0806a', 'brick'], campus: [4, '#b0806a', 'brick'], path: [2.2, '#c6b18c'], footway: [2.2, '#c6b18c'] };
const groundTex = paint(phone ? 2048 : 4096, phone ? 2048 : 4096, (g, w, h) => {
  g.scale(w / G.w, h / G.h);
  g.translate(-G.x, -G.z);
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#86a755'; g.fillRect(G.x, G.z, G.w, G.h);
  // farmland north of the canal: long narrow plots
  g.save();
  line(g, [[-480, -600], [480, -600], [480, -560], [-215, -215], [-480, -330]], true); g.clip();
  for (let x = -500; x < 520; x += 12 + rnd() * 22) {
    const s = 14 + rnd() * 20;
    for (let y = -600, len; y < -180; y += len) { len = 40 + rnd() * 120; g.fillStyle = pick(['#a3bd62', '#93b257', '#b3bf6c', '#8bab54', '#9fb668']); g.fillRect(x, y, s, len - 1.2); }
  }
  g.restore();
  for (let i = 0; i < 2600; i++) {
    const r = 3 + rnd() * 16;
    g.fillStyle = pick(['rgba(70,105,40,.10)', 'rgba(170,190,95,.10)', 'rgba(110,130,60,.10)', 'rgba(60,95,40,.10)']);
    g.beginPath(); g.ellipse(G.x + rnd() * G.w, G.z + rnd() * G.h, r, r * 0.7, rnd() * 3, 0, 7); g.fill();
  }
  // sandy fields, softened edges
  for (const [c, p] of SAND) {
    line(g, p, true); g.fillStyle = c; g.strokeStyle = c; g.globalAlpha = 0.45; g.lineWidth = 7; g.stroke(); g.globalAlpha = 1; g.fill();
    g.save(); g.clip();
    const turf = SAND.findIndex((q) => q[1] === p) < 2; // the two playing fields are half grass
    for (let i = 0; i < (turf ? 420 : 90); i++) {
      const [x, y] = pick(p), [u, v] = pick(p), t = rnd();
      g.fillStyle = turf ? pick(['rgba(112,142,62,.13)', 'rgba(130,152,78,.12)', 'rgba(225,212,175,.1)']) : pick(['rgba(135,150,80,.08)', 'rgba(255,245,215,.07)', 'rgba(130,105,70,.05)']);
      g.beginPath(); g.ellipse(x + (u - x) * t, y + (v - y) * t, 3 + rnd() * 14, 2 + rnd() * 8, rnd() * 3, 0, 7); g.fill();
    }
    g.restore();
  }
  // banks
  g.strokeStyle = '#a99a6b'; g.lineWidth = 4;
  for (const p of D.water) { line(g, p, true); g.stroke(); }
  line(g, D.canal); g.lineWidth = 17; g.stroke();
  // roads: edge first, then surface
  const order = [...D.roads].sort((a, b) => (roadLook[a[0]]?.[0] ?? 3) - (roadLook[b[0]]?.[0] ?? 3));
  for (const edge of [true, false]) for (const [k, p] of order) {
    const [rw, c] = roadLook[k] ?? [3, '#b8ab90'];
    line(g, p); g.lineWidth = rw + (edge ? 1 : 0); g.strokeStyle = edge ? '#bcae88' : c; g.stroke();
  }
  g.strokeStyle = '#f3f0e4'; g.lineWidth = 0.35; g.setLineDash([4, 5]);
  for (const [k, p] of D.roads) if (k === 'trunk') { line(g, p); g.stroke(); }
  g.setLineDash([]);
  // the sports court beside the bus depot
  g.fillStyle = '#b5a585'; g.fillRect(38.5, -1, 20.5, 24); g.fillStyle = '#4f9a80'; g.fillRect(40, 4, 18.5, 18);
  g.strokeStyle = '#fff'; g.lineWidth = 0.14;
  for (const x of [41.4, 50.2]) { g.strokeRect(x, 6, 6.6, 14); line(g, [[x, 13], [x + 6.6, 13]]); g.stroke(); line(g, [[x + 3.3, 6], [x + 3.3, 11]]); g.stroke(); line(g, [[x + 3.3, 15], [x + 3.3, 20]]); g.stroke(); }
});
const grain = tile(512, 512, (g) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.16})`; const w = 1 + rnd() * 3; g.fillRect(rnd() * 512, rnd() * 512, w, w); }
  for (let i = 0; i < 260; i++) { const v = rnd() < 0.5 ? 0 : 255; g.fillStyle = `rgba(${v},${v},${v},.035)`; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 10 + rnd() * 40, 8 + rnd() * 26, rnd() * 3, 0, 7); g.fill(); }
});
grain.colorSpace = THREE.NoColorSpace;
const groundMat = new THREE.MeshLambertMaterial({ map: groundTex });
groundMat.onBeforeCompile = (s) => {
  s.uniforms.grain = { value: grain };
  s.fragmentShader = 'uniform sampler2D grain;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    vec2 gp = vMapUv * vec2(${G.w}.0, ${G.h}.0);
    float gn = texture2D(grain, gp / 3.1).r * texture2D(grain, gp / 17.0).r * 4.0;
    diffuseColor.rgb *= mix(1.0, gn, 0.75 * (1.0 - smoothstep(40.0, 160.0, vViewPosition.z)));`);
};
const ground = new THREE.Mesh(new THREE.PlaneGeometry(G.w, G.h).rotateX(-Math.PI / 2), groundMat);
ground.position.set(G.x + G.w / 2, 0, G.z + G.h / 2);
ground.receiveShadow = true;
const paddies = tile(1024, 1024, (g) => { // fields, hedges and homesteads beyond the drawn area
  const tones = ['#86a755', '#93b05c', '#7a9d4c', '#a3b665', '#8aa94f', '#b0b46c', '#6f9447'];
  g.fillStyle = '#86a755'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 64) for (let x = 0, w; x < 1024; x += w) { w = Math.min(1024 - x, 40 + Math.floor(rnd() * 90)); g.fillStyle = pick(tones); g.fillRect(x, y, w, 64); g.fillStyle = 'rgba(60,85,35,.4)'; g.fillRect(x, y, w, 2); g.fillRect(x, y, 2, 64); }
  for (let i = 0; i < 26; i++) { const x = 60 + rnd() * 900, y = 60 + rnd() * 900; for (let k = 0; k < 34; k++) { g.fillStyle = `rgba(${52 + rnd() * 30},${88 + rnd() * 34},${40 + rnd() * 16},.9)`; g.beginPath(); g.arc(x + (rnd() - 0.5) * 90, y + (rnd() - 0.5) * 46, 4 + rnd() * 8, 0, 7); g.fill(); } }
});
paddies.repeat.set(7, 7);
const far = new THREE.Mesh(new THREE.CircleGeometry(3400, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: paddies }));
far.position.y = -1.5;
scene.add(ground, far);

// ------------------------------------------------------------------ road surfaces: real strips with crisp edges, on top of the painted ones

const SURFACE = {
  tar: [6, (g) => { g.fillStyle = '#5b5d5f'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 60 + rnd() * 90; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(rnd() * 512, rnd() * 512, 2, 2); } }],
  slab: [4, (g) => {
    g.fillStyle = '#c1b8a2'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5000; i++) { const v = rnd() < 0.5 ? 70 : 240; g.fillStyle = `rgba(${v},${v - 8},${v - 24},${rnd() * 0.16})`; const w = 1 + rnd() * 3; g.fillRect(rnd() * 512, rnd() * 512, w, w); }
    for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(120,105,80,.05)'; g.beginPath(); g.ellipse(80 + rnd() * 350, 80 + rnd() * 350, 20 + rnd() * 50, 14 + rnd() * 40, rnd() * 3, 0, 7); g.fill(); }
  }],
  brick: [2, (g) => { // bricks laid in a basket pattern
    g.fillStyle = '#8d6a56'; g.fillRect(0, 0, 512, 512);
    const u = 64;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let k = 0; k < 2; k++) {
      const x = a * 128, y = b * 128, t = rnd(), c = `rgb(${168 + t * 26},${112 + t * 24},${88 + t * 22})`;
      g.fillStyle = c;
      if ((a + b) % 2) g.fillRect(x + 3, y + k * u + 3, 122, u - 6); else g.fillRect(x + k * u + 3, y + 3, u - 6, 122);
    }
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(60,40,30,.13)' : 'rgba(235,215,185,.13)'; g.fillRect(rnd() * 512, rnd() * 512, 3, 3); }
  }],
};
{
  const strips = {}, HIGH = { tar: 0.06, slab: 0.04, brick: 0.05 };
  const put = (k, pts, uv = 1) => { const q = (strips[k] ??= { pos: [], uv: [] }); for (const [x, z] of pts) { q.pos.push(x, HIGH[k] ?? 0.075, z); q.uv.push(x / uv, z / uv); } };
  for (const [kind, p] of D.roads) {
    const [w, , k] = roadLook[kind] ?? []; if (!k) continue;
    const size = SURFACE[k][0], h = w / 2;
    p.forEach(([x, z], i) => {
      for (let a = 0; a < 16; a++) { const t = (a / 16) * Math.PI * 2, u = ((a + 1) / 16) * Math.PI * 2; put(k, [[x, z], [x + Math.cos(u) * h, z + Math.sin(u) * h], [x + Math.cos(t) * h, z + Math.sin(t) * h]], size); } // round joints
      if (!i) return;
      const [a, b] = p[i - 1], l = Math.hypot(x - a, z - b) || 1, nx = -((z - b) / l) * h, nz = ((x - a) / l) * h;
      put(k, [[a + nx, b + nz], [x + nx, z + nz], [a - nx, b - nz], [x + nx, z + nz], [x - nx, z - nz], [a - nx, b - nz]], size);
      if (kind === 'trunk') { // white dashes and edge lines
        const ux = (x - a) / l, uz = (z - b) / l;
        const mark = (s, e, off, wide) => { const X = (d, o) => [a + ux * d + (nx / h) * o, b + uz * d + (nz / h) * o]; put('paint', [X(s, off + wide), X(e, off + wide), X(s, off - wide), X(e, off + wide), X(e, off - wide), X(s, off - wide)]); };
        for (let s = 0; s < l; s += 9) mark(s, Math.min(l, s + 3.5), 0, 0.07);
        mark(0, l, h - 0.45, 0.06); mark(0, l, 0.45 - h, 0.06);
      }
    });
  }
  for (const [k, q] of Object.entries(strips)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(q.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, ...(SURFACE[k] ? { map: tile(512, 512, SURFACE[k][1]) } : { color: 0xf1eee2 }) }));
    m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); };
    m.receiveShadow = true;
    scene.add(m);
  }
}

// ------------------------------------------------------------------ water

const flat = (p, y) => {
  const s = new THREE.Shape(p.map(([a, b]) => new THREE.Vector2(a, -b)));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0);
};
const side = (p, d) => p.map(([x, y], i) => {
  const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [x - ((b[1] - a[1]) / l) * d, y + ((b[0] - a[0]) / l) * d];
});
const waterTex = tile(256, 256, (g) => {
  g.fillStyle = '#4d6f66'; g.fillRect(0, 0, 256, 256);
  g.lineWidth = 2;
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 256, y = rnd() * 256, l = 10 + rnd() * 34;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(190,220,205,.13)' : 'rgba(20,45,42,.2)';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4, x + l, y); g.stroke();
  }
});
waterTex.repeat.set(1 / 32, 1 / 32);
const water = new THREE.Mesh(
  mergeGeometries([...D.water.map((p, i) => tint(flat(p, 0.3), i === D.murky ? 0xe6d2b4 : 0xd6f0a8)), tint(flat([...side(D.canal, 6), ...side(D.canal, -6).reverse()], 0.3), 0xffffff)]),
  new THREE.MeshStandardMaterial({ map: waterTex, vertexColors: true, roughness: 0.35, metalness: 0.1 }),
);
water.receiveShadow = true;
scene.add(water);

// ------------------------------------------------------------------ buildings

const FLOOR = 3.4, BAY = 3.6;
const parts = { acad: [], hall: [], mosque: [], house: [], roof: [], plain: [] };
const area = (p) => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;

function tint(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const box = (w, h, d, x, y, z, color, turn = 0) => parts.plain.push(tint(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y + h / 2, z).toNonIndexed(), color));
const add = (geo, color) => parts.plain.push(tint(geo.index ? geo.toNonIndexed() : geo, color));

function walls(p, h, floors, kind, color) {
  const pos = [], nor = [], uv = [];
  p.forEach(([x, z], i) => {
    const [u, v] = p[(i + 1) % p.length], l = Math.hypot(u - x, v - z);
    if (l < 0.05) return;
    const bays = l < 2.4 ? 0.1 : Math.max(1, Math.round(l / BAY)); // short returns stay plain wall
    const nx = (v - z) / l, nz = -(u - x) / l;
    pos.push(x, 0, z, x, h, z, u, h, v, x, 0, z, u, h, v, u, 0, v);
    for (let k = 0; k < 6; k++) nor.push(nx, 0, nz);
    uv.push(0, 0, 0, floors, bays, floors, 0, 0, bays, floors, bays, 0);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  parts[kind].push(tint(g, color));
}
function roof(p, h, color) {
  const g = flat(p, h).toNonIndexed(), a = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < a.count; i++) uv.setXY(i, a.getX(i) / 22, a.getZ(i) / 22);
  parts.roof.push(tint(g, color));
}
function parapet(p, h, t, up, color) {
  p.forEach(([x, z], i) => {
    const [u, v] = p[(i + 1) % p.length], l = Math.hypot(u - x, v - z);
    if (l > 0.3) box(l + t, up, t, (x + u) / 2, h, (z + v) / 2, color, -Math.atan2(v - z, u - x));
  });
}
const inside = (p, x, y) => p.reduce((r, a, i) => { const b = p[(i + p.length - 1) % p.length]; return a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0] ? !r : r; }, false);
const spot = (p, m) => { // a point on the roof at least m from its edge
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  for (let k = 0; k < 60; k++) {
    const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0);
    if ([[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m, m], [-m, -m], [m, -m], [-m, m]].every(([a, b]) => inside(p, x + a, y + b))) return [x, y];
  }
  return null;
};
const tank = (x, y, z) => { add(new THREE.CylinderGeometry(0.95, 0.95, 1.7, 10).translate(x, y + 1.2, z), 0x23282b); add(new THREE.CylinderGeometry(0.3, 0.95, 0.4, 10).translate(x, y + 2.2, z), 0x23282b); };
const dome = (x, y, z, r, color) => { add(new THREE.CylinderGeometry(r * 1.02, r * 1.05, r * 0.5, 20).translate(x, y + r * 0.25, z), 0xefe4d3); add(new THREE.SphereGeometry(r, 20, 12, 0, 7, 0, 1.6).scale(1, 1.08, 1).translate(x, y + r * 0.5, z), color); add(new THREE.ConeGeometry(r * 0.07, r * 0.7, 6).translate(x, y + r * 1.85, z), 0xd8b45a); };

const houseTint = [0xf4efe4, 0xe9dcc4, 0xdfe7e4, 0xf0d9c8, 0xe6e4da, 0xd9e2cf, 0xf6e7b8];
const places = [];
const later = []; // signs that need helpers defined further down
const blocks = []; // [x, z, radius] of things a walker goes around

for (const b of D.buildings) {
  const p = area(b.p) < 0 ? [...b.p].reverse() : b.p;
  const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
  let h = b.l * FLOOR;
  if (b.k === 'kiosk') { // chottor: a round shade on posts
    add(new THREE.CylinderGeometry(3.4, 3.7, 0.35, 20).translate(cx, 0.18, cy), 0xc98766);
    add(new THREE.CylinderGeometry(0.22, 0.28, 3.2, 8).translate(cx, 1.6, cy), 0xefe6d6);
    add(new THREE.ConeGeometry(3.3, 1.5, 16).translate(cx, 3.7, cy), 0xb4553a);
    h = 4.4;
  } else if (b.k === 'stage') {
    add(new THREE.CylinderGeometry(6.4, 6.8, 1, 24).translate(cx, 0.5, cy), 0xc98766);
    box(9, 3.6, 0.5, cx, 1, cy - 4, 0xefe6d6);
    h = 4.6;
  } else if (b.k === 'shed') { // open bus shed under a teal tin roof
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    for (let x = x0 + 1; x < x1; x += (x1 - x0 - 2) / 4.001) for (const y of [y0 + 1, y1 - 1]) box(0.35, 4.4, 0.35, x, 0, y, 0xcfd3d0);
    box(x1 - x0, 0.35, y1 - y0, (x0 + x1) / 2, 4.4, (y0 + y1) / 2, 0x5fa7a3);
    h = 4.8;
  } else {
    const main = b.k === 'acad' || b.k === 'hall', mosque = b.k === 'mosque';
    if (mosque) h = 9.5;
    if (b.k === 'small' || b.k === 'class') h = 4.2;
    const kind = main || mosque ? b.k : 'house';
    const tone = main ? 0xffffff : b.k === 'villa' ? 0xe98a5c : b.k === 'quarter' ? 0xeed9bd : b.k === 'class' ? 0xf0e2c8 : mosque ? 0xffffff : b.k === 'small' ? 0xf3e6d2 : pick(houseTint);
    walls(p, h, mosque ? 2 : b.l, kind, tone);
    roof(p, h, main ? 0xffffff : pick([0xffffff, 0xf1ece0, 0xe4e0d6]));
    const rim = b.k === 'acad' ? 0xd9793f : b.k === 'villa' ? 0xdb7a4e : b.k === 'hall' ? 0xb06f60 : mosque ? 0xb06a53 : 0xe9e5db;
    parapet(p, h - 0.1, main ? 0.4 : 0.28, main ? 1.1 : 0.7, rim);
    if (main) parapet(p, h - 0.35, 1.5, 0.4, rim);
    if (b.n || main) parapet(p, 0, 0.45, 0.55, 0x9b958a); // plinth
    const a = Math.abs(area(p));
    if (main && a > 500) {
      for (let i = 0; i < Math.min(3, Math.floor(a / 330)); i++) { const s = spot(p, 3.4); if (s) { box(5, 3, 4.4, s[0], h, s[1], b.k === 'acad' ? 0xe08748 : 0xc07d6c); box(5.8, 0.35, 5.2, s[0], h + 3, s[1], rim); } }
      for (let i = 0; i < 4; i++) { const s = spot(p, 1.6); if (s) { tank(s[0], h, s[1]); } }
    } else if (['house', 'villa', 'quarter'].includes(b.k) && a > 60) {
      const s = spot(p, 1.5); if (s) tank(s[0], h, s[1]);
      if (rnd() < 0.5) { const r = spot(p, 2.2); if (r) box(3.2, 2.6, 3.2, r[0], h, r[1], tone); }
    }
    if (b.n.includes('মন্দির')) { add(new THREE.ConeGeometry(8, 2, 4, 1).rotateY(Math.PI / 4).translate(cx, h + 1.2, cy), 0x1f9a68); add(new THREE.ConeGeometry(3.4, 6, 4, 1).rotateY(Math.PI / 4).translate(cx, h + 4.2, cy), 0x1f9a68); h += 7; }
    if (mosque) {
      dome(-129.4, h, 229.4, 4.6, 0xd08a62); dome(-125, h, 246.6, 2.4, 0xd08a62);
      const c = 0xb06a53;
      p.forEach(([x, z], i) => { // pierced parapet
        const [u, v] = p[(i + 1) % p.length], l = Math.hypot(u - x, v - z), t = -Math.atan2(v - z, u - x);
        if (l < 0.3) return;
        box(l + 0.3, 0.4, 0.3, (x + u) / 2, h + 1.5, (z + v) / 2, c, t);
        for (let k = 0, q = Math.max(1, Math.round(l / 1.4)); k <= q; k++) box(0.55, 0.95, 0.28, x + ((u - x) * k) / q, h + 0.58, z + ((v - z) * k) / q, c, t);
      });
      // the arched entrance with the name, facing the road
      const front = new THREE.Shape([[-5, 0], [5, 0], [5, 8.2], [-5, 8.2]].map((q) => new THREE.Vector2(...q))), hole = new THREE.Path();
      hole.moveTo(-3.7, 0); hole.lineTo(-3.7, 3.5); hole.quadraticCurveTo(-1.6, 5.2, 0, 5.3); hole.quadraticCurveTo(1.6, 5.2, 3.7, 3.5); hole.lineTo(3.7, 0); front.holes.push(hole);
      const t = tile(512, 512, (g) => { g.scale(4, 4); bricks(g); }); t.repeat.set(1 / 3.6, 1 / 3.6);
      const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(front, { depth: 0.6, bevelEnabled: false, curveSegments: 16 }).rotateY(Math.PI / 2).translate(-109.6, 0, 233.9), new THREE.MeshLambertMaterial({ map: t }));
      arch.castShadow = arch.receiveShadow = true; scene.add(arch);
      box(2.2, 0.4, 10, -110.4, 7.8, 233.9, c); for (const z of [229.1, 238.7]) box(2.2, 7.8, 0.4, -110.4, 0, z, c);
      box(0.12, 4, 6, -111.1, 0.6, 233.9, 0x2e2a28); for (let z = 231.1; z <= 236.8; z += 0.28) box(0.05, 3.6, 0.05, -111, 0.6, z, 0xd9d2ba); // folding gate
      for (let i = 0; i < 4; i++) box(2.6 - i * 0.4, 0.15, 7.2, -110 + 0.35 - i * 0.2, i * 0.15, 233.9, i % 2 ? 0x6f7880 : 0x5f676e);
      later.push(() => { const m = sign('কেন্দ্রীয় জামে মসজিদ, বরিশাল বিশ্ববিদ্যালয়', 8.6, 0.95, '#e6eef6'); m.position.set(-108.97, 6.5, 233.9); m.rotation.y = Math.PI / 2; scene.add(m); signs.push(m); });
      for (const z of [229.5, 238.3]) blocks.push([-110, z, 0.9]);
      h += 7;
    }
  }
  if (b.k === 'kiosk') blocks.push([cx, cy, 0.4]);
  if (b.k === 'stage') blocks.push([cx, cy, 6.6]);
  const twin = b.n && places.find((q) => q.name === b.n);
  if (twin) twin.p2 = p; // the second block of the teachers' quarters
  else if (b.n) places.push({ name: b.n, x: cx, z: cy, y: h + 0.6, k: b.k, l: b.l, osm: b.osm, p });
}
// glass roofs over the two administrative courts
for (const [x, z] of [[-98, -16.5], [-56, -18]]) add(new THREE.ConeGeometry(6, 3, 4).rotateY(0).translate(x, 6 * FLOOR + 1.5, z), 0x49636a);
// ------------------------------------------------------------------ gates, modelled on photos of the real ones

/**
 * no = the number on the gate, as given by the project owner.
 * turn = the way the front faces (0 = south, -PI/2 = west).
 */
const GATES = [
  { no: '১', name: 'ভোলা রোড গেট', where: 'দক্ষিণে ভোলা রোডের পাশে', x: 40, z: 183, turn: 0.46, look: 'beam', c: 8 },
  { no: '৩', name: 'প্রধান গেট', where: 'পশ্চিমে মহাসড়কের পাশে', x: -162.9, z: -11, turn: -1.48, look: 'main' },
  { no: '৪', name: 'ভিসি গেট', where: 'উত্তর-পশ্চিমে মহাসড়কের পাশে', x: -183, z: -96, turn: -1.21, look: 'twin', c: 7.6 },
  { no: '২', name: 'মসজিদের পরের গেট', where: 'মহাসড়কের পাশে, নতুন রাস্তার দক্ষিণ মাথায়', x: -147, z: 109, turn: -1.5, look: 'beam', c: 6, wing: 0.8 },
];
const signs = [];
/** Raised letters: only the words are drawn, the wall behind stays visible unless a plate colour is given. */
function sign(text, w, h, ink, plate) {
  const k = 1024 / w, t = paint(1024, Math.round(h * k), (g, W, H) => {
    if (plate) { g.fillStyle = plate; g.fillRect(0, 0, W, H); g.strokeStyle = ink; g.lineWidth = H * 0.05; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); }
    let px = H * 0.74;
    do g.font = `700 ${px}px "Anek Bangla", "Noto Sans Bengali", sans-serif`; while (g.measureText(text).width > W * 0.92 && (px -= 3) > 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!plate) { g.fillStyle = '#5a2a16'; g.fillText(text, W / 2 + px * 0.04, H * 0.54 + px * 0.05); }
    g.fillStyle = ink; g.fillText(text, W / 2, H * 0.54);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: !plate, polygonOffset: true, polygonOffsetFactor: -2 }));
}
later.forEach((f) => f());
const RED = 0xc8643a, WHITE = 0xf6f3ec, IRON = 0x2b2f31;
for (const gate of GATES) {
  const at = new THREE.Matrix4().makeRotationY(gate.turn).setPosition(gate.x, 0, gate.z);
  const b = (x0, x1, y0, y1, z0, z1, c) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(at), c);
  const post = (x, z, y0, y1, r = 0.24) => add(new THREE.CylinderGeometry(r, r, y1 - y0, 12).translate(x, (y0 + y1) / 2, z).applyMatrix4(at), WHITE);
  const words = (text, x, y, z, w, h, ink, plate, back) => { const m = sign(text, w, h, ink, plate); m.position.set(x, y, z); if (back) m.rotation.y = Math.PI; m.updateMatrix(); m.applyMatrix4(at); scene.add(m); signs.push(m); };
  const both = (text, x, y, z, w, h, ink, plate) => { words(text, x, y, z, w, h, ink, plate); words(text, x, y, -z, w, h, ink, plate, true); };
  const glass = (x0, x1, y0, y1, z) => { b(x0 - 0.1, x1 + 0.1, y0 - 0.1, y1 + 0.1, -z, z, WHITE); b(x0, x1, y0, y1, -z - 0.04, z + 0.04, 0x40555e); };
  const grille = (x0, x1, h, z = 0) => { b(x0, x1, 0.25, 0.37, z - 0.05, z + 0.05, IRON); b(x0, x1, h * 0.55, h * 0.55 + 0.1, z - 0.05, z + 0.05, IRON); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 16) { const top = h * (0.82 + 0.18 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI)); b(x - 0.035, x + 0.035, 0.1, top, z - 0.035, z + 0.035, IRON); } };
  /** Guard room with a slab, columns and a double roof. s = -1 left, 1 right. */
  const lodge = (c, s, roof) => {
    b(c - 1.35 + s * 0.3, c + 1.35 + s * 0.3, 0, 2.5, -1.2, 1.2, RED);
    glass(c - 0.6 + s * 0.3, c + 0.6 + s * 0.3, 0.8, 1.9, 1.22);
    b(c - 2.3, c + 2.3, 2.5, 3.15, -1.75, 1.75, RED);
    for (const x of [-1.95, -0.9, 0.9, 1.95]) for (const z of [-1.4, 1.4]) post(c + x, z, Math.abs(x) > 1 ? 0 : 3.15, roof);
    b(c - 2.2, c + 2.2, roof, roof + 0.6, -1.9, 1.9, RED);
    b(c - 1.9, c + 1.9, roof + 0.6, roof + 0.68, -1.6, 1.6, WHITE);
  };
  let half = 11.5, high = 9.4;
  const plate = `গেট নম্বর ${gate.no}`;
  if (gate.look === 'main') {
    b(-1.55, 1.55, 0, 8, -1.1, 1.1, RED);
    for (const [y0, y1] of [[3.3, 5.05], [5.2, 7]]) { b(-0.85, 0.85, y0, y1, -1.16, 1.16, 0x1c49c9); b(-0.03, 0.03, y0, y1, -1.19, 1.19, 0x0f2a78); }
    glass(-0.75, 0.75, 0.7, 1.75, 1.13);
    for (const x of [-2, 2]) for (const z of [-0.95, 0.95]) post(x, z, 0, 8, 0.27);
    b(-2.3, 2.3, 7.15, 7.35, -1.6, 1.6, RED); b(-2.4, 2.4, 8, 8.55, -1.9, 1.9, RED);
    for (const s of [-1, 1]) {
      lodge(s * 9.2, s, 6.5);
      b(Math.min(s * 1.6, s * 11.4), Math.max(s * 1.6, s * 11.4), 4.9, 6, 1.3, 1.8, RED); // name beams, front and back
      b(Math.min(s * 1.6, s * 11.4), Math.max(s * 1.6, s * 11.4), 4.9, 6, -1.8, -1.3, RED);
      for (let i = 0; i < 9; i++) b(s * (2.5 + i * 0.52) - 0.07, s * (2.5 + i * 0.52) + 0.07, 4.9, 5.2, -1.3, 1.3, WHITE);
      b(s * 18 - 6.4, s * 18 + 6.4, 0, 2.2, -0.15, 0.15, WHITE); // boundary wall
    }
    grille(-6.9, -2.3, 2.7); grille(5, 6.9, 2.5);
    words(NAME, -6, 5.45, 1.82, 7.4, 0.95, '#ffffff'); words('UNIVERSITY OF BARISHAL', 6, 5.45, 1.82, 7.6, 0.8, '#ffffff');
    words(NAME, 6, 5.45, -1.82, 7.4, 0.95, '#ffffff', null, true); words('UNIVERSITY OF BARISHAL', -6, 5.45, -1.82, 7.6, 0.8, '#ffffff', null, true);
    both(plate, 0, 2.5, 1.2, 2.9, 0.78, '#0b4f4e', '#ffffff');
  } else {
    const beam = gate.look === 'beam', c = gate.c, gap = c - 2.6;
    half = c + 2.6; high = beam ? 8.6 : 7.8;
    for (const s of [-1, 1]) {
      lodge(s * c, s, 6.3);
      b(s * c - 2.5, s * c + 2.5, 4.5, 5.5, -1.95, 1.95, RED);
      const wing = gate.wing ?? 5.4; // half the boundary wall's length
      b(s * (half + wing) - wing, s * (half + wing) + wing, 0, 1.9, -0.15, 0.15, WHITE);
    }
    grille(-gap, -gap / 2, 2.4, 0.9); grille(gap / 2, gap, 2.4, 0.9);
    if (beam) {
      b(-c + 2.4, c - 2.4, 4.5, 6, -0.5, 0.5, RED);
      both(NAME, 0, 5.25, 0.53, gap * 1.8, Math.min(1.3, gap * 0.26), '#ffffff');
      both(plate, -c, 5, 1.98, 3.6, 0.8, '#0b4f4e', '#ffffff');
      both(plate, c, 5, 1.98, 3.6, 0.8, '#0b4f4e', '#ffffff');
    } else {
      both(NAME, -c, 5, 1.98, 4.8, 0.82, '#ffffff');
      both(plate, c, 5, 1.98, 3.8, 0.84, '#0b4f4e', '#ffffff');
    }
  }
  const stop = (x, z, rad) => { const q = new THREE.Vector3(x, 0, z).applyMatrix4(at); blocks.push([q.x, q.z, rad]); };
  const mid = gate.look === 'main' ? 9.2 : gate.c, reach = gate.look === 'main' ? 24.4 : half + 2 * (gate.wing ?? 5.4);
  for (const s of [-1, 1]) { stop(s * mid, 0, 2.1); for (let x = half; x < reach; x += 0.7) stop(s * x, 0, 0.5); }
  if (gate.look === 'main') stop(0, 0, 1.9);
  const corner = (x, z) => { const q = new THREE.Vector3(x, 0, z).applyMatrix4(at); return [q.x, q.z]; };
  places.push({ name: /প্রধান|ভিসি/.test(gate.name) ? `${plate} (${gate.name})` : plate, note: `${gate.name} · ${gate.where}`, x: gate.x, z: gate.z, y: high, k: 'gate', l: 0, turn: gate.turn, p: [corner(-half, -4), corner(half, -4), corner(half, 4), corner(-half, 4)] });
}
// the name over the entrance between the two administrative buildings
{
  const p = D.buildings.find((b) => b.k === 'acad' && !b.n).p, z = Math.max(...p.map((q) => q[1]));
  box(15, 2.3, 0.5, -74, 5.2, z + 0.2, 0xd98a55);
  const m = sign(NAME, 13.5, 1.8, '#ffffff'); m.position.set(-74, 6.35, z + 0.5); scene.add(m); signs.push(m);
}
// flag stand at the north end of the new road: a stepped base and the national flag
{
  const [x, z] = [-124.2, 7];
  for (let i = 0; i < 3; i++) box(4.8 - i * 1.1, 0.3, 4.8 - i * 1.1, x, i * 0.3, z, i % 2 ? 0xe9e2d4 : 0xb5563c);
  add(new THREE.CylinderGeometry(0.07, 0.1, 11, 10).translate(x, 6.4, z), 0xe8ebec);
  add(new THREE.SphereGeometry(0.17, 10, 8).translate(x, 12, z), 0xd8b45a);
  const cloth = new THREE.PlaneGeometry(4, 2.4, 16, 1), q = cloth.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin((q.getX(i) + 2) * 1.7) * 0.13 * (q.getX(i) + 2) * 0.5);
  blocks.push([x, z, 2.5]);
  const flag = new THREE.Mesh(cloth, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: paint(500, 300, (g) => { g.fillStyle = '#006a4e'; g.fillRect(0, 0, 500, 300); g.fillStyle = '#f42a41'; g.beginPath(); g.arc(225, 150, 100, 0, 7); g.fill(); }) }));
  flag.position.set(x + 2.08, 10.6, z);
  flag.castShadow = true;
  scene.add(flag);
  places.push({ name: 'পতাকা চত্বর', note: 'জাতীয় পতাকা টাঙানোর জায়গা', x, z, y: 12.4, k: 'flag', l: 0, turn: 0.35, p: [[x - 3, z - 3], [x + 3, z - 3], [x + 3, z + 3], [x - 3, z + 3]] });
}
// Shaheed Minar: white frames and a red sun on red steps
{
  const at = new THREE.Matrix4().makeRotationY(-1.4).setPosition(95, 0, 5);
  const b = (x, y, z, w, h, d, c) => add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z).applyMatrix4(at), c);
  for (let i = 0; i < 6; i++) b(0, i * 0.24, 0, 11 - i * 0.9, 0.24, 8.4 - i * 0.9, i % 2 ? 0xa33a30 : 0x8f2f27);
  for (const [x, w, h] of [[0, 1.5, 5.4], [-1.9, 0.85, 3.5], [1.9, 0.85, 3.5], [-3.1, 0.8, 2.5], [3.1, 0.8, 2.5]]) {
    for (const e of [-1, 1]) b(x + (e * w) / 2, 1.44, -0.6, 0.16, h, 0.22, WHITE);
    for (let y = 0; y <= 3; y++) b(x, 1.44 + (y * (h - 0.16)) / 3, -0.6, w, 0.16, 0.22, WHITE);
  }
  add(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 28).rotateX(Math.PI / 2).translate(0, 4.4, -0.85).applyMatrix4(at), 0xc8202b);
  blocks.push([95, 5, 5]);
  places.push({ name: 'শহীদ মিনার', x: 95, z: 5, y: 7.4, k: 'minar', l: 0, turn: -1.4, p: [[90, -1], [100, -1], [100, 11], [90, 11]] });
}
// ------------------------------------------------------------------ details seen in photos and from above
const wallRun = (pts, h, c, t = 0.2) => pts.forEach((a, i) => {
  if (!i) return;
  const [x, z] = pts[i - 1], l = Math.hypot(a[0] - x, a[1] - z);
  box(l + t, h, t, (x + a[0]) / 2, 0, (z + a[1]) / 2, c, -Math.atan2(a[1] - z, a[0] - x));
  for (let k = 0; k <= l; k += 0.7) blocks.push([x + ((a[0] - x) * k) / l, z + ((a[1] - z) * k) / l, 0.35]);
});
const PALE = 0xd8d0c0;
wallRun([[-144.3, -119], [-163, -163], [-165.7, -206], [-127, -223], [-107.4, -138], [-144.3, -119]], 1.1, PALE); // walled plot
wallRun([[-178.5, -103.5], [-161, -111]], 1.6, PALE); wallRun([[-151, -117.5], [-144.3, -119]], 1.6, PALE); // front wall of the VC's residence
wallRun([[38.5, -1], [59, -1]], 1.8, PALE);
for (const [x, z] of [[-161, -111], [-151, -117.5]]) { box(0.7, 2.6, 0.7, x, 0, z, 0xe08748); box(0.9, 0.2, 0.9, x, 2.6, z, WHITE); }
{ // VC's residence: porch, balcony and the small hipped pavilion on the roof
  const top = 2 * FLOOR, c = 0xe98a5c;
  box(6, 0.3, 5, -185, 3.1, -153.8, c); for (const x of [-187.6, -182.4]) { box(0.35, 3.1, 0.35, x, 0, -151.7, c); blocks.push([x, -151.7, 0.3]); }
  box(1.6, 0.22, 7, -171.8, 3.3, -166, c); for (let z = -169.3; z <= -162.6; z += 0.55) box(0.05, 0.9, 0.05, -171.1, 3.5, z, WHITE); box(0.08, 0.08, 7, -171.1, 4.4, -166, WHITE);
  for (const x of [-187.6, -183.4]) for (const z of [-176, -171.8]) box(0.35, 2.4, 0.35, x, top, z, c);
  add(new THREE.ConeGeometry(4, 1.7, 4).rotateY(Math.PI / 4).translate(-185.5, top + 3.2, -173.9), 0xc9683f);
}
{ // administrative building 1: the pillared corner that faces the main gate
  const P = [-115.1, -7.4];
  for (const [q, text] of [[[-104.2, -19.2], NAME], [[-103.7, 3.1], 'UNIVERSITY OF BARISHAL']]) {
    const L = Math.hypot(q[0] - P[0], q[1] - P[1]), mx = (P[0] + q[0]) / 2, mz = (P[1] + q[1]) / 2;
    let nx = (q[1] - P[1]) / L, nz = -(q[0] - P[0]) / L;
    if (nx > 0) { nx = -nx; nz = -nz; }
    const at = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(mx, 0, mz);
    const b = (x0, x1, y0, y1, z0, z1, k) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(at), k);
    b(-L / 2, L / 2, 0.45, 6, 0, 0.32, 0x352d28); b(-L / 2, L / 2, 0, 0.45, 0, 2, 0xb9664a);
    b(-L / 2, L / 2, 3.1, 3.35, 0, 0.7, 0xe08748); b(-L / 2, L / 2, 4.15, 4.25, 0.6, 0.7, WHITE);
    b(-L / 2, L / 2, 6, 7.9, 0, 2, 0xe08748); b(-L / 2, L / 2, 7.9, 8.05, 0, 2.15, WHITE);
    for (let x = -L / 2 + 0.5; x < L / 2; x += (L - 1) / 5.001) add(new THREE.CylinderGeometry(0.24, 0.24, 5.6, 14).translate(x, 3.2, 1.6).applyMatrix4(at), WHITE);
    const m = sign(text, 10.5, 1.15, '#ffffff'); m.position.set(0, 6.95, 2.04); m.updateMatrix(); m.applyMatrix4(at); scene.add(m); signs.push(m);
  }
  const face = new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(-117.9, 7, -7.5);
  add(new THREE.CylinderGeometry(1.05, 1.05, 0.2, 28).rotateX(Math.PI / 2).applyMatrix4(face), WHITE); add(new THREE.CylinderGeometry(0.72, 0.72, 0.26, 28).rotateX(Math.PI / 2).applyMatrix4(face), 0x1d7a4b);
  add(new THREE.CylinderGeometry(0.3, 0.3, 6, 14).translate(-117.6, 3, -7.5), WHITE); blocks.push([-117.6, -7.5, 0.4]);
}
for (let x = -153; x <= -124; x += 3.2) { // red and green posts with white heads along the entrance court
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8).translate(x, 0.11 + i * 0.22, 2.6), [0xf4f1e8, 0xc02a2a, 0x1d7a4b, 0xc02a2a][i]);
  add(new THREE.SphereGeometry(0.15, 10, 8).translate(x, 1, 2.6), 0xffffff);
}
for (const [x, z, t] of [[84, -88, 0], [90, -7, Math.PI]]) { // goal posts
  const at = new THREE.Matrix4().makeRotationY(t).setPosition(x, 0, z), rod = (w, h, dd, a, y, c) => add(new THREE.BoxGeometry(w, h, dd).translate(a, y, c).applyMatrix4(at), 0xf7f7f4);
  for (const s of [-2.6, 2.6]) { rod(0.1, 2.2, 0.1, s, 1.1, 0); rod(0.05, 1.8, 0.05, s, 0.9, -1.5); rod(0.05, 0.05, 1.5, s, 1.95, -0.75); }
  rod(5.3, 0.1, 0.1, 0, 2.2, 0); rod(5.2, 0.05, 0.05, 0, 1.8, -1.5);
  for (let i = -8; i <= 8; i++) rod(0.018, 1.8, 0.018, i * 0.32, 0.9, -1.5); for (let i = 1; i < 6; i++) rod(5.2, 0.018, 0.018, 0, i * 0.32, -1.5);
}
const lamps = [];
for (const [x, z, dx] of [[31.5, 82, 1], [31.4, 52, 1], [29.6, 22, 1], [27, -8, 1], [24.5, -48, 1], [21.5, -86, 1], [18.6, -124, 1], [-20, -151.5, 0], [-58, -139.5, 0], [-95, -127, 0], [-128, -116, 0], [60, -179, 0], [92, -190, 0]].map(([x, z, dx]) => { // lamp posts, moved to the verge of the nearest road
  let m = [Infinity];
  for (const [k, p] of D.roads) p.forEach((b, i) => { if (!i) return; const a = p[i - 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))), px = a[0] + ux * t, pz = a[1] + uz * t, d2 = Math.hypot(x - px, z - pz); if (d2 < m[0]) m = [d2, px, pz, (roadLook[k]?.[0] ?? 2) / 2 + 1.1]; });
  const s = m[3] / (m[0] || 1);
  if (m[0] > 9) return [x, z, dx];
  return dx ? [m[1] - m[3], m[2], dx] : [m[1] + (x - m[1]) * (z > m[2] ? -s : s), m[2] - Math.abs(z - m[2]) * s, dx]; // west or north side, lamp over the road
})) {
  add(new THREE.CylinderGeometry(0.08, 0.14, 6.4, 8).translate(x, 3.2, z), 0xb9b4a9);
  box(dx ? 1.3 : 0.1, 0.08, dx ? 0.1 : 1.3, x + (dx ? 0.6 : 0), 6.2, z + (dx ? 0 : 0.6), 0x8f9495); box(0.5, 0.1, 0.28, x + (dx ? 1.2 : 0), 6.1, z + (dx ? 0 : 1.2), 0xf5f3e4);
  blocks.push([x, z, 0.2]);
  lamps.push([x + (dx ? 1.2 : 0), 6, z + (dx ? 0 : 1.2)]);
}
box(4, 0.35, 8, 66.5, 0, -280, PALE); // steps at the north pond

// pavilion on the pond, and the long blue shed on the east edge
box(6, 0.4, 9, 168, 0.4, 6, 0xd8c9ab, 0.3); box(6, 0.4, 7, 168, 3.6, 6, 0xf4f1e8, 0.3);
for (const [a, b] of [[-2.4, -2.6], [2.4, -2.6], [-2.4, 2.6], [2.4, 2.6]]) box(0.3, 3.4, 0.3, 168 + a, 0.6, 6 + b, 0xefe6d8);
box(7, 3.6, 27, 200.5, 0, -245, 0x4f8f9a);
for (const [n, x, z, k] of [['খেলার মাঠ', -50, 60, 'field'], ['মাঠ', 84, -48, 'field']]) places.push({ name: n, x, z, y: 0.6, k, l: 0, p: SAND[k && x < 0 ? 0 : 1][1] });

// buses at the depot and traffic on the highway
const bus = (x, z, t, c) => { // 10 m long, front towards +x before turning
  const at = new THREE.Matrix4().makeRotationY(t).setPosition(x, 0, z);
  const b = (x0, x1, y0, y1, z0, z1, k) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).applyMatrix4(at), k);
  b(-5, 5, 0.45, 1.6, -1.25, 1.25, c); b(-4.95, 4.9, 1.6, 2.65, -1.2, 1.2, 0x202c33); b(-5, 5, 2.65, 3.05, -1.25, 1.25, c); b(-4.7, 4.6, 3.05, 3.15, -1.1, 1.1, 0xf2f2ee);
  b(-5.01, 5.01, 1.18, 1.3, -1.27, 1.27, 0xf4f1e6); // stripe
  for (let i = 0; i <= 7; i++) for (const s of [-1, 1]) b(-4.98 + i * 1.32, -4.88 + i * 1.32, 1.6, 2.65, s * 1.23 - 0.02, s * 1.23 + 0.02, c);
  for (const s of [-1, 1]) {
    for (const w of [-3.1, 3]) { add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 18).rotateX(Math.PI / 2).translate(w, 0.5, s * 1.14).applyMatrix4(at), 0x17191b); add(new THREE.CylinderGeometry(0.24, 0.24, 0.32, 12).rotateX(Math.PI / 2).translate(w, 0.5, s * 1.14).applyMatrix4(at), 0xa9adb0); }
    b(4.98, 5.05, 0.75, 0.98, s * 0.85 - 0.2, s * 0.85 + 0.2, 0xfff4cf); b(-5.05, -4.98, 0.8, 1.05, s * 0.95 - 0.12, s * 0.95 + 0.12, 0xb01e1e);
    b(4.7, 4.95, 2, 2.4, s * 1.45 - 0.05, s * 1.45 + 0.05, 0x17191b); // mirrors
    const m = new THREE.Mesh(busName.geometry, busName.material); m.position.set(0, 0.88, s * 1.275); if (s < 0) m.rotation.y = Math.PI; m.updateMatrix(); m.applyMatrix4(at); scene.add(m); signs.push(m);
  }
  b(4.95, 5.06, 0.45, 0.62, -1.2, 1.2, 0x2a2e30); b(3.3, 4.1, 0.5, 2.6, 1.22, 1.265, 0x35444c); // bumper and door
  for (const k of [-3.6, -1.2, 1.2, 3.6]) blocks.push([x + Math.cos(t) * k, z - Math.sin(t) * k, 1.4]);
};
const busName = sign(NAME, 4.6, 0.5, '#ffffff');
[0xb3261e, 0x1f5fa8, 0xb3261e, 0xb3261e, 0x1f5fa8].forEach((c, i) => bus(-5 + i * 4.7, 1.6, -Math.PI / 2, c)); // under the depot roof, noses to the yard
bus(-13, 14.6, 0.05, 0xb3261e); bus(-171, 17, 1.53, 0x1f5fa8);
places.push({ name: 'বাস স্টপেজ', note: 'মহাসড়কে, প্রধান গেটের পাশে', x: -171, z: 17, y: 4, k: 'stop', l: 0, p: [[-174, 10], [-168, 10], [-168, 24], [-174, 24]] });
bus(-168.6, 95, 1.53, 0x1f5fa8); bus(-184.6, -20, 1.4, 0xb3261e);
for (const [x, z, t, c] of [[-180.4, 48, 1.5, 0xf2f2ee], [-165, 180, 1.55, 0x2d6d4b], [-205, -90, 1.1, 0xf2c230], [-300, -230, 0.6, 0xf2f2ee], [60, 208, 0.45, 0x2d6d4b]]) { box(4.2, 1.1, 1.8, x, 0.3, z, c, t); box(2.3, 0.8, 1.6, x, 1.4, z, 0x27343a, t); }

const mat = {
  acad: new THREE.MeshLambertMaterial({ map: wallTex.acad, vertexColors: true }),
  hall: new THREE.MeshLambertMaterial({ map: wallTex.hall, vertexColors: true }),
  mosque: new THREE.MeshLambertMaterial({ map: wallTex.mosque, vertexColors: true }),
  house: new THREE.MeshLambertMaterial({ map: wallTex.house, vertexColors: true }),
  roof: new THREE.MeshLambertMaterial({ map: roofTex, vertexColors: true }),
  plain: new THREE.MeshLambertMaterial({ vertexColors: true }),
};
const solid = [];
for (const [k, list] of Object.entries(parts)) {
  if (!list.length) continue;
  const m = new THREE.Mesh(mergeGeometries(list), mat[k]);
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  solid.push(m);
}

// ------------------------------------------------------------------ trees

function leafy() {
  const blobs = [[0, 0.95, 0, 0.95], [0.5, 0.7, 0.3, 0.68], [-0.45, 0.75, 0.32, 0.66], [0.02, 0.7, -0.55, 0.66]].map(([x, y, z, r], i) => new THREE.IcosahedronGeometry(r, phone && i ? 0 : 1).translate(x, y, z));
  const g = mergeGeometries(blobs), a = g.attributes.position, c = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = Math.sin(x * 9 + y * 5) * Math.cos(z * 8 - y * 4) * 0.07;
    a.setXYZ(i, x * (1 + n), y * (1 + n), z * (1 + n));
    c.fill(0.5 + Math.min(1, Math.max(0, y / 1.7)) * 0.6 + n, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const trunk = new THREE.CylinderGeometry(0.06, 0.1, 1.6, 6).translate(0, -0.25, 0);
  const solidG = g.index ? g.toNonIndexed() : g, solidT = trunk.toNonIndexed(), k = new Float32Array(solidT.attributes.position.count * 3);
  for (let i = 0; i < k.length; i += 3) k.set([1.15, 0.36, 0.75], i); // turns the leaf tint into bark brown
  solidT.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return mergeGeometries([solidG, solidT]);
}
/** Jhau (casuarina): tall, narrow, feathery. */
function feathery() {
  const list = [];
  for (let i = 0; i < 7; i++) { const r = (phone ? 0.22 : 0.19) * (1 - i / 8.5), y = 0.3 + i * 0.24; list.push(new THREE.ConeGeometry(r, 0.46, phone ? 6 : 9, 1).translate(Math.sin(i * 2.4) * 0.05, y, Math.cos(i * 2.4) * 0.05).toNonIndexed()); }
  const g = mergeGeometries(list), a = g.attributes.position, c = new Float32Array(a.count * 3);
  for (let i = 0; i < a.count; i++) c.fill(0.5 + a.getY(i) * 0.16 + Math.sin(a.getX(i) * 40) * 0.06, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const t = new THREE.CylinderGeometry(0.02, 0.045, 1.2, 6).translate(0, -0.4, 0).toNonIndexed(), k = new Float32Array(t.attributes.position.count * 3);
  for (let i = 0; i < k.length; i += 3) k.set([1.5, 0.72, 1.0], i);
  t.setAttribute('color', new THREE.BufferAttribute(k, 3));
  return mergeGeometries([g, t]);
}
const JHAU = [];
{
  const row = (pts, gap, wide) => pts.forEach((a, i) => { if (!i) return; const [x, z] = pts[i - 1], l = Math.hypot(a[0] - x, a[1] - z); for (let k = 0; k < l; k += gap) JHAU.push([x + ((a[0] - x) * k) / l + (rnd() - 0.5) * wide, z + ((a[1] - z) * k) / l + (rnd() - 0.5) * wide]); });
  row([[-222, -182], [-211, -152], [-196, -122], [-184, -106]], 2.6, 3.5); // along the highway side of the VC's garden
  row([[15, -84], [20, -20]], 3.6, 2.4); row([[38, -74], [40, -28]], 5, 2.4); // by the central field
  const clear = ([x, z]) => D.roads.every(([k, p]) => p.every((b, i) => { if (!i) return true; const a = p[i - 1], ux = b[0] - a[0], uz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1))); return Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t) > (roadLook[k]?.[0] ?? 2) / 2 + 1.4; }));
  JHAU.splice(0, JHAU.length, ...JHAU.filter(clear));
}
const n = D.trees.length / 3;
const groves = new Map(); // trees in 120 m squares, so those out of view are skipped
const o = new THREE.Object3D(), col = new THREE.Color();
for (let i = 0; i < n; i++) {
  // keep the gates and the monument in clear view
  const hidden = places.some((q) => {
    if (q.turn === undefined) return false;
    const dx = D.trees[i * 3] - q.x, dz = D.trees[i * 3 + 1] - q.z, front = dx * Math.sin(q.turn) + dz * Math.cos(q.turn), side = Math.abs(dx * Math.cos(q.turn) - dz * Math.sin(q.turn));
    const wide = q.k === 'gate' ? 15 : 9;
    return Math.hypot(dx, dz) < wide || (front > 0 && front < 40 && side < wide);
  });
  const r = hidden ? 0.001 : D.trees[i * 3 + 2];
  o.rotation.y = rnd() * 6.3;
  o.scale.set(r, r * (0.95 + rnd() * 0.5), r);
  o.position.set(D.trees[i * 3], o.scale.y, D.trees[i * 3 + 1]); // the crown stands on its trunk
  o.updateMatrix();
  const gx = Math.floor(o.position.x / 120), gz = Math.floor(o.position.z / 120), id = `${gx},${gz}`;
  if (!groves.has(id)) groves.set(id, { x: gx * 120 + 60, z: gz * 120 + 60, list: [] });
  groves.get(id).list.push([o.matrix.clone(), col.setHSL(0.245 + rnd() * 0.06, 0.42 + rnd() * 0.14, 0.27 + rnd() * 0.11).clone()]);
}
const treeGeo = leafy(), treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const chunks = [...groves.values()].map(({ x, z, list }) => {
  const m = new THREE.InstancedMesh(treeGeo, treeMat, list.length);
  list.forEach(([a, c], i) => { m.setMatrixAt(i, a); m.setColorAt(i, c); });
  m.castShadow = m.receiveShadow = true;
  m.userData = { x, z };
  scene.add(m);
  return m;
});
for (const part of [JHAU.filter((q) => q[0] < -100), JHAU.filter((q) => q[0] > -100)]) {
  const m = new THREE.InstancedMesh(feathery(), treeMat, part.length);
  part.forEach(([x, z], i) => {
    const h = 5.6 + rnd() * 2.6; // about 11 to 16 m tall
    o.position.set(x, h, z); o.rotation.y = rnd() * 6.3; o.scale.set(h * 0.95, h, h * 0.95); o.updateMatrix();
    m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setHSL(0.3 + rnd() * 0.04, 0.26 + rnd() * 0.1, 0.24 + rnd() * 0.07));
  });
  m.castShadow = m.receiveShadow = true;
  m.userData = { x: part[0][0], z: part[0][1], jhau: true };
  scene.add(m); chunks.push(m);
}

// ------------------------------------------------------------------ camera

const MAX = 1700; // far enough for the whole campus on a narrow phone
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: !still, dampingFactor: 0.09, minDistance: 18, maxDistance: MAX, maxPolarAngle: 1.5, screenSpacePanning: false, zoomToCursor: true });
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.listenToKeyEvents(canvas);

let isFlat = false, drift = 0, tween = null, dirty = true, chosen = null;
const sph = new THREE.Spherical(), off = new THREE.Vector3();
const place = (t, r, phi, theta) => {
  controls.target.copy(t);
  camera.position.copy(t).add(off.setFromSphericalCoords(r, Math.max(0.001, phi), theta));
  camera.lookAt(t);
};
function fly(target, r, phi, theta, ms = 900, turning = 0) { // turning: keeps going round afterwards, radians a second
  drift = still ? 0 : turning;
  sph.setFromVector3(off.copy(camera.position).sub(controls.target));
  let turn = theta - sph.theta;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  tween = { t0: performance.now(), ms: still ? 1 : ms, a: controls.target.clone(), b: target.clone(), r: [sph.radius, r], p: [sph.phi, phi], h: [sph.theta, turn] };
  controls.enabled = false;
}
fly.stop = () => { if (!drift) return; drift = 0; tween = null; controls.enabled = !walk.on; };
const now = () => sph.setFromVector3(off.copy(camera.position).sub(controls.target));
/** The closest view that holds the whole campus, clear of the buttons and the title. */
function whole(phi, theta) {
  const cam = camera.clone(), t = new THREE.Vector3(), q = new THREE.Vector3(), w = canvas.clientWidth, h = canvas.clientHeight;
  const top = phi ? Math.min(0.42, 1 - 170 / h) : 1 - 170 / h, low = -1 + (w <= 600 ? 270 : 190) / h, edge = 1 - 24 / w;
  for (let r = 420; ; r += 20) {
    let best = null, gap = Infinity;
    for (let z = -120; z <= 160; z += 10) for (let x = -30; x <= 50; x += 10) {
      t.set(x, 0, z);
      cam.position.copy(t).add(q.setFromSphericalCoords(r, Math.max(0.001, phi), theta));
      cam.lookAt(t);
      cam.updateMatrixWorld();
      const pts = D.campus.map(([a, b]) => q.set(a, 0, b).project(cam).toArray()), xs = pts.map((c) => c[0]), ys = pts.map((c) => c[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      if (r < MAX && (x0 < -edge || x1 > edge || y0 < low || y1 > top)) continue;
      const g = Math.abs(x0 + x1) + Math.abs(y0 + y1 - top - low); // most centred
      if (g < gap) { gap = g; best = t.clone(); }
    }
    if (best) {
      controls.maxDistance = Math.min(MAX, r * 1.12); // no further out than the drawn area
      return [best, r, phi, theta];
    }
  }
}
const LOW = [1.12, -0.62]; // the first look: from the highway side, with the sky in view
/** The first look: low from the highway side over the main gate, with plenty of sky. */
const hero = () => { whole(...LOW); const tall = Math.max(1, 1.15 / camera.aspect); return [new THREE.Vector3(-62, 34 * tall, -22), 430 * Math.min(1.45, tall), 1.35, -0.72]; };
const home = () => fly(...(isFlat ? whole(0, 0) : hero()), 1300);
function setFlat(v, quiet) {
  isFlat = v;
  $('d2').setAttribute('aria-pressed', v);
  $('d3').setAttribute('aria-pressed', !v);
  controls.enableRotate = !v;
  controls.maxPolarAngle = v ? 0.001 : 1.5;
  if (quiet) return whole(...(v ? [0, 0] : LOW));
  const s = now();
  whole(...(v ? [0, 0] : LOW)); // each view has its own zoom limit
  fly(controls.target, Math.min(controls.maxDistance, s.radius), ...(v ? [0, 0] : LOW));
}

// ------------------------------------------------------------------ labels, list and card

const bn = (x) => String(x).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const about = { villa: 'উপাচার্যের বাসভবন', quarter: 'শিক্ষকদের আবাসন', class: 'ভিসির বাসভবনের পাশে, ১ তলা', acad: 'ভবন', hall: 'আবাসিক হল', mosque: 'মসজিদ', small: 'স্থাপনা', shed: 'বাস রাখার জায়গা', stage: 'খোলা মঞ্চ', kiosk: 'চত্বর', minar: 'কেন্দ্রীয় মাঠের পাশে', field: 'মাঠ' };
const rank = { villa: 1, quarter: 1, class: 2, acad: 1, hall: 0, mosque: 2, gate: 0, minar: 3, flag: 3, field: 3, shed: 3, stop: 4, stage: 4, small: 5, kiosk: 6 };
places.sort((a, b) => rank[a.k] - rank[b.k] || a.z - b.z); // of two neighbours the northern name goes above, the southern below
places.forEach((pl) => {
  pl.el = document.createElement('button');
  pl.el.className = 'lb';
  pl.el.append(Object.assign(document.createElement('b'), { textContent: pl.name }));
  pl.el.onclick = () => choose(pl);
  $('labels').append(pl.el);
});
function choose(pl, move) {
  chosen?.el.classList.remove('on');
  chosen = pl;
  dirty = true;
  $('card').hidden = !pl;
  if (!pl) return;
  pl.el.classList.add('on');
  $('card').querySelector('h2').textContent = pl.name;
  $('card').querySelector('p').textContent = (pl.note ?? about[pl.k]) + (['acad', 'hall', 'quarter'].includes(pl.k) && pl.osm ? ` · ${bn(pl.l)} তলা` : '');
  if (!move) return;
  const small = pl.turn !== undefined; // gates and the monument: come close, face the front
  fly(new THREE.Vector3(pl.x, small && !isFlat ? (pl.k === 'flag' ? 6 : 3.5) : 0, pl.z), small ? (pl.k === 'gate' ? 44 : 32) * Math.max(1, 1.15 / camera.aspect) : 230, isFlat ? 0 : small ? 1.3 : 0.95, isFlat ? 0 : small ? pl.turn : now().theta);
}

const v = new THREE.Vector3();
function drawLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight, used = [], me = walk.on ? walk.state : null;
  if (!layers[0].on) { for (const pl of places) pl.el.hidden = true; return; }
  const list = me ? walk.inSight() : chosen ? [chosen, ...places.filter((q) => q !== chosen)] : places;
  if (me) for (const pl of places) if (!list.includes(pl)) pl.el.hidden = true;
  for (const pl of list) {
    v.set(pl.x, me ? Math.min(pl.y, 6) : pl.y, pl.z).project(camera);
    const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h;
    pl.w ||= pl.el.firstChild.offsetWidth || pl.name.length * 8;
    // the name goes above its dot, or below it when another name is in the way
    const free = (r) => !used.some((u) => r[0] < u[2] && r[2] > u[0] && r[1] < u[3] && r[3] > u[1]);
    const spots = [[x - pl.w / 2 - 3, y - 48, x + pl.w / 2 + 3, y], [x - pl.w / 2 - 3, y, x + pl.w / 2 + 3, y + 48]];
    const at = v.z < 1 && x > 0 && x < w && y > 30 && y < h ? spots.findIndex(free) : -1, show = at >= 0;
    if (show) { used.push(spots[at]); pl.el.classList.toggle('below', at === 1); }
    pl.el.hidden = !show;
    if (show) pl.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}

// ------------------------------------------------------------------ taps and buttons

const ray = new THREE.Raycaster();
let down = null, named = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; });
// a drag, pinch or wheel that starts on a name moves the map too; a short tap still opens the place
$('labels').addEventListener('pointerdown', (e) => {
  if (e.isPrimary) named = places.find((pl) => pl.el.contains(e.target)) ?? null;
  canvas.dispatchEvent(new PointerEvent('pointerdown', e));
});
$('labels').addEventListener('wheel', (e) => { e.preventDefault(); canvas.dispatchEvent(new WheelEvent('wheel', e)); }, { passive: false });
canvas.addEventListener('pointerup', (e) => {
  const name = named; named = null;
  if (name && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) <= 7 && performance.now() - down[2] <= 500) return choose(name);
  if (walk.on || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7 || performance.now() - down[2] > 500) return;
  const b = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), camera);
  const hit = ray.intersectObjects([...solid, ...signs, ground], false)[0]?.point;
  if (!hit) return choose(null);
  // step a little into the wall that was hit, so its own footprint matches
  const x = hit.x + ray.ray.direction.x * 0.6, z = hit.z + ray.ray.direction.z * 0.6;
  choose(places.find((pl) => inside(pl.p, x, z) || (pl.p2 && inside(pl.p2, x, z)) || (pl.k === 'kiosk' && Math.hypot(pl.x - x, pl.z - z) < 5)) ?? null);
});
$('close').onclick = () => choose(null);
function leaveWalk() {
  if (!walk.on) return;
  walk.stop();
  tools.clearWay();
  controls.enabled = true;
  $('walk').setAttribute('aria-pressed', false);
  $('d3').setAttribute('aria-pressed', true);
  place(...hero());
  dirty = true;
}
$('d2').onclick = () => { leaveWalk(); setFlat(true); };
$('d3').onclick = () => { leaveWalk(); setFlat(false); };
function startWalk(path, end) {
  tools.hide(); tools.stopTour(); choose(null);
  tween = null; drift = 0; isFlat = false; controls.enableRotate = true; controls.maxPolarAngle = 1.5; controls.enabled = false;
  for (const b of ['d2', 'd3']) $(b).setAttribute('aria-pressed', false);
  $('walk').setAttribute('aria-pressed', true);
  walk.start();
  if (path) { walk.put(...path[0], Math.atan2(path[1][0] - path[0][0], path[1][1] - path[0][1])); walk.goTo(end); tools.drawWay(path, true); }
}
startWalk.leave = leaveWalk;
$('walk').onclick = () => (walk.on ? leaveWalk() : (tools.clearWay(), startWalk()));
$('exit').onclick = () => { leaveWalk(); $('walk').focus(); };
const zoom = (k) => { const s = now(); fly(controls.target, Math.min(controls.maxDistance, Math.max(18, s.radius * k)), s.phi, s.theta, 300); };
$('in').onclick = () => zoom(0.7);
$('out').onclick = () => zoom(1.4);
$('turn').onclick = () => { const s = now(); fly(controls.target, s.radius, s.phi, s.theta + Math.PI / 4, 600); };

function size() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  dirty = true;
}
// ------------------------------------------------------------------ air, layers and tools

const edgeLine = (() => { // the campus boundary, a low band of light
  const p = [...D.campus, D.campus[0]], pos = [], idx = [];
  p.forEach(([x, z], i) => { pos.push(x, 0.4, z, x, 3, z); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffd23f, side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false }));
  m.visible = false; scene.add(m); return m;
})();
const layers = [
  { name: 'জায়গার নাম', on: true, set() {} }, // the first one is read by drawLabels
  { name: 'গাছপালা', on: true, set: (v) => chunks.forEach((c) => c.layers.set(v ? 0 : 1)) },
  { name: 'ভবন ও গেট', on: true, set: (v) => [...solid, ...signs].forEach((m) => (m.visible = v)) },
  { name: 'পুকুর ও খাল', on: true, set: (v) => (water.visible = v) },
  { name: 'ক্যাম্পাসের সীমানা', on: false, set: (v) => (edgeLine.visible = v) },
];
const air = createAir({ scene, camera, renderer, sun, fill, water, materials: [mat.acad, mat.hall, mat.mosque, mat.house], lamps, phone, still, paint });
const walk = createWalk({ air, D, scene, camera, canvas, renderer, sun, water, far, groundCanvas: groundTex.image, turf: [SAND[0][1], SAND[1][1]], G, chunks, places, blocks, inside, paint, phone, still });
const fit = new ResizeObserver(size);
fit.observe(canvas);
size();
place(...hero());
const tools = createTools({ scene, camera, canvas, renderer, places, choose, fly, home, whole: () => fly(...whole(...LOW), 1300), walk, air, layers, startWalk, setFlat, still, redraw: (shadows) => { dirty = true; if (shadows) renderer.shadowMap.needsUpdate = true; } });
let touched = performance.now(), drawn = 0; // sky, water and birds move for a while after the last touch, then rest to save battery
for (const n of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(n, () => { touched = performance.now(); }, { passive: true });

function frame(t) {
  requestAnimationFrame(frame);
  tools.step(t);
  if (walk.on) {
    walk.update(t);
    air.step(t, 0);
    renderer.render(scene, camera);
    drawLabels();
    return;
  }
  if (tween) {
    const f = Math.min(1, Math.max(0, (t - tween.t0) / tween.ms)), e = f < 0.5 ? 4 * f ** 3 : 1 - (2 - 2 * f) ** 3 / 2;
    place(off.clone().lerpVectors(tween.a, tween.b, e), tween.r[0] + (tween.r[1] - tween.r[0]) * e, tween.p[0] + (tween.p[1] - tween.p[0]) * e, tween.h[0] + tween.h[1] * e);
    dirty = true;
    if (f === 1) { tween = null; controls.enabled = !drift; }
  } else if (drift) {
    const s = now(); place(controls.target, s.radius, s.phi, s.theta + drift * Math.min(0.05, (t - drawn) / 1000)); dirty = true;
  } else if (controls.update()) dirty = true;
  const alive = !still && !document.hidden && !isFlat && (t - touched < (phone ? 25000 : 90000) || air.rain || tools.busy);
  if (!dirty && !(alive && t - drawn > 30)) return; // draw only when something changed, to save battery
  dirty = false; drawn = t;
  air.step(t, now().radius);
  controls.target.x = Math.min(330, Math.max(-330, controls.target.x));
  controls.target.z = Math.min(330, Math.max(-430, controls.target.z));
  renderer.render(scene, camera);
  drawLabels();
}
requestAnimationFrame(frame);
document.fonts.ready.then(() => { places.forEach((pl) => (pl.w = 0)); dirty = true; });
$('wait').hidden = true;
tellApp('ready');
window.campus3d = { air, tools, fly, walk, renderer, scene, camera, controls, places, choose, setFlat, home, redraw: () => (dirty = true) };
