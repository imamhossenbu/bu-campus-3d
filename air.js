// The air over the campus: sky, time of day, rain, birds, glittering water and lights at night.
import * as THREE from 'three';

/** Each time of day. sun = where the light comes from (metres from the middle of the campus). */
const TIMES = {
  morning: { name: 'সকাল', sun: [430, 250, 210], light: 0xffdcae, power: 2.7, fill: 1.75, top: 0x4f8fcb, mid: 0xa9cde4, low: 0xf6dfc3, cloud: 0xfff3e2, disc: 0xfff0c8, night: 0 },
  day: { name: 'দুপুর', sun: [-330, 520, 330], light: 0xfff1d6, power: 2.9, fill: 2.1, top: 0x2f78c4, mid: 0x7fb6e2, low: 0xd6e8f0, cloud: 0xffffff, disc: 0xfffbe8, night: 0 },
  evening: { name: 'বিকেল', sun: [-520, 170, 90], light: 0xffa765, power: 2.8, fill: 1.35, top: 0x44619f, mid: 0xc79aa6, low: 0xffc07c, cloud: 0xffcfae, disc: 0xffd9a0, night: 0.25 },
  night: { name: 'রাত', sun: [-300, 480, -260], light: 0x9db7ff, power: 1.25, fill: 1.05, top: 0x0a1230, mid: 0x1a2858, low: 0x3a4a7c, cloud: 0x31406c, disc: 0xf2f4ff, night: 1 },
};

export function createAir({ scene, camera, renderer, sun, fill, water, materials, lamps, phone, still, paint }) {
  let when = 'day', rain = false, walking = false;
  const uniforms = {
    top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, cloud: { value: new THREE.Color() }, disc: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() }, time: { value: 0 }, cover: { value: 0.5 }, stars: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms,
    vertexShader: 'varying vec3 dir; void main(){ dir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 50.0, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `precision highp float; varying vec3 dir;
      uniform vec3 top, mid, low, cloud, disc, sunDir; uniform float time, cover, stars;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < ${phone ? 4 : 5}; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(dir); float h = max(d.y, 0.0), s = max(dot(d, sunDir), 0.0);
        vec3 c = mix(low, mid, smoothstep(0.0, 0.22, h)); c = mix(c, top, smoothstep(0.15, 0.85, h));
        c += disc * (pow(s, 700.0) * 1.4 + pow(s, 24.0) * 0.2 * (1.0 - stars));
        if (stars > 0.5 && h > 0.02) { vec2 g = d.xz / (h + 0.35) * 90.0; float k = hash(floor(g)); c += step(0.985, k) * smoothstep(0.35, 0.0, length(fract(g) - 0.5)) * k * smoothstep(0.02, 0.3, h); }
        if (d.y > 0.0) {
          vec2 p = d.xz / (d.y + 0.13) * 1.05 + vec2(time * 0.006, time * 0.002);
          float n = fbm(p), lit = fbm(p + sunDir.xz * 0.16), body = smoothstep(1.0 - cover, 1.22 - cover, n);
          c = mix(c, cloud * (0.78 + 0.34 * smoothstep(0.1, -0.12, lit - n)), body * smoothstep(0.004, 0.075, d.y) * 0.92);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);

  // ---------------------------------------------------------------- water that catches the light
  const ripple = (() => {
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d'), img = g.createImageData(n, n), T = (Math.PI * 2) / n;
    const waves = Array.from({ length: 16 }, (_, i) => [Math.round(Math.cos(i * 2.4) * (3 + i * 0.8)), Math.round(Math.sin(i * 2.4) * (3 + i * 0.8)), i * 1.7, 1 / (2 + i * 0.35)]); // whole waves, so the edges meet
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let dx = 0, dy = 0;
      for (const [a, b, p, k] of waves) { const s = Math.cos((a * x + b * y) * T + p) * k; dx += a * s; dy += b * s; }
      const i = (y * n + x) * 4; img.data[i] = 128 + dx * 9; img.data[i + 1] = 128 + dy * 9; img.data[i + 2] = 230; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 15, 1 / 15); return t;
  })();
  Object.assign(water.material, { normalMap: ripple, roughness: 0.16, metalness: 0.25, envMapIntensity: 0.9 });
  water.material.normalScale.set(0.42, 0.42); water.material.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), dome = new THREE.Scene();
  const domeSky = new THREE.Mesh(sky.geometry, sky.material); domeSky.frustumCulled = false; dome.add(domeSky);
  let glass = null;

  // ---------------------------------------------------------------- lit windows
  const night = { value: 0 };
  for (const m of materials) {
    m.onBeforeCompile = (s) => {
      s.uniforms.night = night;
      s.fragmentShader = 'uniform float night;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `
        #ifdef USE_MAP
        { vec3 q = texture2D(map, vMapUv).rgb; vec2 room = floor(vMapUv);
          float pane = step(q.r * 1.12, q.b) * step(q.r, 0.35), on = step(0.42, fract(sin(dot(room, vec2(12.99, 78.23))) * 43758.5));
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.36) * pane * on * night * 1.25; }
        #endif`);
    };
    m.needsUpdate = true;
  }
  const glow = paint(64, 64, (g) => { const s = g.createRadialGradient(32, 32, 0, 32, 32, 32); s.addColorStop(0, 'rgba(255,255,255,1)'); s.addColorStop(0.3, 'rgba(255,255,255,.42)'); s.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 64, 64); });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(34, 34).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glow, color: 0xffb45e, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }), lamps.length);
  const at = new THREE.Matrix4(); lamps.forEach(([x, , z], i) => pools.setMatrixAt(i, at.makeTranslation(x, 0.55, z)));
  const bulbs = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3)), new THREE.PointsMaterial({ map: glow, color: 0xffd9a0, size: 7, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  pools.frustumCulled = bulbs.frustumCulled = false;
  scene.add(pools, bulbs);

  // ---------------------------------------------------------------- birds: two wings each, in loose flocks
  const BIRDS = phone ? 14 : 26, wing = new Float32Array(BIRDS * 18), flock = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(wing, 3)), new THREE.MeshBasicMaterial({ color: 0x20262b, side: THREE.DoubleSide }));
  flock.frustumCulled = false; scene.add(flock);
  function fly(t) {
    for (let i = 0; i < BIRDS; i++) {
      const f = i % 3, a = t * (0.045 + f * 0.012) + f * 2.1 + (i * 0.37) % 0.5, r = 170 + f * 90 + ((i * 53) % 60), x = Math.cos(a) * r - 20, z = Math.sin(a) * r * 0.8 - 40, y = 62 + f * 16 + ((i * 31) % 22) + Math.sin(t * 0.7 + i) * 2;
      const fx = -Math.sin(a), fz = Math.cos(a), up = Math.sin(t * 7 + i * 1.9) * 1.1, L = 2.5;
      wing.set([x + fx * 0.8, y, z + fz * 0.8, x - fx * 0.6, y, z - fz * 0.6, x + fz * L, y + up, z - fx * L, x + fx * 0.8, y, z + fz * 0.8, x - fx * 0.6, y, z - fz * 0.6, x - fz * L, y + up, z + fx * L], i * 18);
    }
    flock.geometry.attributes.position.needsUpdate = true;
  }

  // ---------------------------------------------------------------- rain falls in a box that follows the eye
  const DROPS = phone ? 1500 : 3600, streak = new Float32Array(DROPS * 6), foot = new Float32Array(DROPS * 6);
  for (let i = 0; i < DROPS; i++) { const p = [Math.random(), Math.random(), Math.random()]; streak.set([...p, ...p], i * 6); foot[i * 6 + 3] = 1; }
  const drops = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(streak, 3)).setAttribute('end', new THREE.BufferAttribute(foot, 3)), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: uniforms.time, eye: { value: new THREE.Vector3() }, box: { value: 60 }, tint: { value: new THREE.Color(0xdfeaf2) } },
    vertexShader: 'uniform float time, box; uniform vec3 eye; attribute vec3 end; varying float a; void main(){ vec3 p = position; p.y -= time * 0.95; p = (fract(p - eye / box) - 0.5) * box; p.y += end.x * box * 0.022; a = 0.42 - end.x * 0.3; gl_Position = projectionMatrix * viewMatrix * vec4(p + eye, 1.0); }',
    fragmentShader: 'uniform vec3 tint; varying float a; void main(){ gl_FragColor = vec4(tint, a); }',
  }));
  drops.frustumCulled = false; drops.renderOrder = 20; scene.add(drops);

  // ---------------------------------------------------------------- putting it together
  const grey = new THREE.Color(), dir = new THREE.Vector3(), haze = new THREE.Color();
  scene.background = null;
  scene.fog = new THREE.Fog(0xffffff, 900, 2800);
  function light(x = sun.target.position.x, z = sun.target.position.z) {
    sun.target.position.set(x, 0, z);
    sun.position.set(x + TIMES[when].sun[0], TIMES[when].sun[1], z + TIMES[when].sun[2]);
    renderer.shadowMap.needsUpdate = true;
  }
  function apply() {
    const t = TIMES[when], wet = rain ? 1 : 0, dim = 1 - t.night;
    grey.set(0x9aa7af).multiplyScalar(0.12 + 0.88 * Math.max(0.15, dim));
    for (const k of ['top', 'mid', 'low', 'cloud']) uniforms[k].value.set(t[k]).lerp(grey, wet * (k === 'cloud' ? 0.6 : 0.78));
    uniforms.disc.value.set(t.disc).multiplyScalar(wet ? 0.12 : 1);
    uniforms.sunDir.value.set(...t.sun).normalize(); uniforms.cover.value = rain ? 0.78 : 0.56; uniforms.stars.value = t.night > 0.9 && !rain ? 1 : 0;
    sun.color.set(t.light); sun.intensity = t.power * (wet ? 0.32 : 1); fill.intensity = t.fill * (wet ? 0.82 : 1);
    fill.color.set(t.night > 0.9 ? 0x8ea6e8 : 0xeaf4ff); fill.groundColor.set(t.night > 0.9 ? 0x2c3350 : 0x8c8a68);
    haze.copy(uniforms.low.value); scene.fog.color.copy(haze);
    night.value = t.night; pools.visible = bulbs.visible = t.night > 0.9; flock.visible = !walking && t.night < 0.9 && !rain; drops.visible = rain;
    drops.material.uniforms.tint.value.set(t.night > 0.9 ? 0x7f92b8 : 0xe6eef4);
    glass?.dispose(); glass = pm.fromScene(dome, 0, 0.1, 100); water.material.envMap = glass.texture;
    light();
  }
  apply();
  return {
    TIMES, apply, light,
    get when() { return when; }, get rain() { return rain; },
    set(v) { when = v; apply(); }, setRain(v) { rain = v; apply(); }, setWalking(v) { walking = v; apply(); },
    /** The way a person's flat shadow lies, away from the light. */
    get turn() { return Math.atan2(TIMES[when].sun[0], TIMES[when].sun[2]); },
    /** Moves what moves. dist = how far the eye is from what it looks at. */
    step(ms, dist) {
      const t = still ? 0 : ms / 1000;
      uniforms.time.value = t % 3600; ripple.offset.set(t * 0.012, t * 0.008);
      if (flock.visible) fly(t);
      if (walking) { scene.fog.near = rain ? 25 : 90; scene.fog.far = rain ? 260 : 620; } else { scene.fog.near = dist * 0.9 + (rain ? 80 : 300); scene.fog.far = Math.min(3000, dist * 1.5 + (rain ? 900 : 1700)); }
      drops.material.uniforms.eye.value.copy(camera.position); drops.material.uniforms.box.value = walking ? 26 : 90;
    },
  };
}
