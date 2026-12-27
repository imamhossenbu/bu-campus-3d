// The row of tools under the map: search, ways, layers, views, tour, weather, time and photo.
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const bn = (x) => String(x).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d]);
const TOUR = ['গেট নম্বর ৩ (প্রধান গেট)', 'প্রশাসনিক ভবন ২', 'ভিসির বাসভবন', 'মুক্তমঞ্চ', 'কবি সুফিয়া কামাল হল', 'শিক্ষক কোয়ার্টার', 'শহীদ মিনার', 'বাস ডিপো', 'শেরে বাংলা হল', 'কেন্দ্রীয় লাইব্রেরি ও মেডিকেল সেন্টার', 'কেন্দ্রীয় জামে মসজিদ', 'গেট নম্বর ১'];

export function createTools({ scene, camera, canvas, renderer, places, choose, fly, home, whole, walk, air, layers, startWalk, setFlat, redraw, still }) {
  layers.forEach((l) => { l.first = l.on; });
  // ---------------------------------------------------------------- one panel at a time
  const sheet = $('sheet'), body = $('sheet-body');
  let open = null;
  const press = (id, on) => $(id)?.setAttribute('aria-pressed', on);
  function show(id, title, ...kids) {
    if (open === id) return hide();
    hide(); stopTour(); open = id; press(id, true);
    $('sheet-title').textContent = title; body.replaceChildren(...kids); sheet.hidden = false; choose(null);
  }
  function hide() { if (open) press(open, false); open = null; sheet.hidden = true; }
  $('sheet-close').onclick = () => { const b = $(open); hide(); b?.focus(); };
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) $('sheet-close').click(); });

  // ---------------------------------------------------------------- search
  $('t-find').onclick = () => {
    const list = el('div', { className: 'list' }), box = el('input', { type: 'text', placeholder: 'ভবন, হল, গেট বা চত্বর', enterKeyHint: 'search' });
    box.setAttribute('aria-label', 'জায়গার নাম লিখুন');
    const fill = () => {
      const q = box.value.trim(), hit = places.filter((p) => p.name.includes(q));
      list.replaceChildren(...(hit.length ? hit.map((p) => el('button', { textContent: p.name, onclick: () => { hide(); if (walk.on) { walk.goTo(p); const w = walk.routeTo(p); if (w.length > 1) drawWay(w, true); canvas.focus({ preventScroll: true }); } else choose(p, true); } })) : [el('p', { textContent: 'এই নামে কিছু পাওয়া যায়নি।' })]));
    };
    box.oninput = fill; box.onkeydown = (e) => { if (e.key === 'Enter') list.querySelector('button')?.click(); };
    fill(); show('t-find', walk.on ? 'কোথায় হেঁটে যাবেন?' : 'জায়গা খুঁজুন', box, list);
    if (open && matchMedia('(pointer: fine)').matches) box.focus();
  };

  // ---------------------------------------------------------------- the way from one place to another
  const arrows = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#1565ff'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(14, 42); g.lineTo(32, 24); g.lineTo(50, 42); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; return t; })();
  let line = null, ends = [];
  function clearWay() { for (const m of [line, ...ends]) if (m) { scene.remove(m); m.geometry.dispose(); } line = null; ends = []; redraw(); }
  /** foot: a thin line on the road for someone walking it, instead of a wide band seen from above. */
  function drawWay(path, foot = false) {
    clearWay();
    const w = foot ? 0.32 : 2.6, high = foot ? 0.09 : 0.7, long = foot ? 1.1 : 7, pos = [], uv = [], idx = []; let run = 0;
    path.forEach(([x, z], i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (i) run += Math.hypot(x - path[i - 1][0], z - path[i - 1][1]);
      pos.push(x - nx * w, high, z - nz * w, x + nx * w, high, z + nz * w); uv.push(0, run / long, 1, run / long);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: arrows, side: THREE.DoubleSide, transparent: true, opacity: 0.92, depthTest: foot, depthWrite: false, fog: false })); line.renderOrder = 8;
    ends = foot ? [] : [[path[0], 0x0a8f4f], [path.at(-1), 0xd4101c]].map(([[x, z], c]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14).translate(x, 4, z), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false })); m.renderOrder = 9; return m; });
    scene.add(line, ...ends); redraw();
    return run;
  }
  const way = { from: places.findIndex((p) => p.name.startsWith('গেট নম্বর ৩')), to: places.findIndex((p) => p.name.startsWith('কেন্দ্রীয় লাইব্রেরি')) };
  $('t-way').onclick = () => {
    const say = el('p', { className: 'say' }), go = el('button', { className: 'main', textContent: 'এই রাস্তায় হাঁটুন' });
    let path = [];
    const pickOne = (k, label) => { const s = el('select', {}, ...places.map((p, i) => new Option(p.name, i))); s.value = way[k]; s.onchange = () => { way[k] = +s.value; find(); }; return el('label', {}, label, s); };
    const from = pickOne('from', 'কোথা থেকে'), to = pickOne('to', 'কোথায়');
    const swap = el('button', { className: 'plain', textContent: 'উল্টো পথ', onclick: () => { [way.from, way.to] = [way.to, way.from]; from.lastChild.value = way.from; to.lastChild.value = way.to; find(); } });
    function find() {
      path = way.from === way.to ? [] : walk.wayBetween(places[way.from], places[way.to]);
      go.disabled = path.length < 2;
      if (path.length < 2) { clearWay(); say.textContent = way.from === way.to ? 'দুটো আলাদা জায়গা বেছে নিন।' : 'এই দুই জায়গার মধ্যে রাস্তা পাওয়া যায়নি।'; return; }
      const m = drawWay(path), min = Math.max(1, Math.round(m / 78));
      say.textContent = `প্রায় ${bn(Math.round(m / 10) * 10)} মিটার, হেঁটে ${bn(min)} মিনিট।`;
      const xs = path.map((p) => p[0]), zs = path.map((p) => p[1]), wide = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs), 90);
      fly(new THREE.Vector3((Math.max(...xs) + Math.min(...xs)) / 2, 0, (Math.max(...zs) + Math.min(...zs)) / 2 + wide * (camera.aspect < 1 ? 0.7 : 0.42)), wide * 2.7 * Math.max(1, 1 / camera.aspect), 0.6, 0, 1100);
    }
    go.onclick = () => { const p = path, end = places[way.to]; hide(); startWalk(p, end); };
    if (open !== 't-way' && walk.on) startWalk.leave();
    show('t-way', 'রাস্তা দেখুন', el('div', { className: 'pair' }, from, to), say, el('div', { className: 'row' }, go, swap));
    if (open) find();
  };

  // ---------------------------------------------------------------- layers and views
  const chip = (text, on, f) => { const b = el('button', { textContent: text }); if (on !== null) b.setAttribute('aria-pressed', on); b.onclick = () => f(b); return b; };
  $('t-layer').onclick = () => show('t-layer', 'কী কী দেখাবে', el('div', { className: 'chips' }, ...layers.map((l) => chip(l.name, l.on, (b) => { l.on = !l.on; b.setAttribute('aria-pressed', l.on); l.set(l.on); redraw(true); }))));
  const at = (name) => places.find((p) => p.name.startsWith(name));
  const wideAs = (r) => r * Math.max(1, 1.25 / camera.aspect);
  const VIEWS = [
    ['প্রথম দৃশ্য', () => home()], ['পুরো ক্যাম্পাস', () => whole()], ['ওপর থেকে', () => setFlat(true)],
    ['প্রধান গেট', () => choose(at('গেট নম্বর ৩'), true)],
    ['একাডেমিক ভবন', () => fly(new THREE.Vector3(-80, 8, -25), wideAs(230), 1.2, -0.75, 1400)],
    ['হল', () => { const p = at('শেরে বাংলা'); fly(new THREE.Vector3(p.x, 6, p.z), wideAs(210), 1.15, -0.4, 1400); }],
    ['মাঠ', () => { const p = at('খেলার মাঠ') ?? at('মাঠ'); fly(new THREE.Vector3(p.x, 0, p.z), wideAs(230), 1.12, 0.5, 1400); }],
    ['কেন্দ্রীয় মসজিদ', () => { const p = at('কেন্দ্রীয় জামে'); fly(new THREE.Vector3(p.x, 5, p.z), wideAs(90), 1.22, 1.1, 1400); }],
  ];
  $('t-view').onclick = () => { if (open !== 't-view' && walk.on) startWalk.leave(); show('t-view', 'কোথা থেকে দেখবেন', el('div', { className: 'chips' }, ...VIEWS.map(([n, f]) => chip(n, null, () => { hide(); if (n !== 'ওপর থেকে') setFlat(false, true); f(); })))); };

  // ---------------------------------------------------------------- a flight over the campus
  let tour = -1, timer = 0;
  function stopTour() { if (tour < 0) return; tour = -1; clearTimeout(timer); press('t-tour', false); fly.stop(); }
  function next() {
    const p = at(TOUR[tour % TOUR.length]);
    if (!p) { tour++; if (tour < TOUR.length * 2) next(); return; }
    choose(p);
    const gate = p.turn !== undefined, a = gate ? p.turn + 0.35 : -0.9 + tour * 0.45;
    fly(new THREE.Vector3(p.x, gate ? 4 : 7, p.z), wideAs(gate ? 62 : 135), gate ? 1.28 : 1.13, a, 3600, 0.045); // arrives, then drifts round
    timer = setTimeout(() => { tour++; if (tour >= TOUR.length) { stopTour(); choose(null); home(); } else next(); }, 7600);
  }
  $('t-tour').onclick = () => { if (tour >= 0) { stopTour(); return; } hide(); clearWay(); if (walk.on) startWalk.leave(); setFlat(false, true); tour = 0; press('t-tour', true); next(); };
  for (const n of ['pointerdown', 'wheel']) canvas.addEventListener(n, stopTour, { passive: true });

  // ---------------------------------------------------------------- weather, time, photo, start again
  $('t-rain').onclick = () => { air.setRain(!air.rain); press('t-rain', air.rain); redraw(); };
  const order = Object.keys(air.TIMES);
  const icon = { morning: '<path d="M3 18h18M6 14a6 6 0 0 1 12 0M12 3v3M4.5 7.5l1.6 1.6M19.5 7.5l-1.6 1.6"/>', day: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/>', evening: '<path d="M3 17h18M7 21h10M6 13a6 6 0 0 1 12 0M12 2v5M9.5 4.8 12 7.2l2.5-2.4"/>', night: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>' };
  const face = () => { $('t-time').querySelector('svg').innerHTML = icon[air.when]; $('t-time').querySelector('span').textContent = air.TIMES[air.when].name; };
  $('t-time').onclick = () => { air.set(order[(order.indexOf(air.when) + 1) % order.length]); face(); redraw(); };
  face();
  $('t-photo').onclick = () => {
    renderer.render(scene, camera);
    const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height;
    const g = c.getContext('2d'), u = Math.max(14, c.width / 62); g.drawImage(canvas, 0, 0);
    const s = g.createLinearGradient(0, c.height - u * 5, 0, c.height); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.62)'); g.fillStyle = s; g.fillRect(0, c.height - u * 5, c.width, u * 5);
    g.fillStyle = '#fff'; g.font = `700 ${u * 1.5}px "Anek Bangla",sans-serif`; g.fillText('বরিশাল বিশ্ববিদ্যালয়', u * 1.2, c.height - u * 1.9);
    g.font = `500 ${u * 0.8}px "Anek Bangla",sans-serif`; g.fillText('BU Apps 3D ক্যাম্পাস · © OpenStreetMap contributors', u * 1.2, c.height - u * 0.8);
    c.toBlob((b) => { const a = el('a', { href: URL.createObjectURL(b), download: 'bu-campus.jpg' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/jpeg', 0.92);
  };
  $('t-reset').onclick = () => { hide(); stopTour(); clearWay(); choose(null); if (walk.on) startWalk.leave(); setFlat(false, true); air.setRain(false); press('t-rain', false); air.set('day'); face(); layers.forEach((l) => { l.on = l.first; l.set(l.on); }); redraw(true); home(); };
  return { hide, stopTour, clearWay, drawWay, step(ms) { if (line && !still) arrows.offset.y = -((ms / 900) % 1); }, get busy() { return !!line; }, get touring() { return tour >= 0; } };
}
