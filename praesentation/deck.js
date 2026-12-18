// Vsion – Präsentation. Folien mit Scroll-Snap, Pfeiltasten blättern. Die 3D-Folie und die Filmfolie benutzen die Bausteine der Website
// (../website/js): Modell, Baukasten-Daten, Punkteraster, Durchblick. Die Seite setzt <base href="../website/">, damit deren Pfade stimmen.
import * as THREE from 'three';
import { loadSystem, state } from '../website/js/system.js';
import { markV, svg } from '../website/js/drawings.js';
import { startDots } from '../website/js/dots.js';
import { startDurchblick } from '../website/js/durchblick.js';
import { SLOTS, START } from '../website/js/v2-data.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const ORANGE = '#E34C2C';
const EN = () => document.documentElement.lang === 'en';

// ── Blättern ──────────────────────────────────────────
// Eine Folie je Bildschirm. Pfeil runter/rechts, Leertaste, Bild-ab: weiter. Pfeil hoch/links, Bild-auf: zurück. Pos1/Ende: erste/letzte.
// F: Vollbild. L: Sprache (Englisch/Deutsch). M: Ton des Films.
const slides = $$('.slide');
let aktiv = 0;
const zaehler = $('[data-zaehler]');
const zeige = (i) => {
  aktiv = i;
  if (zaehler) zaehler.textContent = `${String(i + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
  document.documentElement.dataset.folie = slides[i].id || String(i + 1);
  document.dispatchEvent(new CustomEvent('folie', { detail: slides[i] }));
};
const gehe = (i) => { const n = Math.min(slides.length - 1, Math.max(0, i)); slides[n].scrollIntoView({ behavior: 'smooth', block: 'start' }); };
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) zeige(slides.indexOf(e.target)); }), { threshold: 0.6 });
slides.forEach((s) => io.observe(s));
zeige(0);
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!document.documentElement.dataset.geladen) { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) e.preventDefault(); return; }      // erst blättern, wenn alles geladen ist
  const k = e.key;
  if (['ArrowDown', 'ArrowRight', 'PageDown', ' '].includes(k)) { e.preventDefault(); gehe(aktiv + 1); }
  else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(k)) { e.preventDefault(); gehe(aktiv - 1); }
  else if (k === 'Home') { e.preventDefault(); gehe(0); }
  else if (k === 'End') { e.preventDefault(); gehe(slides.length - 1); }
  else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  else if (k === 'm' || k === 'M') $('[data-ton]')?.click();
  else if (k === 'l' || k === 'L') {                                 // Sprache wechseln und merken
    document.documentElement.lang = EN() ? 'de' : 'en';
    try { localStorage.setItem('vsion-sprache', document.documentElement.lang); } catch {}
    document.dispatchEvent(new CustomEvent('sprache'));
  }
});

startDots();
const sys = await loadSystem();
const m = sys.mm;
const v2 = (await (await fetch('system-v2.json')).json()).mm;

// Wortmarke: das V ist das Bildzeichen, in der Kopfzeile orange, im großen Schriftzug in der Schriftfarbe
$$('[data-wordmark]').forEach((el) => { el.innerHTML = `${markV(m, el.dataset.wordmark === 'ruhig' ? 'currentColor' : ORANGE)}sion`; });

// ── Film ──────────────────────────────────────────────
// Der Film lädt erst, wenn seine Folie aufgeblättert wird (vorher braucht die Seite ihn nicht); solange zeigt die Folie das Standbild
// und eine Punktreihe. Er beginnt dabei von vorn; mit Ton, wenn der Browser es zulässt (sonst stumm, Taste M).
// Das Blender-Video für den Durchblick kommt danach, sobald der Film läuft.
{
  const folie = $('#film'), film = $('.film__video'), technik = $('.film__technik'), blick = $('.film__blick'), ton = $('[data-ton]');
  if (folie && film) {
    const zeigeTon = () => { ton?.setAttribute('aria-pressed', String(!film.muted)); };
    ton?.addEventListener('click', () => { film.muted = !film.muted; if (!film.muted) { film.volume = 0.9; film.play().catch(() => {}); } zeigeTon(); });
    const laedt = (an) => { if (an) folie.dataset.laedt = '1'; else delete folie.dataset.laedt; };
    film.addEventListener('playing', () => laedt(false));
    film.addEventListener('waiting', () => { if (slides[aktiv] === folie) laedt(true); });
    film.addEventListener('playing', () => {                    // erst jetzt das zweite Video holen, in einem Stück
      fetch(technik.dataset.src).then((r) => (r.ok ? r.blob() : null)).catch(() => null)
        .then((b) => { technik.src = b ? URL.createObjectURL(b) : technik.dataset.src; });
      if (document.documentElement.dataset.dots) startDurchblick(folie, film, technik, blick);
    }, { once: true });
    const starte = () => {
      if (film.readyState < 3) laedt(true);
      try { film.currentTime = 0; } catch {}
      film.muted = false; film.volume = 0.9;
      film.play().catch(() => { film.muted = true; film.play().catch(() => {}); }).finally(zeigeTon);
    };
    document.addEventListener('folie', (e) => { if (e.detail === folie) starte(); else { if (!film.paused) film.pause(); laedt(false); } });
    if (slides[aktiv] === folie) starte();                      // die Seite wurde auf der Filmfolie neu geladen
  }
}

// ── Zeichnungen für die Karten des Baukastens (wie auf der Website) ──
const GREY = { kern: 'var(--n-21)' }, LIGHT = 'var(--n-79)';
const PW = v2.X_SIDE - v2.T / 2, PL = v2.SPLIT_Y - 0.1;
const plate = (inner) => svg(`-2 -2 ${PW + 4} ${PL + 4}`, `<rect width="${PW}" height="${PL}" rx="0.5" fill="${GREY.kern}"/>${inner}`, 'drawing');
const flank = (inner) => svg(`-2 -8 ${PL + 4} 26`, `<rect width="${PL}" height="10" rx="2" fill="${GREY.kern}"/>${inner}`, 'drawing');
const face = (inner) => svg('-2 -6 29 22', `<rect width="25" height="10" rx="0.5" fill="${GREY.kern}"/><rect x="6" y="2.5" width="13" height="5" rx="2.5" fill="var(--n-13)"/>${inner}`, 'drawing');
function cells(cols, rows, size, pitch, draw) {
  const x0 = (PW - (cols - 1) * pitch - size) / 2, y0 = (PL - (rows - 1) * pitch - size) / 2;
  let out = '';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out += draw(x0 + c * pitch, y0 + r * pitch, c, r);
  return out;
}
const ART = {
  Knoepfe: () => plate([8, 21, 34].map((y) => `<rect x="${PW / 2 - 8.33}" y="${PL - y - 10.42}" width="16.67" height="10.42" rx="0.6" fill="${LIGHT}"/>`).join('')),
  Zahlenblock: () => plate(cells(2, 5, 8, 10, (x, y) => `<rect x="${x}" y="${y}" width="8" height="8" rx="1" fill="${LIGHT}"/>`)),
  Lautsprecher: () => plate(`<rect x="1" y="1" width="${PW - 2}" height="${PL - 2}" rx="1" fill="var(--n-13)"/>` +
    Array.from({ length: 19 }, (_, i) => {
      const x0 = PW / 2 - 9 + i;
      let d = '';
      for (let y = 1.2; y <= PL - 1.2; y += 0.25) d += `${d ? 'L' : 'M'}${(x0 + 0.618 * Math.sin(Math.PI * (y - PL / 2) + i * Math.PI)).toFixed(2)} ${y.toFixed(2)}`;
      return `<path d="${d}" fill="none" stroke="${LIGHT}" stroke-width="0.34"/>`;
    }).join('')),
  Display: () => plate(cells(8, 21, 0, v2.PX_PITCH, (x, y, c, r) =>
    `<rect x="${x - 0.9}" y="${y - 0.9}" width="1.8" height="1.8" fill="${Math.abs(c - 3.5) + Math.abs(r - 10) < 4 ? LIGHT : 'var(--n-34)'}"/>`)),
  Regler: () => flank(`<rect x="8" y="4" width="34" height="2" rx="1" fill="var(--n-13)"/><rect x="17" y="2.5" width="8" height="5" rx="1" fill="${LIGHT}"/>`),
  Leder: () => flank(`<rect width="${PL}" height="10" rx="2" fill="var(--n-34)"/>` +
    Array.from({ length: 5 }, (_, r) => Array.from({ length: 26 }, (_, c) =>
      `<circle cx="${(1.6 + c * 2 + (r % 2)).toFixed(1)}" cy="${1.4 + r * 1.8}" r="0.34" fill="var(--n-55)"/>`).join('')).join('')),
  Kamera: () => face(`<circle cx="12.5" cy="5" r="1.5" fill="${LIGHT}"/><circle cx="12.5" cy="5" r="0.8" fill="var(--n-13)"/>`),
  Lidar: () => face([9.5, 15.5].map((x) => `<circle cx="${x}" cy="5" r="1" fill="${LIGHT}"/>`).join('') + `<rect x="11.5" y="4" width="2" height="2" rx="0.4" fill="var(--n-55)"/>`),
  Infrarot: () => face(`<circle cx="12.5" cy="5" r="1.5" fill="var(--n-55)"/>`),
  Mikrofon: () => face([-4, -2, 0, 2, 4].map((d) => `<circle cx="${12.5 + d}" cy="5" r="0.5" fill="${LIGHT}"/>`).join('')),
  Licht: () => face(`<circle cx="12.5" cy="5" r="2.2" fill="${LIGHT}"/>`),
  Lichtbogen: () => face([11, 14].map((x) => `<circle cx="${x}" cy="5" r="0.6" fill="${LIGHT}"/>`).join('')),
};
// Beschriftungen: auf der englischen Fassung übersetzt
const WORT = { 'Zusatzmodul': 'Add-on module', 'Kern oben': 'Core · top', 'Kern Seite': 'Core · side', 'Modul oben': 'Module · top', 'Modul Seite': 'Module · side',
  'Keines': 'None', 'Infrarot': 'Infrared', 'Zweite Kamera': 'Second camera', 'Mikrofon': 'Microphone', 'Taschenlampe': 'Flashlight', 'Lichtbogen': 'Arc lighter',
  'Pixelanzeige': 'Pixel display', 'Glatt': 'Blank', 'Drei Knöpfe': 'Three buttons', 'Schieberegler': 'Slider', 'Kunstleder': 'Faux leather',
  'Zahlenblock': 'Number pad', 'Lautsprecher': 'Speaker' };
const t = (s) => (EN() ? WORT[s] ?? s : s);

// ── Pixelanzeige: 8 × 21 grobe Punkte, ruhige Rückmeldungen (wie auf der Website) ──
const COLS = v2.PX_COLS, ROWS = v2.PX_ROWS, DOT = 21;
function makeDisplay() {
  const canvas = document.createElement('canvas');
  canvas.width = COLS * DOT; canvas.height = ROWS * DOT;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace;
  const grid = new Float32Array(COLS * ROWS), shown = new Float32Array(COLS * ROWS);
  const set = (x, y, v = 1) => { if (x >= 0 && x < COLS && y >= 0 && y < ROWS) grid[y * COLS + x] = Math.max(grid[y * COLS + x], v); };
  const mid = Math.round((ROWS - 1) / 2);
  const SCENES = [
    (s) => { for (let x = 0; x < COLS; x++) { const h = 1 + Math.round((0.5 + 0.5 * Math.sin(s * 1.3 + x * 0.9)) * 3); for (let dy = -h; dy <= h; dy++) set(x, mid + dy, 1 - Math.abs(dy) / (h + 1) * 0.6); } },
    (s) => { const r = (s * 1.3) % 8;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (Math.abs(Math.hypot(x - 3.5, y - mid + 0.5) - r) < 0.6) set(x, y, 1 - r / 8);
      for (const [x, y] of [[3, mid - 1], [4, mid - 1], [3, mid], [4, mid]]) set(x, y); },
    (s) => { for (let y = 0; y < ROWS; y++) set(Math.round(3.5 + 2.5 * Math.sin(y * 0.5 - s * 1.1)), y); },
    (s) => { [[1, 10], [2, 11], [3, 12], [4, 11], [5, 10], [6, 9], [6, 8]].slice(0, Math.floor(s * 5)).forEach(([x, y]) => { set(x, y); set(x, y - 1); }); },
  ];
  const LEN = 8;
  let last = -1;
  return { tex, update(time) {
    const f = Math.floor(time * 21);
    if (f === last) return;
    last = f; grid.fill(0);
    const s = time % LEN;
    SCENES[Math.floor(time / LEN) % SCENES.length](s);
    const fade = Math.min(1, s / 0.8, (LEN - s) / 0.8);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x;
      shown[i] += (grid[i] * fade - shown[i]) * 0.21;
      const g = Math.round(255 * (0.04 + 0.96 * shown[i]));
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect((x + 0.13) * DOT, (y + 0.13) * DOT, DOT * 0.74, DOT * 0.74);
    }
    tex.needsUpdate = true;
  } };
}

// ── 3D-Baukasten (wie die Auswahl-Sektion der Website) ──
// Das Gerät steht zusammengebaut. Ein Teil löst sich, je näher der Mauszeiger kommt; ein Klick wählt es aus, unten erscheinen die
// Ausführungen, die es ersetzen können, ein Klick darauf tauscht das Teil.
const canvas = $('#v-builder');
if (canvas) {
  const { Viewer, makeDevice } = await import('../website/js/viewer.js');
  const display = makeDisplay(), clock0 = performance.now();
  const v = new Viewer(canvas, { position: [-84, 92, -150], target: [0, 8, 0], aspect: 1.6, fov: 34, shadowExtent: 220, envRotation: Math.PI, shift: [0, 0.05] });
  const d = await makeDevice(state.colorway, 'assets/v2.glb', { accentMetal: true });
  const root = d.userData.root, part = (n) => root.getObjectByName(n);
  const config = { ...START };

  const anim = new Map();
  const track = (o) => anim.get(o) ?? anim.set(o, { base: o.position.clone(), off: new THREE.Vector3(), to: new THREE.Vector3(), hide: false }).get(o);
  const FROM = { kernOben: [0, 0.013, 0], modulOben: [0, 0.013, 0], kernSeite: [0.013, 0, 0], modulSeite: [-0.013, 0, 0], modul: [-0.034, 0, 0] };
  const modul = part('Modul');
  const show = (o, from) => { const a = track(o); o.visible = true; a.hide = false; a.off.set(...from); a.to.set(0, 0, 0); };
  const apply = (slot, animate = true) => {
    const { prefix, options } = SLOTS[slot];
    if (slot === 'modul') {
      for (const [id] of options) if (id) part(prefix + id).visible = id === config.modul;
      const a = track(modul);
      if (config.modul) show(modul, animate ? FROM.modul : [0, 0, 0]);
      else if (animate) { a.to.set(...FROM.modul).multiplyScalar(1.6); a.hide = true; } else modul.visible = false;
      return;
    }
    for (const [id] of options) {
      const o = part(prefix + id);
      if (id === config[slot]) show(o, animate ? FROM[slot] : [0, 0, 0]); else { o.visible = false; track(o).hide = false; }
    }
  };
  Object.keys(SLOTS).forEach((s) => apply(s, false));

  const feld = part('KernOben_Display_Feld');
  if (feld) { feld.material = new THREE.MeshPhysicalMaterial({ color: state.colorway.body, roughness: 0.55, metalness: 0.55, emissive: '#F2F2F2', emissiveMap: display.tex, emissiveIntensity: 0.89 }); feld.castShadow = false; }
  d.rotation.set(-0.21, 0.4, 0);
  d.position.y = 21;
  v.scene.add(d);
  d.updateMatrixWorld(true);

  const variants = (slot) => SLOTS[slot].options.filter(([id]) => id).map(([id]) => SLOTS[slot].prefix + id);
  const SPEC = { modul: [['Modul'], [-1, 0, 0], 0.008], kernOben: [variants('kernOben'), [0, 1, 0], 0.013], kernSeite: [variants('kernSeite'), [1, 0, 0], 0.013],
    modulOben: [variants('modulOben'), [0, 1, 0], 0.013], modulSeite: [variants('modulSeite'), [-1, 0, 0], 0.013] };
  const groups = Object.entries(SPEC).map(([slot, [list, dir, way]]) => {
    const objs = list.map((n) => part(n)).filter(Boolean);
    objs.forEach((o) => { track(o); o.userData.lift = new THREE.Vector3(); });
    const shown = objs.find((o) => o.visible) ?? objs[0];
    const anchor = new THREE.Object3D();
    shown.parent.add(anchor);
    anchor.position.copy(shown.parent.worldToLocal(new THREE.Box3().setFromObject(shown).getCenter(new THREE.Vector3())));
    return { slot, objs, dir: new THREE.Vector3(...dir), way, anchor, cur: 0 };
  });

  let active = null;
  const optsEl = $('[data-options]'), labelEl = $('[data-slot-label]'), sumEl = $('[data-summary]');
  const art = (slot, id) => (ART[id] ? ART[id]()
    : slot === 'modul' ? svg('-2 -6 29 22', '<rect width="25" height="10" rx="0.5" fill="none" stroke="var(--n-55)" stroke-width="0.5" stroke-dasharray="2 2"/>', 'drawing')
    : slot.endsWith('Oben') ? plate('') : flank(''));
  const name = (slot) => t(SLOTS[slot].options.find(([id]) => id === config[slot])[1]);
  const gone = (slot) => !config.modul && slot !== 'modul' && slot.startsWith('modul');
  const render = () => {
    if (active && gone(active)) active = 'modul';
    labelEl.textContent = active ? t(SLOTS[active].label) : '';
    optsEl.innerHTML = active ? SLOTS[active].options.map(([id, label]) =>
      `<button class="pick" data-option="${id}" aria-pressed="${id === config[active]}">${art(active, id)}<span>${t(label)}</span></button>`).join('') : '';
    sumEl.innerHTML = EN()
      ? `<b>Core</b> · top ${name('kernOben')}, side ${name('kernSeite')}<br>` + (config.modul ? `<b>${name('modul')}</b> · top ${name('modulOben')}, side ${name('modulSeite')}` : 'No add-on module')
      : `<b>Kern</b> · oben ${name('kernOben')}, Seite ${name('kernSeite')}<br>` + (config.modul ? `<b>${name('modul')}</b> · oben ${name('modulOben')}, Seite ${name('modulSeite')}` : 'Kein Zusatzmodul');
  };
  optsEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-option]');
    if (!b || !active) return;
    config[active] = b.dataset.option; apply(active); render();
    b.blur();                                                  // die Pfeiltasten sollen weiter blättern
  });
  render();
  document.addEventListener('sprache', render);

  let pointer = null;
  addEventListener('pointermove', (e) => { pointer = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer = null; });
  addEventListener('blur', () => { pointer = null; });
  const smooth = (a, b, x) => { const q = Math.min(1, Math.max(0, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
  const w = new THREE.Vector3();
  v.onFrame = () => {
    display.update((performance.now() - clock0) / 1000);
    const r = canvas.getBoundingClientRect(), nah = r.width / 1920;          // Reichweite des Zeigers wächst mit dem Bildschirm
    for (const g of groups) {
      let near = 0;
      if (pointer && !gone(g.slot)) {
        g.anchor.getWorldPosition(w).project(v.camera);
        const px = r.left + (w.x + 1) / 2 * r.width, py = r.top + (1 - w.y) / 2 * r.height;
        near = 1 - smooth(55 * nah, 233 * nah, Math.hypot(pointer[0] - px, pointer[1] - py));
      }
      g.cur += ((g.slot === active ? 1 : near) - g.cur) * 0.13;
      g.objs.forEach((o) => o.userData.lift.copy(g.dir).multiplyScalar(g.cur * g.way));
    }
    for (const [o, a] of anim) {
      a.off.lerp(a.to, 0.16);
      o.position.copy(a.base).add(a.off);
      if (o.userData.lift) o.position.add(o.userData.lift);
      if (a.hide && a.off.distanceTo(a.to) < 1e-4) { o.visible = false; a.hide = false; }
    }
  };

  const slotOf = (o) => {
    for (; o; o = o.parent) {
      const n = o.name ?? '';
      if (n.startsWith('KernOben')) return 'kernOben';
      if (n.startsWith('KernSeite')) return 'kernSeite';
      if (n.startsWith('ModulOben')) return 'modulOben';
      if (n.startsWith('ModulSeite')) return 'modulSeite';
      if (n.startsWith('Feature') || n === 'Modul' || n.startsWith('Modul_')) return 'modul';
      if (n === 'Kern' && !config.modul) return 'modul';
    }
    return null;
  };
  const ray = new THREE.Raycaster();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    const hit = ray.intersectObject(d, true).find((h) => { for (let o = h.object; o; o = o.parent) if (!o.visible) return false; return true; });
    active = (hit && slotOf(hit.object)) || null;
    render();
  });
  window.vsionPick = (slot) => { active = slot; render(); };
}
document.documentElement.dataset.ready = '1';
