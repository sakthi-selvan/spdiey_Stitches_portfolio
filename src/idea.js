// "Send your photo": shows the customer's picture in stitches, then hands photo and notes to the shop.
const $ = s => document.querySelector(s);
const GRID = 2900, SEND = 1600;

// Average the picture down to one colour per stitch. Returns { cols, rows, rgb } with row 0 at the bottom.
export function toStitches(source, w, h) {
  const k = Math.sqrt(GRID / (w * h)), cols = Math.max(12, Math.min(100, Math.floor(w * k))), rows = Math.max(12, Math.min(100, Math.floor(GRID / cols), Math.round(cols * h / w)));
  let c = document.createElement('canvas'), cw = Math.min(w, cols * 8), ch = Math.min(h, rows * 8);
  c.width = cw; c.height = ch; let x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(source, 0, 0, cw, ch);
  const s = document.createElement('canvas'); s.width = cols; s.height = rows; x = s.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, cols, rows);
  const d = x.getImageData(0, 0, cols, rows).data, rgb = [];
  for (let r = rows - 1; r >= 0; r--) for (let i = 0; i < cols; i++) { const o = (r * cols + i) * 4; rgb.push([d[o], d[o + 1], d[o + 2]]); }
  return { cols, rows, rgb };
}

// Shown until a photo is attached: a sunflower on pink.
export function sample() {
  const c = document.createElement('canvas'); c.width = c.height = 540; const x = c.getContext('2d');
  const oval = (px, py, a, b, rot, f) => { x.fillStyle = f; x.beginPath(); x.ellipse(px, py, a, b, rot, 0, 7); x.fill(); };
  x.fillStyle = '#f8b9c7'; x.fillRect(0, 0, 540, 540);
  x.strokeStyle = '#2f8a48'; x.lineWidth = 26; x.beginPath(); x.moveTo(270, 300); x.quadraticCurveTo(290, 430, 262, 545); x.stroke();
  oval(345, 445, 74, 30, -.6, '#2f8a48'); oval(196, 470, 70, 28, .6, '#3f9f58');
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; oval(270 + Math.cos(a) * 125, 220 + Math.sin(a) * 125, 72, 33, a, i % 2 ? '#ffb007' : '#ffc53a'); }
  oval(270, 220, 74, 74, 0, '#5c3520'); oval(270, 220, 44, 44, 0, '#7a4a2c');
  return toStitches(c, 540, 540);
}

function mainColours({ cols, rows, rgb }, yarn) {
  const names = yarn.map(([n, h]) => [n, h, parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]), score = {};
  rgb.forEach(([r, g, b], i) => {
    let best, near = Infinity;
    for (const y of names) { const m = (r + y[2]) / 2, d = (2 + m / 256) * (r - y[2]) ** 2 + 4 * (g - y[3]) ** 2 + (2 + (255 - m) / 256) * (b - y[4]) ** 2; if (d < near) { near = d; best = y; } }
    // the subject is usually in the middle
    const u = i % cols / cols * 2 - 1, v = Math.floor(i / cols) / rows * 2 - 1;
    score[best[0]] = (score[best[0]] || 0) + 1.3 - Math.min(1, Math.hypot(u, v));
  });
  const all = Object.values(score).reduce((a, b) => a + b, 0);
  return Object.entries(score).sort((a, b) => b[1] - a[1]).filter(e => e[1] / all > .06).slice(0, 4).map(([n]) => names.find(y => y[0] === n));
}

export function ideaForm({ yarn, wa, dm, onPhoto }) {
  const form = $('#idea-form'), file = $('#photo'), drop = $('#drop'), note = $('#wish'), warn = $('#idea-warn'), done = $('#idea-done'), open = $('#idea-open'), send = $('#idea-send');
  let jpeg = null, colours = [], turn = 0, link = '', text = '', busy = false;
  const problem = m => { warn.textContent = m; warn.hidden = !m; };
  const stale = () => { done.hidden = true; };

  async function take(f) {
    if (!f) return;
    const mine = ++turn; problem(''); stale();
    if (f.type && !f.type.startsWith('image/')) return problem('That file isn’t a picture. Choose a photo or a screenshot.');
    const src = URL.createObjectURL(f), img = new Image(); img.src = src;
    try { await img.decode(); if (!img.naturalWidth) throw 0; } catch { URL.revokeObjectURL(src); if (mine === turn) problem('This picture can’t be opened here. Take a screenshot of it and attach that.'); return; }
    if (mine !== turn) return URL.revokeObjectURL(src);
    const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, SEND / Math.max(w, h));
    // redrawing shrinks the file and drops hidden details such as location
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .85));
    const st = toStitches(c, c.width, c.height); URL.revokeObjectURL(src);
    if (mine !== turn) return;
    if (!blob) return problem('This picture can’t be opened here. Take a screenshot of it and attach that.');
    jpeg = blob; link = ''; colours = mainColours(st, yarn);
    const old = $('#thumb').src; $('#thumb').src = URL.createObjectURL(blob); if (old.startsWith('blob:')) URL.revokeObjectURL(old);
    drop.classList.add('has'); $('#droptext').textContent = 'Change photo';
    $('#seen').hidden = false;
    $('#seenlist').replaceChildren(...colours.map(([n, hex]) => { const li = document.createElement('span'), dot = document.createElement('i'); dot.style.background = hex; li.append(dot, n); return li; }));
    $('#idea-hint').textContent = 'Your photo in stitches. Drag to turn it.';
    onPhoto(st);
    if (innerWidth <= 820) $('#idea').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  file.addEventListener('change', () => { take(file.files[0]); file.value = ''; });
  for (const ev of ['dragenter', 'dragover']) form.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); });
  form.addEventListener('dragleave', e => { if (!form.contains(e.relatedTarget)) drop.classList.remove('over'); });
  form.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); });
  addEventListener('paste', e => { const f = [...e.clipboardData?.files || []].find(f => f.type.startsWith('image/')); if (f && form.getBoundingClientRect().top < innerHeight && form.getBoundingClientRect().bottom > 0) take(f); });
  form.addEventListener('input', () => { problem(''); stale(); });

  async function upload() {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 25000);
    try {
      const r = await fetch('/api/upload', { method: 'POST', body: jpeg, headers: { 'content-type': 'image/jpeg' }, signal: stop.signal });
      const url = r.ok ? (await r.json()).url : ''; return /^https:\/\//.test(url) ? url : '';
    } catch { return ''; } finally { clearTimeout(timer); }
  }
  function write() {
    const d = new FormData(form), out = ['Hi Spidey Stiches! Can you crochet this for me?', `Make it: ${d.get('kind')}`, `Style: ${d.get('match')}`];
    if (colours.length) out.push(`Colours in my photo: ${colours.map(c => c[0]).join(', ')}`);
    if (d.get('wish').trim()) out.push(`My idea: ${d.get('wish').trim()}`);
    if (d.get('name').trim()) out.push(`From: ${d.get('name').trim()}`);
    if (jpeg) out.push(link ? `Photo: ${link}` : 'I’ll attach my photo in this chat.');
    out.push('Could you share the price and delivery time?');
    return out.join('\n');
  }
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (busy) return;
    if (!jpeg && !note.value.trim()) { problem('Attach a photo, or describe your idea in a few words.'); file.focus(); return; }
    busy = true; send.disabled = true; const label = send.textContent; send.textContent = jpeg && !link ? 'Sending your photo…' : 'One moment…';
    const sent = turn; if (jpeg && !link) { const url = await upload(); if (sent === turn) link = url; }
    busy = false; send.disabled = false; send.textContent = label;
    text = write(); $('#idea-msg').textContent = text;
    $('#idea-donetext').textContent = !jpeg ? 'Your idea is written up. One more tap to send it.'
      : link ? 'Your photo is uploaded and its link is in your message. One more tap to send it.'
      : 'Your message is ready. Attach your photo in the chat after you paste it.';
    open.href = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : dm;
    open.textContent = wa ? 'Send on WhatsApp' : 'Copy message and open Instagram';
    $('#idea-paste').hidden = !!wa; done.hidden = false; open.focus();
  });
  // runs inside the tap, so phones allow the copy before the chat opens
  open.addEventListener('click', () => {
    if (wa) return;
    const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; document.body.append(t); t.select(); t.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* the message stays on screen */ }
    t.remove(); $('#idea-paste').textContent = ok ? 'Message copied. Paste it in the chat and press send.' : 'Copy the message above, then paste it in the chat.';
  });
}
