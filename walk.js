// Walking mode: one person walks the campus roads, seen from behind or through their eyes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = (id) => document.getElementById(id);
const START = [45.4, 191.4]; // on Bhola Road, just outside gate 1
const TOUR = ['বাস ডিপো', 'শহীদ মিনার', 'সুফিয়া কামাল চত্বর', 'শিক্ষক কোয়ার্টার', 'মুক্তমঞ্চ', 'একতলা ক্লাসরুম', 'ভিসির বাসভবন', 'গেট নম্বর ৩ (প্রধান গেট)', 'পতাকা চত্বর', 'কেন্দ্রীয় লাইব্রেরি ও মেডিকেল সেন্টার', 'গেট নম্বর ১'];
const HAZE = 0xd3e0e6;

export function createWalk({ D, scene, camera, canvas, renderer, sun, water, far, groundCanvas, turf, G, chunks, places, blocks, inside, paint, phone, still }) {
  const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
  const edge = (p, x, y) => p.reduce((m, a, i) => Math.min(m, seg(x, y, a, p[(i + 1) % p.length])), Infinity);

  // ---------------------------------------------------------------- what cannot be walked through
  const solids = [...D.buildings.filter((b) => !['shed', 'kiosk', 'stage'].includes(b.k)).map((b) => b.p), ...D.water].map((p) => {
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    return { p, x0: Math.min(...xs) - 1, x1: Math.max(...xs) + 1, y0: Math.min(...ys) - 1, y1: Math.max(...ys) + 1 };
  });
  const cells = new Map(), key = (x, y) => Math.floor(x / 8) * 1000 + Math.floor(y / 8);
  const put = (x, y, r) => { const k = key(x, y); cells.has(k) || cells.set(k, []); cells.get(k).push([x, y, r]); };
  for (const [x, y, r] of blocks) put(x, y, r);
  const inBuilding = (x, y, m) => solids.some((s) => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1 && (inside(s.p, x, y) || edge(s.p, x, y) < m));
  function blocked(x, y) {
    if (x < -325 || x > 325 || y < -425 || y > 325 || inBuilding(x, y, 0.45)) return true;
    for (let i = 1; i < D.canal.length; i++) if (seg(x, y, D.canal[i - 1], D.canal[i]) < 6.3 && D.roads.every(([, p]) => p.every((a, j) => !j || seg(x, y, p[j - 1], a) > 2.5))) return true;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [u, v, r] of cells.get(key(x + a * 8, y + b * 8)) ?? []) if (Math.hypot(x - u, y - v) < r + 0.3) return true;
    return false;
  }

  // ---------------------------------------------------------------- road network
  const nodes = [], links = [];
  D.roads.forEach(([, p], way) => {
    let last = -1;
    p.forEach((a, i) => {
      const from = i ? p[i - 1] : a, n = i ? Math.max(1, Math.ceil(Math.hypot(a[0] - from[0], a[1] - from[1]) / 3)) : 1;
      for (let k = i ? 1 : n; k <= n; k++) {
        const x = from[0] + ((a[0] - from[0]) * k) / n, y = from[1] + ((a[1] - from[1]) * k) / n;
        if (Math.abs(x) > 320 || y < -420 || y > 320 || inBuilding(x, y, 0.5)) { last = -1; continue; }
        nodes.push([x, y, way]); links.push([]);
        const me = nodes.length - 1;
        if (last >= 0) { links[me].push(last); links[last].push(me); }
        last = me;
      }
    });
  });
  for (let i = 0; i < nodes.length; i++) for (let j = 0; j < i; j++) if (nodes[i][2] !== nodes[j][2] && Math.abs(nodes[i][0] - nodes[j][0]) < 3.2 && Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]) < 3.2) { links[i].push(j); links[j].push(i); }
  const busy = D.roads.map(([k]) => (k.startsWith('trunk') ? 5 : 1)); // keep off the highway when there is another way
  const span = (a, b) => Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]) * busy[nodes[a][2]];
  function explore(from) { // shortest way from one node to all others
    const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), heap = [[0, from]];
    dist[from] = 0;
    while (heap.length) {
      const top = heap[0], end = heap.pop();
      if (heap.length) { let i = 0; heap[0] = end; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } }
      if (top[0] > dist[top[1]]) continue;
      for (const n of links[top[1]]) {
        const d = top[0] + span(top[1], n);
        if (d >= dist[n]) continue;
        dist[n] = d; prev[n] = top[1]; heap.push([d, n]);
        for (let i = heap.length - 1; i && heap[(i - 1) >> 1][0] > heap[i][0]; i = (i - 1) >> 1) [heap[(i - 1) >> 1], heap[i]] = [heap[i], heap[(i - 1) >> 1]];
      }
    }
    return { dist, prev };
  }
  const nearest = (x, y, ok = () => true) => { let b = -1, m = Infinity; nodes.forEach((n, i) => { const d = Math.hypot(n[0] - x, n[1] - y); if (d < m && ok(i)) { m = d; b = i; } }); return b; };
  function routeTo(pl) {
    const { dist, prev } = explore(nearest(pos.x, pos.z));
    // the closest point of the road that can be reached and is a few steps from the wall
    let to = -1, m = Infinity;
    nodes.forEach((n, i) => { if (dist[i] === Infinity) return; const e = inside(pl.p, n[0], n[1]) ? 0 : edge(pl.p, n[0], n[1]), d = pl.k === 'gate' ? Math.hypot(n[0] - pl.x, n[1] - pl.z) : Math.abs(e - 7) + dist[i] * 0.002; if (d < m) { m = d; to = i; } });
    const path = [];
    for (let i = to; i >= 0; i = prev[i]) path.unshift([nodes[i][0], nodes[i][1]]);
    return path;
  }

  // ---------------------------------------------------------------- people
  const paintGeo = (g, color) => { const q = g.index ? g.toNonIndexed() : g, c = new THREE.Color(color), n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; };
  const ball = (x, y, z, a, b, c, color) => paintGeo(new THREE.SphereGeometry(1, 14, 10).scale(a, b, c).translate(x, y, z), color);
  const limb = (r0, r1, len, color) => [paintGeo(new THREE.CylinderGeometry(r0, r1, len, 10).translate(0, -len / 2, 0), color), ball(0, 0, 0, r0, r0, r0, color)];
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shade = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: paint(128, 128, (g) => { const s = g.createRadialGradient(64, 64, 4, 64, 64, 62); s.addColorStop(0, 'rgba(20,28,18,.62)'); s.addColorStop(0.55, 'rgba(20,28,18,.36)'); s.addColorStop(1, 'rgba(20,28,18,0)'); g.fillStyle = s; g.fillRect(0, 0, 128, 128); }) });
  const sunTurn = Math.atan2(330, -330); // shadows fall away from the sun
  function person({ shirt, legs, skin = 0x9a6a48, hair = 0x17120f, bag, kameez }) {
    const root = new THREE.Group(), body = new THREE.Group(), mesh = (list) => new THREE.Mesh(mergeGeometries(list), cloth);
    const profile = (kameez ? [[0.23, -0.42], [0.2, -0.1], [0.15, 0.14], [0.18, 0.36], [0.19, 0.46], [0.1, 0.55], [0.05, 0.58]] : [[0.155, -0.08], [0.16, 0], [0.155, 0.12], [0.185, 0.34], [0.195, 0.45], [0.11, 0.55], [0.055, 0.58]]).map(([x, y]) => new THREE.Vector2(x, y));
    const top = [paintGeo(new THREE.LatheGeometry(profile, 18).scale(1, 1, 0.66), shirt), paintGeo(new THREE.CylinderGeometry(0.05, 0.055, 0.12, 10).translate(0, 0.61, 0), skin), ball(0, 0.77, 0.01, 0.092, 0.122, 0.105, skin), ball(0, 0.765, 0.115, 0.015, 0.022, 0.018, skin), ball(0, 0.815, -0.018, 0.102, 0.105, 0.112, hair)];
    for (const s of [-1, 1]) top.push(ball(s * 0.036, 0.785, 0.1, 0.012, 0.009, 0.01, 0x15100d), ball(s * 0.093, 0.77, 0, 0.014, 0.03, 0.02, skin));
    if (kameez) top.push(ball(0, 0.66, -0.085, 0.075, 0.2, 0.045, hair), paintGeo(new THREE.TorusGeometry(0.12, 0.035, 8, 20).rotateX(1.35).scale(1.1, 1, 1).translate(0, 0.52, 0.02), 0xf0dfc0));
    else top.push(paintGeo(new THREE.CylinderGeometry(0.158, 0.158, 0.045, 18).scale(1, 1, 0.67).translate(0, -0.05, 0), 0x2a211b));
    if (bag) { top.push(ball(0, 0.26, -0.2, 0.15, 0.21, 0.095, bag), ball(0, 0.17, -0.27, 0.1, 0.09, 0.05, bag)); for (const s of [-1, 1]) top.push(paintGeo(new THREE.TorusGeometry(0.13, 0.017, 6, 14).scale(0.7, 1.25, 1).rotateY(Math.PI / 2).translate(s * 0.115, 0.36, 0), bag)); }
    body.add(mesh(top));
    body.position.y = 0.94;
    const joints = {};
    for (const [n, s] of [['L', 1], ['R', -1]]) {
      const thigh = mesh(limb(0.082, 0.062, 0.43, legs)), shin = mesh([...limb(0.062, 0.046, 0.41, legs), paintGeo(new THREE.CapsuleGeometry(0.045, 0.15, 4, 8).rotateX(Math.PI / 2).translate(0, -0.44, 0.055), 0x2b2523)]);
      thigh.position.set(s * 0.085, -0.02, 0); shin.position.y = -0.43; thigh.add(shin); body.add(thigh);
      const arm = mesh([...limb(0.05, 0.047, 0.17, shirt), ...limb(0.043, 0.037, 0.29, skin)]), fore = mesh([...limb(0.037, 0.028, 0.25, skin), ball(0, -0.29, 0.005, 0.03, 0.055, 0.02, skin)]);
      arm.position.set(s * 0.182, 0.465, 0); arm.rotation.z = s * 0.07; fore.position.y = -0.29; arm.add(fore); body.add(arm);
      Object.assign(joints, { ['thigh' + n]: thigh, ['shin' + n]: shin, ['arm' + n]: arm, ['fore' + n]: fore });
    }
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 2.1).rotateX(-Math.PI / 2).translate(0, 0.03, -0.72), shade);
    root.add(body, shadow);
    scene.add(root);
    let phase = Math.random() * 6;
    return {
      root,
      step(speed, dt) {
        phase += dt * (speed > 4 ? 10.5 : speed * 2.75);
        const run = speed > 4, a = speed < 0.1 ? 0 : run ? 0.85 : 0.5, sin = Math.sin(phase);
        joints.thighL.rotation.x = -sin * a; joints.thighR.rotation.x = sin * a;
        joints.shinL.rotation.x = Math.max(0, Math.cos(phase)) * a * 1.35 + 0.04; joints.shinR.rotation.x = Math.max(0, -Math.cos(phase)) * a * 1.35 + 0.04;
        joints.armL.rotation.x = sin * a * 0.8; joints.armR.rotation.x = -sin * a * 0.8;
        joints.foreL.rotation.x = joints.foreR.rotation.x = run ? -1.3 : -0.22 - a * 0.25;
        body.position.y = 0.93 - Math.abs(sin) * a * 0.07;
        body.rotation.x = run ? 0.12 : 0.02;
        shadow.rotation.y = sunTurn - root.rotation.y;
      },
    };
  }
  const me = person({ shirt: 0x2d6f9e, legs: 0x26324a, bag: 0x3b3f45 });
  const pos = me.root.position;
  pos.set(START[0], 0, START[1]);
  const looks = [
    { shirt: 0xb8443a, legs: 0x2a2f3a }, { shirt: 0x2f8a6b, legs: 0xe8e2d2, kameez: true }, { shirt: 0xe9e6dc, legs: 0x33373f, bag: 0x7a3b2c }, { shirt: 0x9a4f86, legs: 0x3a2a3c, kameez: true, skin: 0xb07d58 },
    { shirt: 0xd19a35, legs: 0x3a4a63 }, { shirt: 0x3d4f96, legs: 0xdfe3ea, kameez: true, bag: 0x2b2b30 }, { shirt: 0x5e6b3b, legs: 0x4a4038, bag: 0x23304a }, { shirt: 0xd4dce2, legs: 0x20242b, skin: 0x7d5237 },
  ].slice(0, phone ? 5 : 8);
  const inCampus = nodes.map((n) => inside(D.campus, n[0], n[1]));
  const others = looks.map((l) => ({ ...person(l), at: -1, from: -1, speed: 1.15 + Math.random() * 0.4, side: Math.random() < 0.5 ? -1 : 1 }));
  function sendOut(o, near) { // put a passer-by on a campus road, not too close to the walker
    const pool = nodes.map((_, i) => i).filter((i) => { const d = Math.hypot(nodes[i][0] - pos.x, nodes[i][1] - pos.z); return inCampus[i] && links[i].length && d > near && d < 85; });
    if (!pool.length) { o.root.visible = false; o.at = -1; return; }
    o.from = pool[Math.floor(Math.random() * pool.length)]; o.at = links[o.from][0];
    o.root.visible = true; o.root.position.set(nodes[o.from][0], 0, nodes[o.from][1]);
  }
  function strollers(dt) {
    for (const o of others) {
      const p = o.root.position;
      if (o.at < 0 || Math.hypot(p.x - pos.x, p.z - pos.z) > 100) { sendOut(o, 40); continue; }
      const [ax, az] = nodes[o.from], [bx, bz] = nodes[o.at], l = Math.hypot(bx - ax, bz - az) || 1;
      const tx = bx - ((bz - az) / l) * o.side * 1.3 - p.x, tz = bz + ((bx - ax) / l) * o.side * 1.3 - p.z, d = Math.hypot(tx, tz);
      if (d < 0.6) {
        const next = links[o.at].filter((i) => i !== o.from && inCampus[i]), was = o.from;
        o.from = o.at; o.at = next.length ? next[Math.floor(Math.random() * next.length)] : was;
        continue;
      }
      p.x += (tx / d) * o.speed * dt; p.z += (tz / d) * o.speed * dt;
      o.root.rotation.y = swing(o.root.rotation.y, Math.atan2(tx, tz), dt * 5);
      o.step(o.speed, dt);
    }
  }
  const swing = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k);

  // ---------------------------------------------------------------- sky, leaves and grass close to the walker
  const sky = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: paint(2048, 1024, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h / 2); s.addColorStop(0, '#3f7fc0'); s.addColorStop(0.55, '#86b4d9'); s.addColorStop(0.9, '#cbdde6'); s.addColorStop(1, '#d3e0e6');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let c = 0; c < 26; c++) {
      const x = hash(c, 1) * w, y = h * (0.2 + hash(c, 2) * 0.23), size = 24 + hash(c, 3) * 60;
      for (let i = 0; i < 46; i++) {
        const u = x + (hash(c, i + 9) - 0.5) * size * 4.4, v = y - hash(i, c + 5) * size * 0.55 * (1 - Math.abs(u - x) / (size * 2.4)), r = size * (0.2 + hash(i, c) * 0.4);
        for (const o of [-w, 0, w]) { const f = g.createRadialGradient(u + o, v, 0, u + o, v, r); f.addColorStop(0, 'rgba(255,255,255,.34)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(u + o - r, v - r, r * 2, r * 2); }
      }
    }
  }) }));
  sky.renderOrder = -1; sky.visible = false; sky.frustumCulled = false;
  scene.add(sky);

  const leafMap = paint(256, 256, (g) => {
    for (let i = 0; i < 150; i++) {
      const a = hash(i, 3) * 6.3, d = Math.sqrt(hash(i, 4)) * 96, l = 15 + hash(i, 5) * 13, t = 0.5 + hash(i, 6) * 0.5;
      g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(a + (hash(i, 7) - 0.5) * 2.4);
      g.fillStyle = `rgb(${200 * t + 40},${215 * t + 40},${170 * t + 40})`;
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill(); g.restore();
    }
  });
  const crown = (() => {
    const lobes = [[0, 0.95, 0, 0.95], [0.5, 0.7, 0.3, 0.68], [-0.45, 0.75, 0.32, 0.66], [0.02, 0.7, -0.55, 0.66]]; // the same four balls as the plain crown
    const pickLobe = (i) => (i % 2 ? 1 + (((i - 1) / 2) % 3) : 0); // the top ball is the largest
    const list = [], n = phone ? 132 : 270, up = new THREE.Vector3(0, 0, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), dir = new THREE.Vector3(), roll = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const [lx, ly, lz, lr] = lobes[pickLobe(i)], y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      dir.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const px = lx + dir.x * lr, py = ly + dir.y * lr, pz = lz + dir.z * lr;
      if (lobes.some(([a, b, c, d], k) => k !== pickLobe(i) && Math.hypot(px - a, py - b, pz - c) < d * 0.88)) continue;
      const s = (phone ? 0.72 : 0.56) + hash(i, 8) * 0.26, g = new THREE.PlaneGeometry(s, s);
      q.setFromUnitVectors(up, dir.clone().add(new THREE.Vector3(hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5).multiplyScalar(0.9)).normalize()).multiply(roll.setFromAxisAngle(up, hash(i, 4) * 6));
      g.applyMatrix4(m.makeRotationFromQuaternion(q)).translate(lx + dir.x * lr * 1.04, ly + dir.y * lr * 1.04, lz + dir.z * lr * 1.04);
      const c = new Float32Array(12).fill(0.75 + dir.y * 0.38 + hash(i, 5) * 0.2);
      for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, dir.x, dir.y, dir.z);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      list.push(g);
    }
    return mergeGeometries(list);
  })();
  const lit = (m) => { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);'); }; return m; }; // both sides of a leaf get the same light
  const LEAVES = phone ? 70 : 170, BLADES = phone ? 900 : 2600;
  const leaves = new THREE.InstancedMesh(crown, lit(new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.45, vertexColors: true, side: THREE.DoubleSide })), LEAVES);
  const bladeMap = paint(128, 128, (g) => { for (let i = 0; i < 34; i++) { const x = 14 + hash(i, 1) * 100, h = 45 + hash(i, 2) * 75, b = (hash(i, 3) - 0.5) * 46, t = 150 + hash(i, 4) * 100; g.fillStyle = `rgb(${t},${t},${t * 0.85})`; g.beginPath(); g.moveTo(x - 3, 128); g.quadraticCurveTo(x, 128 - h * 0.6, x + b, 128 - h); g.quadraticCurveTo(x + 4, 128 - h * 0.5, x + 3, 128); g.fill(); } });
  const tuft = mergeGeometries([0, 1.05, 2.1].map((a) => { const g = new THREE.PlaneGeometry(0.85, 0.36).translate(0, 0.17, 0).rotateY(a); for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, 0, 1, 0); return g; }));
  const grass = new THREE.InstancedMesh(tuft, lit(new THREE.MeshLambertMaterial({ map: bladeMap, alphaTest: 0.4, side: THREE.DoubleSide })), BLADES);
  const plume = (() => { // drooping sprays for the jhau trees
    const list = [], n = phone ? 60 : 110;
    for (let i = 0; i < n; i++) {
      const f = i / n, a = i * 2.39996, r = 0.3 * (1 - f * 0.86), s = 0.34 - f * 0.12, g = new THREE.PlaneGeometry(s, s * 1.25).rotateX(-0.5 + hash(i, 1) * 0.5).rotateY(a + (hash(i, 2) - 0.5)).translate(Math.sin(a) * r * 0.8, 0.12 + f * 1.8, Math.cos(a) * r * 0.8);
      for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8);
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12).fill(0.7 + f * 0.35 + hash(i, 5) * 0.25), 3));
      list.push(g);
    }
    return mergeGeometries(list);
  })();
  const needleMap = paint(256, 256, (g) => { g.lineCap = 'round'; for (let i = 0; i < 230; i++) { const x = 40 + hash(i, 1) * 176, y = 20 + hash(i, 2) * 130, l = 40 + hash(i, 3) * 60, t = 150 + hash(i, 4) * 100; g.strokeStyle = `rgb(${t},${t},${t * 0.92})`; g.lineWidth = 2.4 + hash(i, 6) * 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (x - 128) * 0.25, y + l * 0.4, x + (x - 128) * 0.35 + (hash(i, 5) - 0.5) * 20, y + l); g.stroke(); } });
  const plumes = new THREE.InstancedMesh(plume, lit(new THREE.MeshLambertMaterial({ map: needleMap, alphaTest: 0.4, vertexColors: true, side: THREE.DoubleSide })), 60);
  for (const m of [leaves, plumes, grass]) { m.frustumCulled = false; m.visible = false; m.receiveShadow = m === grass; m.setColorAt(0, new THREE.Color()); scene.add(m); }

  let soil = null; // colour of the ground, one pixel per metre
  const soilAt = (x, y) => { const i = (Math.floor(y - G.z) * G.w + Math.floor(x - G.x)) * 4; return [soil[i], soil[i + 1], soil[i + 2]]; };
  const o = new THREE.Object3D(), col = new THREE.Color(), lastNear = [1e9, 1e9], lastSun = [1e9, 1e9];
  const treeList = [];
  for (const c of chunks) for (let i = 0; i < c.count; i++) { const m = new THREE.Matrix4(); c.getMatrixAt(i, m); const e = m.elements, k = new THREE.Color(); c.getColorAt(i, k); if (Math.hypot(e[0], e[2]) > 0.1) { treeList.push({ x: e[12], z: e[14], m, k, jhau: !!c.userData.jhau }); put(e[12], e[14], 0.3); } }
  function dress() { // leaves and grass follow the walker
    if (Math.hypot(pos.x - lastNear[0], pos.z - lastNear[1]) < 3) return;
    lastNear[0] = pos.x; lastNear[1] = pos.z;
    const close = treeList.map((t) => [Math.hypot(t.x - pos.x, t.z - pos.z), t]).filter((t) => t[0] < 85).sort((a, b) => a[0] - b[0]);
    for (const [mesh, list] of [[leaves, close.filter((t) => !t[1].jhau).slice(0, LEAVES)], [plumes, close.filter((t) => t[1].jhau).slice(0, phone ? 30 : 60)]]) {
      list.forEach(([, t], i) => { mesh.setMatrixAt(i, t.m); mesh.setColorAt(i, t.k); });
      mesh.count = list.length; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    }
    const R = phone ? 17 : 27, S = phone ? 0.8 : 0.72;
    let n = 0;
    for (let a = Math.floor((pos.x - R) / S); a < (pos.x + R) / S; a++) for (let b = Math.floor((pos.z - R) / S); b < (pos.z + R) / S && n < BLADES; b++) {
      const x = (a + hash(a, b)) * S, z = (b + hash(b, a)) * S, d = Math.hypot(x - pos.x, z - pos.z);
      if (d > R || hash(a + 3, b) > 0.62) continue;
      const [r, g, u] = soilAt(x, z);
      const field = turf.some((p) => inside(p, x, z)); // short, worn grass on the playing fields
      if ((field ? hash(a, b + 11) > 0.55 : g < r + 12) || inBuilding(x, z, 0.7)) continue; // roads, sand and banks stay bare
      const s = (0.55 + hash(a, b + 7) * 0.75) * Math.min(1, (R - d) / 5 + 0.15) * (field ? 0.38 : 1);
      o.position.set(x, 0, z); o.rotation.set(0, hash(a + 1, b) * 6, 0); o.scale.setScalar(s); o.updateMatrix();
      grass.setMatrixAt(n, o.matrix); grass.setColorAt(n++, field ? col.setRGB(0.62, 0.7, 0.36, THREE.SRGBColorSpace) : col.setRGB((r * 1.25) / 255, (g * 1.25) / 255, (u * 1.1) / 255, THREE.SRGBColorSpace));
    }
    grass.count = n; grass.instanceMatrix.needsUpdate = grass.instanceColor.needsUpdate = true;
    for (const c of chunks) c.visible = Math.hypot(c.userData.x - pos.x, c.userData.z - pos.z) < 380;
  }
  const wide = { ...['left', 'right', 'top', 'bottom', 'near', 'far'].reduce((a, k) => ({ ...a, [k]: sun.shadow.camera[k] }), {}) }, wideBias = sun.shadow.normalBias;
  function light(x, z, box, bias) {
    sun.target.position.set(x, 0, z); sun.position.set(x - 330, 520, z + 330);
    Object.assign(sun.shadow.camera, box); sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = bias; renderer.shadowMap.needsUpdate = true;
  }

  // ---------------------------------------------------------------- moving
  let on = false, auto = true, eyes = false, fast = false, yaw = 0, pitch = 0.1, looked = 0, last = 0, speed = 0, goal = null, path = [], wait = 0, tour = 0, slow = 0, ratio = renderer.getPixelRatio(), face = null, reach = 4.2, told = 0, touring = false;
  const stick = { x: 0, y: 0 }, keys = new Set(), before = {};
  const say = (t) => { $('trip').textContent = t; };
  function head(pl, onTour = false) { touring = onTour; told = 0; goal = pl; path = routeTo(pl); wait = 0; face = null; say(`যাচ্ছে: ${pl.name}`); }
  const nextStop = () => { const pl = places.find((p) => p.name === TOUR[tour % TOUR.length]); tour++; if (pl) head(pl, true); };
  function setAuto(v) {
    auto = v;
    $('auto').setAttribute('aria-pressed', v);
    $('auto').textContent = v ? 'থামান' : 'নিজে হাঁটুক';
    if (v) goal ? head(goal, touring) : nextStop(); else say(phone ? 'গোল বোতাম টেনে হাঁটুন' : 'তীর চিহ্ন বা WASD দিয়ে হাঁটুন');
  }
  // names of the nearest places the walker can really see: nothing stands in between
  const walls = D.buildings.map(({ p }) => p), step = 2;
  let seen = [], seenAt = -1e9;
  function inSight() {
    if (last - seenAt < 250) return seen;
    seenAt = last;
    const from = camera.position;
    return (seen = places.map((pl) => [Math.hypot(pl.x - pos.x, pl.z - pos.z), pl]).filter(([d]) => d < 130).sort((a, b) => a[0] - b[0]).filter(([, pl]) => {
      const dx = pl.x - from.x, dz = pl.z - from.z, l = Math.hypot(dx, dz);
      for (let k = 1; k < l; k += step) {
        const x = from.x + (dx * k) / l, z = from.z + (dz * k) / l;
        if (inside(pl.p, x, z) || (pl.p2 && inside(pl.p2, x, z))) return true;
        if (walls.some((p) => inside(p, x, z))) return false;
      }
      return true;
    }).slice(0, 5).map((a) => a[1]));
  }
  function update(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    if (last && t - last < 500) slow = slow * 0.96 + (t - last) * 0.04;
    last = t;
    if (slow > 42 && ratio > 0.9) { ratio = Math.max(0.85, ratio * 0.8); renderer.setPixelRatio(ratio); renderer.setSize(canvas.clientWidth, canvas.clientHeight, false); slow = 20; } // a weak phone gets fewer pixels
    let mx = stick.x + (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0), my = stick.y + (keys.has('up') ? 1 : 0) - (keys.has('down') ? 1 : 0), want = 0, dir = me.root.rotation.y;
    const m = Math.hypot(mx, my), top = fast ? 5.6 : 2.3;
    if (m > 0.12) {
      if (auto) setAuto(false);
      dir = yaw + Math.atan2(-mx, my); want = top * Math.min(1, m);
    } else if (auto) {
      if (told > 0 && (told -= dt) <= 0 && goal && wait <= 0) say(`যাচ্ছে: ${goal.name}`);
      if (wait > 0) { wait -= dt; if (face !== null) dir = face; if (wait <= 0) nextStop(); }
      else {
        while (path.length > 1 && Math.hypot(path[0][0] - pos.x, path[0][1] - pos.z) < 2.4) path.shift();
        const [x, z] = path[0] ?? [pos.x, pos.z], d = Math.hypot(x - pos.x, z - pos.z);
        if (path.length <= 1 && d < 2.4 && touring) { // on a tour: walk on without stopping
          const name = goal.name; nextStop(); say(`পৌঁছে গেছে: ${name}`); told = 3; want = top * 0.5;
        } else if (path.length <= 1 && d < 0.8) { wait = 4; face = goal.k === 'gate' ? dir : Math.atan2(goal.x - pos.x, goal.z - pos.z); say(`পৌঁছে গেছে: ${goal.name}`); }
        else { dir = Math.atan2(x - pos.x, z - pos.z); want = top * Math.max(0.3, Math.cos(dir - me.root.rotation.y)); } // slower in sharp turns
      }
    }
    speed += (want - speed) * Math.min(1, dt * 8);
    me.root.rotation.y = swing(me.root.rotation.y, dir, dt * (m > 0.12 ? 10 : 4));
    if (speed > 0.05) {
      const a = m > 0.12 ? dir : me.root.rotation.y, dx = Math.sin(a) * speed * dt, dz = Math.cos(a) * speed * dt;
      if (auto || !blocked(pos.x + dx, pos.z + dz) || blocked(pos.x, pos.z)) { pos.x += dx; pos.z += dz; }
      else if (!blocked(pos.x + dx, pos.z)) pos.x += dx;
      else if (!blocked(pos.x, pos.z + dz)) pos.z += dz;
      pos.x = Math.max(-325, Math.min(325, pos.x)); pos.z = Math.max(-425, Math.min(325, pos.z));
    }
    me.step(speed, dt);
    if (auto && t - looked > 2500) { yaw = swing(yaw, me.root.rotation.y, dt * 1.3); pitch += (0.08 - pitch) * dt; }
    strollers(dt); dress();
    if (Math.hypot(pos.x - lastSun[0], pos.z - lastSun[1]) > 14) { lastSun[0] = pos.x; lastSun[1] = pos.z; light(pos.x, pos.z, { left: -85, right: 85, top: 85, bottom: -85 }, 0.09); }
    // camera
    const cx = Math.sin(yaw) * Math.cos(pitch), cy = -Math.sin(pitch), cz = Math.cos(yaw) * Math.cos(pitch);
    me.root.visible = !eyes;
    if (eyes) camera.position.set(pos.x, 1.62 + Math.sin(t / 130) * 0.012 * Math.min(1, speed), pos.z);
    else {
      let r = 0.6;
      while (r < 4.2 && !inBuilding(pos.x - cx * (r + 0.4), pos.z - cz * (r + 0.4), 0.15)) r += 0.2; // do not back into a wall
      reach += (r - reach) * (r < reach ? 0.5 : Math.min(1, dt * 2));
      camera.position.set(pos.x - cx * reach - cz * 0.45, Math.max(0.35, 1.75 - cy * reach), pos.z - cz * reach + cx * 0.45);
    }
    camera.lookAt(camera.position.x + cx, camera.position.y + cy, camera.position.z + cz);
    sky.position.set(camera.position.x, 0, camera.position.z);
  }
  function start() {
    if (on) return;
    on = true; last = 0; seenAt = -1e9; slow = 20;
    soil ??= (() => { const c = document.createElement('canvas'); c.width = G.w; c.height = G.h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(groundCanvas, 0, 0, G.w, G.h); return g.getImageData(0, 0, G.w, G.h).data; })();
    Object.assign(before, { near: camera.near, far: camera.far, fov: camera.fov, bg: scene.background, fog: scene.fog });
    Object.assign(camera, { near: 0.12, far: 1000, fov: 58 }); camera.updateProjectionMatrix();
    scene.background = new THREE.Color(HAZE); scene.fog = new THREE.Fog(HAZE, 70, 460);
    water.position.y = -0.24; far.position.y = -0.4;
    sky.visible = leaves.visible = plumes.visible = grass.visible = true; me.root.visible = true;
    lastNear[0] = lastSun[0] = 1e9;
    others.forEach((p) => sendOut(p, 12));
    document.body.classList.add('walking');
    tour = 0; goal = null; pos.set(START[0], 0, START[1]); yaw = me.root.rotation.y = Math.PI + 0.3;
    canvas.focus({ preventScroll: true });
    setAuto(!still);
  }
  function stop() {
    if (!on) return;
    on = false; keys.clear(); stick.x = stick.y = 0;
    Object.assign(camera, { near: before.near, far: before.far, fov: before.fov }); camera.updateProjectionMatrix();
    scene.background = before.bg; scene.fog = before.fog; water.position.y = 0; far.position.y = -1.5;
    sky.visible = leaves.visible = plumes.visible = grass.visible = me.root.visible = false;
    others.forEach((p) => (p.root.visible = false)); chunks.forEach((c) => (c.visible = true));
    light(0, 0, wide, wideBias);
    document.body.classList.remove('walking');
  }
  me.root.visible = false; others.forEach((p) => (p.root.visible = false));

  // ---------------------------------------------------------------- hands on
  const names = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => { if (on && names[e.code] && !/SELECT|INPUT/.test(e.target.tagName)) { keys.add(names[e.code]); e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(names[e.code]));
  addEventListener('blur', () => keys.clear());
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { if (on && !drag) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); } });
  canvas.addEventListener('pointermove', (e) => { if (!on || drag?.id !== e.pointerId) return; yaw -= (e.clientX - drag.x) * 0.0055; pitch = Math.max(-0.7, Math.min(0.75, pitch + (e.clientY - drag.y) * 0.004)); drag.x = e.clientX; drag.y = e.clientY; looked = performance.now(); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { if (drag?.id === e.pointerId) drag = null; });
  const pad = $('stick'), knob = pad.firstElementChild;
  let held = null;
  const push = (e) => { const b = pad.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; knob.style.transform = `translate(${x * r * 0.6}px,${y * r * 0.6}px)`; };
  pad.addEventListener('pointerdown', (e) => { held = e.pointerId; pad.setPointerCapture(held); push(e); });
  pad.addEventListener('pointermove', (e) => { if (held === e.pointerId) push(e); });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { held = null; stick.x = stick.y = 0; knob.style.transform = ''; });
  $('auto').onclick = () => setAuto(!auto);
  $('fast').onclick = () => { fast = !fast; $('fast').setAttribute('aria-pressed', fast); };
  $('eyes').onclick = () => { eyes = !eyes; $('eyes').setAttribute('aria-pressed', eyes); };

  return {
    get on() { return on; }, inSight, start, stop, update,
    goTo(pl) { goal = pl; touring = false; setAuto(true); },
    get state() { return { x: pos.x, z: pos.z, yaw, goal: goal?.name, left: path.length, speed, slow, ratio, nodes: nodes.length }; },
    put(x, z, a) { pos.set(x, 0, z); yaw = me.root.rotation.y = a; if (auto && goal) head(goal, touring); }, routeTo, blocked, setAuto,
  };
}
