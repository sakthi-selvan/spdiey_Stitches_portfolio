import * as T from 'three';
import { yarnMesh, hookMesh } from './yarn.js';
import { setPicture } from './shapes.js';
import { ideaForm, sample } from './idea.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const cfg = Object.assign({ instagram: 'spidey_stiches786', whatsapp: '', photos: {} }, window.SPIDEY);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- order builder ---------- */
const YARN = [['Maroon', '#8d1029'], ['Sunflower', '#ffb007'], ['Cream', '#fff0cc'], ['White', '#ffffff'], ['Rose pink', '#f2749b'], ['Lilac', '#b9a2d8'], ['Teal', '#1f7a80'], ['Leaf green', '#2f8a48'], ['Sky blue', '#7fbfe6'], ['Brown', '#5c3520'], ['Black', '#26201f']];
const PIECES = {
  bag: ['Sunflower sling bag', ['Bag and strap', 'Petals', 'Centre'], ['Maroon', 'Sunflower', 'Cream']],
  tote: ['Sunflower tote', ['Tote', 'Petals', 'Centre'], ['Cream', 'Sunflower', 'Brown']],
  clip: ['Flower hair clip', ['Leaves', 'Petals', 'Centre'], ['Leaf green', 'White', 'Sunflower']],
  band: ['Rosebud tie band', ['Edging', 'Buds', 'Leaf row'], ['Cream', 'Rose pink', 'Leaf green']],
  bouquet: ['Forever bouquet', ['Wrap', 'Main flower', 'Centre'], ['Sunflower', 'Cream', 'Sunflower']]
};
const hex = n => YARN.find(y => y[0] === n)[1];
const order = { piece: 'bag', colours: [...PIECES.bag[2]] };
const orderHex = () => order.colours.map(hex);
let scene3d = null;

const form = $('#order'), rows = $('#colours');
function drawColours() {
  rows.replaceChildren(...PIECES[order.piece][1].map((part, r) => {
    const f = document.createElement('fieldset'), l = document.createElement('legend'), chosen = document.createElement('b');
    l.append(part + ': ', chosen); chosen.textContent = order.colours[r];
    const wrap = document.createElement('div'); wrap.className = 'swatches';
    for (const [name, c] of YARN) {
      const label = document.createElement('label'), input = document.createElement('input');
      label.style.setProperty('--c', c); label.title = name;
      Object.assign(input, { type: 'radio', name: 'colour' + r, value: name, id: `c${r}-${name.replace(' ', '-')}`, checked: name === order.colours[r] });
      input.setAttribute('aria-label', `${part}: ${name}`);
      input.onchange = () => { order.colours[r] = name; chosen.textContent = name; scene3d?.recolour(); drawMessage(); };
      label.append(input, document.createElement('span')); wrap.append(label);
    }
    f.append(l, wrap); return f;
  }));
}
function choose(piece) {
  order.piece = piece; order.colours = [...PIECES[piece][2]];
  $(`#piece-${piece}`).checked = true;
  drawColours(); drawMessage(); scene3d?.swap();
}
function message() {
  const d = new FormData(form), [name, parts] = PIECES[order.piece], out = [`Hi Spidey Stiches! I'd like to order:`, `${name} x ${d.get('qty') || 1}`];
  parts.forEach((p, i) => out.push(`${p}: ${order.colours[i]}`));
  if (d.get('by')) out.push(`Needed by: ${new Date(d.get('by') + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}`);
  if (d.get('note').trim()) out.push(`Note: ${d.get('note').trim()}`);
  if (d.get('who').trim()) out.push(`From: ${d.get('who').trim()}`);
  out.push('Could you share the price and delivery time?');
  return out.join('\n');
}
const drawMessage = () => { $('#preview').textContent = message(); };

$('#pieces').append(...Object.entries(PIECES).map(([id, [name]]) => {
  const l = document.createElement('label'), i = document.createElement('input'), s = document.createElement('span');
  Object.assign(i, { type: 'radio', name: 'piece', value: id, id: 'piece-' + id, checked: id === order.piece });
  i.onchange = () => choose(id); s.textContent = name; l.append(i, s); return l;
}));
{ const n = new Date(); $('#by').min = [n.getFullYear(), String(n.getMonth() + 1).padStart(2, '0'), String(n.getDate()).padStart(2, '0')].join('-'); }
drawColours(); drawMessage();
form.addEventListener('input', drawMessage);
$$('[data-order]').forEach(a => a.addEventListener('click', () => choose(a.dataset.order)));

const dm = `https://ig.me/m/${cfg.instagram}`, wa = String(cfg.whatsapp).replace(/\D/g, '');
$$('[data-dm]').forEach(a => { a.href = dm; });
if (wa) { $('#send').textContent = 'Send on WhatsApp'; $('#sendhint').textContent = 'Opens WhatsApp with your order already written.'; }

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* shown below for manual copying */ }
    t.remove(); return ok;
  }
}
const done = $('#done');
form.addEventListener('submit', async e => {
  e.preventDefault();
  const text = message();
  if (wa) { window.open(`https://wa.me/${wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); return; }
  const ok = await copy(text);
  $('#donetext').textContent = ok ? 'Your order is copied. Open the chat, paste it and press send.' : 'Copy the order message shown here, then open the chat and paste it.';
  done.hidden = false; $('#open').focus();
});

setPicture(sample());
ideaForm({ yarn: YARN, wa, dm, onPhoto(p) { setPicture(p); scene3d?.photo(); } });

for (const [piece, src] of Object.entries(cfg.photos)) {
  const spot = $(`[data-photo="${piece}"]`); if (!spot || !src) continue;
  const img = new Image(); img.src = src; img.alt = `${PIECES[piece][0]} made by Spidey Stiches`; img.loading = 'lazy'; spot.append(img);
}

// phone order button: shown between the first screen and the order form
const seen = new Set(), watch = new IntersectionObserver(es => {
  for (const e of es) seen[e.isIntersecting ? 'add' : 'delete'](e.target);
  $('#quick').classList.toggle('on', !seen.size);
}, { rootMargin: '-20% 0px' });
[$('.hero'), $('#idea'), $('#design'), $('.end')].forEach(s => watch.observe(s));

/* ---------- 3D ---------- */
function start3d() {
  const canvas = $('#yarn'), low = innerWidth < 760;
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; // refreshed every other frame
  const scene = new T.Scene(), FOV = 18, cam = new T.PerspectiveCamera(FOV, 1, 1, 60), D = 14;
  cam.position.z = D;
  scene.add(new T.HemisphereLight('#fff8ee', '#c98f86', 1.75));
  const key = new T.DirectionalLight('#fff3df', 3); key.castShadow = true;
  key.shadow.mapSize.set(low ? 1024 : 2048, low ? 1024 : 2048); key.shadow.radius = 4; key.shadow.bias = -.0006; key.shadow.normalBias = .012;
  const sc = key.shadow.camera; sc.near = 1; sc.far = 12;
  scene.add(key, key.target);

  const yarn = yarnMesh(low), hook = hookMesh(), pivot = new T.Group();
  pivot.add(yarn.mesh, hook); scene.add(pivot);

  const stages = $$('[data-shape]');
  const nameOf = i => i < 0 ? 'ball' : stages[i].dataset.shape === 'custom' ? order.piece : stages[i].dataset.shape;
  const colOf = i => i >= 0 && stages[i].dataset.shape === 'custom' ? orderHex() : null;
  const custom = stages.findIndex(s => s.dataset.shape === 'custom'), photo = stages.findIndex(s => s.dataset.shape === 'photo');

  let W = 0, H = 0, pair = -9, p = calm.matches ? 0 : -1, swapT = 1, intro = !calm.matches, t0 = 0, last = 0;
  let tick = false, slow = 16, late = 0, level = 0;
  let spin = 0, spinV = 0, tip = 0, drag = null, poke = 0, dirty = true;
  const ptr = new T.Vector2(9, 9), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hit = new T.Vector3(), work = new T.Vector3();

  function size() {
    W = document.documentElement.clientWidth; H = canvas.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, level ? 1 : low ? 1.5 : 1.75)); renderer.setSize(W, H, false);
    cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true;
  }
  new ResizeObserver(size).observe(canvas); size();

  const setPair = a => { pair = a; const b = Math.min(a + 1, stages.length - 1); yarn.pair(nameOf(a), colOf(a), nameOf(b), colOf(b)); };
  const smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const gap = now - last, dt = Math.min(.1, gap / 1000 || .016); last = now;
    // slow phone: drop resolution first, then shadows
    if (gap < 400) { slow += (gap - slow) * .04; if (slow > 34 && ++late > 45 && level < 2) { level++; late = 0; slow = 16; if (level === 2) key.castShadow = false; size(); } else if (slow <= 34) late = 0; }
    // which two sections is the middle of the screen between?
    const rect = stages.map(s => { const r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: Math.min(r.width, r.height) }; });
    const mid = H / 2; let a = 0; while (a < rect.length - 2 && rect[a + 1].y < mid) a++;
    if (!H || !(rect[a + 1].y > rect[a].y)) return; // page not laid out yet
    const A = rect[a], B = rect[a + 1], f = smooth((1 - (B.y - mid) / Math.min(B.y - A.y, a === custom || a === photo ? H * .55 : H) - .16) / .68), goal = a + f;

    if (intro) {
      t0 ||= now; const k = (now - t0) / 3200; p = -1 + Math.min(1, k);
      if (k >= 1 || goal > .05) { intro = false; p = Math.max(p, -.001); }
    } else if (calm.matches) p = Math.round(goal);
    else {
      if (Math.abs(goal - p) > 1.15) p = goal - Math.sign(goal - p) * 1.1;
      p += (goal - p) * (1 - Math.exp(-dt * 7)); if (Math.abs(goal - p) < .0008) p = goal;
    }
    let base = Math.min(Math.floor(p), stages.length - 2), mix = p - base;
    const replaying = swapT < 1 && Math.abs(p - swapAt) < .02;
    if (!replaying && (base !== pair || dirty === 'load')) { setPair(base); dirty = true; }
    if (swapT < 1) swapT = calm.matches ? 1 : Math.min(1, swapT + dt / 1.5);
    // inside the builder a change of piece replays the crocheting
    if (replaying) { yarn.u.uMix.value = swapT; mix = swapT; if (!swapT_loaded) { yarn.pair(swapFrom, swapCol, nameOf(swapAt), colOf(swapAt)); swapT_loaded = true; pair = -5; } }
    else { swapT = 1; if (pair === -5) setPair(base); yarn.u.uMix.value = mix; }

    const x = A.x + (B.x - A.x) * f, y = A.y + (B.y - A.y) * f, s = A.s + (B.s - A.s) * f;
    const unit = 2 * Math.tan(FOV * Math.PI / 360) * D / H, scale = s * unit / 2.2;
    pivot.position.set((x - W / 2) * unit, (H / 2 - y) * unit, 0); pivot.scale.setScalar(scale);

    if (!drag) { spin += spinV * dt; spinV *= Math.exp(-dt * 2.2); spin *= Math.exp(-dt * .5); tip *= Math.exp(-dt * 1.2); }
    const idle = calm.matches ? 0 : 1, busy = Math.sin(Math.PI * Math.min(1, Math.max(0, mix)));
    pivot.rotation.set(tip + idle * (Math.sin(now / 2100) * .05 - (ptr.y < 2 ? ptr.y * .1 : 0)) + .02, spin + idle * (Math.sin(now / 1700) * .32 + (ptr.x < 2 ? ptr.x * .16 : 0)) - .12, idle * Math.sin(now / 2600) * .03);
    pivot.updateMatrixWorld();

    ray.setFromCamera(ptr, cam);
    if (ptr.x < 2 && ray.ray.intersectPlane(plane, hit)) pivot.worldToLocal(hit); else hit.set(0, 0, 9);
    const near = hit.length() < 1.3; poke += ((near && idle ? .11 : 0) - poke) * (1 - Math.exp(-dt * 6));
    if (near) yarn.u.uPoke.value.set(hit.x, hit.y, hit.z + .1, poke); else yarn.u.uPoke.value.w = poke;

    hook.visible = busy > .04 && idle > 0;
    if (hook.visible) {
      yarn.frontier(mix, work); hook.position.lerp(work, .35);
      hook.position.z += .02; hook.rotation.set(.75 + Math.sin(now / 70) * .16, 0, -.7 + Math.sin(now / 95) * .14); hook.scale.setScalar(Math.min(1, busy * 3));
    }
    key.target.position.copy(pivot.position); key.position.copy(pivot.position).add(work2.set(-3, 4.2, 5));
    const e = scale * 1.6; if (Math.abs(sc.right - e) > .02) { sc.left = sc.bottom = -e; sc.right = sc.top = e; sc.updateProjectionMatrix(); }
    if ((tick = !tick) || dirty) renderer.shadowMap.needsUpdate = true;
    dirty = false;
    renderer.render(scene, cam);
  }
  const work2 = new T.Vector3(); let swapFrom = 'bag', swapCol = null, swapT_loaded = true, swapAt = custom, shown = ['bag', orderHex()];

  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') ptr.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2);
    if (drag) { const dx = e.clientX - drag.x; spin += dx * .011; spinV = dx * .011 / .016 * .35; if (e.pointerType === 'mouse') tip = Math.max(-.7, Math.min(.7, tip + (e.clientY - drag.y) * .006)); drag = { x: e.clientX, y: e.clientY }; }
  }, { passive: true });
  document.addEventListener('pointerleave', () => ptr.set(9, 9));
  stages.forEach(s => s.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; spinV = 0; document.body.classList.add('dragging'); }));
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { drag = null; document.body.classList.remove('dragging'); });

  const replay = () => { if (Math.abs(p - swapAt) < .02) { swapT = 0; swapT_loaded = false; } else dirty = 'load'; };
  scene3d = {
    recolour() { shown = [order.piece, orderHex()]; if (pair === custom) yarn.paint(0, order.piece, orderHex()); if (pair + 1 === custom || (pair === -5 && swapAt === custom)) yarn.paint(1, order.piece, orderHex()); },
    swap() { [swapFrom, swapCol] = shown; shown = [order.piece, orderHex()]; swapAt = custom; replay(); },
    photo() { swapFrom = 'ball'; swapCol = null; swapAt = photo; replay(); }
  };
  canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.add('flat'));
  canvas.addEventListener('webglcontextrestored', () => document.documentElement.classList.remove('flat'));
  requestAnimationFrame(frame);
}
try { start3d(); } catch (e) { console.warn('3D is unavailable, showing the flat version.', e); document.documentElement.classList.add('flat'); }
