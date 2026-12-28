// Camera view: works out what the phone is pointed at and shows the birds to look for there.
// Everything runs on the phone. No picture is saved or sent.
{
const SIZE = 321, G = 81; // model input and output grid
// Model classes (ADE20K numbering) grouped into things a bird watcher would point at.
const KIND = { 5: 'tree', 73: 'tree', 18: 'bush', 10: 'grass', 30: 'grass', 67: 'grass', 14: 'ground', 92: 'ground', 53: 'ground', 95: 'ground', 3: 'sky', 2: 'building', 26: 'building', 80: 'building', 85: 'building', 33: 'post', 94: 'post', 39: 'post', 88: 'post',
  22: 'water', 61: 'water', 129: 'water', 27: 'water', 114: 'water', 47: 'sand', 35: 'rock', 17: 'rock', 69: 'hill' };
// What each thing means in each kind of place, as "habitat.spot" keys from the drawings.
const PLACE = {
  land: { name: 'Woods, farm or garden', top: ['wood.top'], mid: ['wood.mid'], trunk: ['wood.trunk'], bush: ['wood.bush', 'farm.hedge'], grass: ['farm.field', 'farm.garden', 'wood.glade'], ground: ['wood.floor'], sky: ['farm.air'], building: ['farm.roof'], post: ['farm.post'], water: ['water.open', 'water.bank', 'water.air'], sand: ['water.bank'], rock: ['water.stream'], hill: ['farm.field'], extra: { hedge: ['farm.hedge'], garden: ['farm.garden'], reeds: ['water.reeds'], stream: ['water.stream'] } },
  coast: { name: 'Coast', top: ['wood.top'], mid: ['wood.mid'], trunk: ['wood.trunk'], bush: ['wood.bush', 'farm.hedge'], grass: ['coast.turf'], ground: ['coast.mud'], sky: ['coast.cliff', 'coast.sea'], building: ['farm.roof'], post: ['farm.post'], water: ['coast.sea', 'coast.marsh'], sand: ['coast.mud'], rock: ['coast.cliff'], hill: ['coast.turf'], extra: { mud: ['coast.mud'], marsh: ['coast.marsh'], cliff: ['coast.cliff'], reeds: ['water.reeds'] } },
  hill: { name: 'Moor, heath or mountain', top: ['hill.pines'], mid: ['hill.pines'], trunk: ['hill.pines'], bush: ['hill.gorse', 'hill.heather'], grass: ['hill.heather'], ground: ['hill.heather'], sky: ['hill.sky'], building: ['farm.roof'], post: ['farm.post'], water: ['water.stream', 'water.open'], sand: ['water.bank'], rock: ['hill.summit'], hill: ['hill.summit', 'hill.heather'], extra: { heather: ['hill.heather'], gorse: ['hill.gorse'], stream: ['water.stream'], reeds: ['water.reeds'] } } };
const NAME = { top: 'Treetop', mid: 'Outer branches', trunk: 'Trunk', bush: 'Bushes', grass: 'Open grass', ground: 'Ground', sky: 'Sky', building: 'Building', post: 'Posts and wires', water: 'Water', sand: 'Shore', rock: 'Rocks', hill: 'Hillside', hedge: 'Hedge', garden: 'Garden', reeds: 'Reedbed', stream: 'Stony stream', mud: 'Mudflats', marsh: 'Marsh and lagoon', cliff: 'Cliff ledges', heather: 'Heather', gorse: 'Gorse' };

const CSS = `.ar{position:fixed;inset:0;z-index:50;background:#0d1c20;color:#fff;overflow:hidden;display:grid;grid-template-rows:minmax(0,1fr) auto}
.ar video,.ar canvas{position:absolute;left:0;top:0;width:100%;height:100%;max-width:none;object-fit:cover;pointer-events:none}.ar canvas{object-fit:fill;opacity:.38}
.ar .view{position:relative;overflow:hidden;touch-action:none}
.ar .zoomer{position:absolute;right:10px;bottom:28px;z-index:2;display:flex;align-items:center;background:#fff;color:#12282d;border-radius:22px;font-weight:700}.ar .zoomer button{width:44px;height:44px;border:0;background:none;font-size:22px;border-radius:22px}.ar .zoomer button:disabled{opacity:.35}.ar .zoomer output{min-width:38px;text-align:center;font-size:15px}.ar .bar{position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));display:flex;gap:8px;justify-content:space-between;z-index:2}
.ar .bar select,.ar .bar button{height:44px;border:0;border-radius:8px;background:#fff;color:#12282d;font-weight:600;font-size:16px;padding:0 12px;max-width:72%}
.ar .aim{position:absolute;width:56px;height:56px;margin:-28px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 1.5px #12282d,inset 0 0 0 1.5px #12282d;pointer-events:none}
.ar .tag{position:absolute;left:0;top:0;border:0;background:none;padding:6px;min-height:44px;min-width:44px;display:grid;place-items:center;transition:transform .25s linear}
.ar .tag span{background:#fff;color:#12282d;font-weight:600;font-size:14px;line-height:1.2;padding:5px 10px;border-radius:14px;white-space:nowrap}.ar .tag[aria-pressed=true] span{background:#f0752a;color:#1d1005}
.ar .note{position:absolute;left:16px;right:16px;top:38%;text-align:center;display:grid;gap:12px;justify-items:center;z-index:1}.ar .note p{background:#0d1c20;padding:12px 16px;border-radius:12px;max-width:34ch}
.ar .note progress{width:200px;accent-color:#f0752a}
.ar .sheet{background:var(--bg);color:var(--ink);border-radius:16px 16px 0 0;margin-top:-16px;position:relative;z-index:3;padding:14px 0 max(12px,env(safe-area-inset-bottom));display:grid;gap:10px;min-height:214px;align-content:start}
.ar h2{font-size:22px;padding:0 16px}.ar h2 small{font:15px/1.4 Figtree,system-ui,sans-serif;color:var(--soft);display:block}
.ar ul{display:flex;gap:10px;overflow-x:auto;list-style:none;margin:0;padding:0 16px;scrollbar-width:none}.ar li{flex:none;width:92px}.ar li a{color:inherit;text-decoration:none;font-size:14px;line-height:1.25;font-weight:600;display:grid;gap:4px;text-align:center;justify-items:center}
.ar .fix{display:flex;gap:6px;overflow-x:auto;padding:0 16px;scrollbar-width:none}.ar .fix button{flex:none;min-height:44px;border:1.5px solid var(--line);background:none;border-radius:22px;padding:0 14px;font-weight:600;font-size:15px}.ar .fix button[aria-pressed=true]{background:#f0752a;color:#1d1005;border-color:transparent}
@media(orientation:landscape){.ar{grid-template:minmax(0,1fr)/minmax(0,1fr) 340px}.ar .sheet{border-radius:0;margin:0;overflow-y:auto}.ar ul{flex-wrap:wrap}}
@media(prefers-reduced-motion:reduce){.ar .tag{transition:none}}`;

let zoom = 1; // 1 to MAX_ZOOM; a zoomed view covers a smaller angle
const MAX_ZOOM = 6;
// ---- Reading the grid. at(x, y) is 0..80 in both directions. ----
const kindAt = (m, x, y) => KIND[m[y * G + x]];
function around(m, cx, cy, r = 5) { // the commonest thing near a point, thin branches counting extra over sky
  const n = {}; let all = 0;
  for (let y = Math.max(0, cy - r); y <= Math.min(G - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(G - 1, cx + r); x++) { const k = kindAt(m, x, y) || '?'; n[k] = (n[k] || 0) + 1; all++; }
  if ((n.tree || 0) > all * .25 && (n.sky || 0) > n.tree) return 'tree';
  const best = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
  return n[best] > all * .34 ? best : '?';
}
function blobs(m) { // connected patches of one kind
  const seen = new Uint8Array(G * G), out = [];
  for (let i = 0; i < G * G; i++) {
    const k = KIND[m[i]]; if (seen[i] || !k) continue;
    const q = [i]; seen[i] = 1; const b = { k, cells: q, x0: G, x1: 0, y0: G, y1: 0, sx: 0, sy: 0 };
    for (let j = 0; j < q.length; j++) {
      const c = q[j], x = c % G, y = (c - x) / G; b.sx += x; b.sy += y; b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
      for (const [d, ok] of [[-1, x > 0], [1, x < G - 1], [-G, y > 0], [G, y < G - 1]]) if (ok && !seen[c + d] && KIND[m[c + d]] === k) { seen[c + d] = 1; q.push(c + d); }
    }
    if (q.length > 90) out.push(b);
  }
  return out.sort((a, b) => b.cells.length - a.cells.length);
}
function trunkOf(b) { // the best upright strip with something else on both sides, or null
  const on = new Uint8Array(G * G); for (const c of b.cells) on[c] = 1;
  let live = [], best = null;
  for (let y = b.y1; y >= b.y0; y--) {
    const next = [];
    for (let x = 0; x < G;) {
      if (!on[y * G + x]) { x++; continue; }
      let e = x; while (e + 1 < G && on[y * G + e + 1]) e++;
      const w = e - x + 1, mid = (x + e) / 2;
      if (w >= 2 && w <= 34 && x > 0 && e < G - 1) {
        const p = live.filter(t => Math.abs(t.mid - mid) < 3 && w < t.w * 1.7 + 1 && w > t.w * .5).sort((a, c) => c.n - a.n)[0];
        const t = p ? { n: p.n + 1, w: p.w * .8 + w * .2, mid, rows: [...p.rows, [y, x, e]] } : { n: 1, w, mid, rows: [[y, x, e]] };
        next.push(t); if (t.n >= Math.max(9, t.w * .9) && (!best || t.n * Math.sqrt(t.w) > best.n * Math.sqrt(best.w))) best = t;
      }
      x = e + 1;
    }
    live = next;
  }
  if (!best) return null;
  const mid = best.rows[best.rows.length >> 1], top = best.rows[best.rows.length - 1], low = best.rows[0]; return { rows: best.rows, x: (mid[1] + mid[2]) / 2, y: mid[0], has: (x, y) => best.rows.some(([r, a, z]) => Math.abs(r - y) < 2 && x >= a - 2 && x <= z + 2)
    || (y < top[0] && top[0] - y < best.rows.length * .8 && Math.abs(x - (top[1] + top[2]) / 2) <= best.w / 2 + 2)
    || (y > low[0] && x >= low[1] - 2 && x <= low[2] + 2) }; // and down to the ground // the trunk carries on up behind the first branches
}
// up: how far above level the camera points, in degrees (null if the phone does not say). A grid row is about 0.7 degrees.
function partOf(b, trunk, x, y, up, open) {
  if (trunk && trunk.has(x, y)) return 'trunk';
  const h = b.y1 - b.y0 + 1, wide = b.x1 - b.x0 + 1;
  if (!trunk && b.y0 > 8 && h < 30 && wide > h * 1.25 && (up === null || up < 8)) return 'bush';
  if (b.y0 > 3) return (y - b.y0) / h < .3 ? 'top' : 'mid';
  if (up === null) return 'mid';
  const e = up + (G / 2 - y) * .7 / zoom; return e > 32 ? 'top' : e > 8 || open ? 'mid' : 'bush'; // leaves filling the view at head height or below are a bush or hedge
}
function read(m, ax, ay, up, woods = true) { // what is under the ring, plus labels for the other things in view
  let sky = 0; for (const c of m) if (c === 3) sky++; const open = sky > G * G * .06; // sky showing between the leaves
  const B = blobs(m), tags = [], trees = new Map();
  const near = (b, x, y) => b.cells.reduce((r, c) => { const cx = c % G, cy = (c - cx) / G, d = (cx - x) ** 2 + (cy - y) ** 2; return d < r.d ? { d, x: cx, y: cy } : r; }, { d: 1e9 });
  for (const b of B) if (b.k === 'building' || b.k === 'rock') { // pale or smooth bark can read as a wall: a patch with tree on both sides is trunk
    const on = new Set(b.cells); let edge = 0, tree = 0;
    for (const c of b.cells) for (const d of [-1, 1]) if (!on.has(c + d) && (d < 0 ? c % G > 0 : c % G < G - 1)) { edge++; if (KIND[m[c + d]] === 'tree') tree++; }
    b.bark = edge > 8 && tree > edge * .6;
  }
  for (const b of B) {
    if (b.bark) continue;
    if (b.k === 'tree') {
      const t = trunkOf(b); trees.set(b, t); if (tags.some(o => o.tree)) continue;
      const sorted = b.cells.slice().sort((p, q) => p - q), row = f => { const part = sorted.slice(Math.floor(sorted.length * f[0]), Math.ceil(sorted.length * f[1])); return { x: part.reduce((a, c) => a + c % G, 0) / part.length, y: part.reduce((a, c) => a + Math.floor(c / G), 0) / part.length }; };
      const hi = row([0, .12]), mid = row([.35, .6]);
      if (partOf(b, t, Math.round(hi.x), Math.round(hi.y), up, open) === 'top') tags.push({ k: 'top', ...hi, tree: 1 });
      if (partOf(b, null, Math.round(mid.x), Math.round(mid.y), up, open) === 'mid') tags.push({ k: 'mid', x: t && Math.abs(t.x - mid.x) < 12 ? Math.min(70, mid.x + 16) : mid.x, y: mid.y, tree: 1 });
      if (t) tags.push({ k: 'trunk', x: t.x, y: t.y, tree: 1 });
      if (partOf(b, t, Math.round(mid.x), Math.round(mid.y), up, open) === 'bush') tags.push({ k: 'bush', ...mid, tree: 1 });
    } else if (!tags.some(o => o.k === b.k) && b.cells.length > 260) { const c = near(b, b.sx / b.cells.length, b.sy / b.cells.length); tags.push({ k: b.k, x: c.x, y: c.y }); }
  }
  let k = around(m, ax, ay), hit = null;
  if (k === 'tree') { hit = B.filter(b => b.k === 'tree').map(b => ({ b, n: near(b, ax, ay) })).sort((p, q) => p.n.d - q.n.d)[0]; k = hit ? partOf(hit.b, trees.get(hit.b), hit.n.x, hit.n.y, up, open) : '?'; }
  if ((k === 'building' || k === 'rock') && B.some(b => b.bark && near(b, ax, ay).d < 9)) k = 'trunk';
  if (woods && k === 'rock') k = 'trunk'; // away from hills and coast, a rough close-up surface is far more often bark
  return { k: k === '?' ? null : k, tags: tags.filter((t, i) => !(woods && t.k === 'rock') && tags.findIndex(o => o.k === t.k) === i) };
}

let tf = null, model = null, ui = null;
const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('load')); }; document.head.append(s); });
async function loadModel(progress) {
  if (model) return; if (!window.tf) await script('camera/tf.min.js'); tf = window.tf; await tf.ready(); progress(.15);
  const m = await tf.loadGraphModel('camera/model/model.json', { onProgress: f => progress(.15 + f * .8) });
  tf.tidy(() => m.execute(tf.zeros([1, SIZE, SIZE, 3])).dataSync()); model = m; // the first run is slow, so do it behind the loading bar
}
async function classify(canvas) {
  const t = tf.tidy(() => { const o = model.execute(tf.browser.fromPixels(canvas).toFloat().div(127.5).sub(1).expandDims(0)); return o.slice([0, 0, 0, 1], [1, G, G, 150]).argMax(3).add(1).squeeze().toInt(); });
  const m = await t.data(); t.dispose(); return m;
}

window.CAMERA = {
  read,
  async open(app) {
    if (ui) return;
    const { birds, st, SC, MON, inMonth, esc, pic, Z } = app, on = {};
    let stream = null, up = null, pinned = null, now = null, votes = [], timer = 0, place = 'land', dead = false;
    try { const p = localStorage.getItem('birdfinder-place'); if (PLACE[p]) place = p; } catch {}
    if (!document.getElementById('arcss')) { const s = document.createElement('style'); s.id = 'arcss'; s.textContent = CSS; document.head.append(s); }
    const el = document.createElement('div'); el.className = 'ar'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Camera view');
    el.innerHTML = `<div class="view"><video playsinline muted autoplay></video><canvas width="${G}" height="${G}"></canvas><div class="tags"></div><div class="aim" hidden></div>
      <div class="bar"><select aria-label="What kind of place are you in?">${Object.entries(PLACE).map(([k, p]) => `<option value="${k}">${p.name}</option>`).join('')}</select><button data-close>Close</button></div><div class="note" role="status"></div><div class="zoomer" role="group" aria-label="Zoom" hidden><button data-zoom="-1" aria-label="Zoom out">−</button><output>1x</output><button data-zoom="1" aria-label="Zoom in">+</button></div></div>
      <div class="sheet"><h2></h2><ul></ul><div class="fix" role="group" aria-label="Pick what you are looking at"></div></div>`;
    document.body.append(el); document.documentElement.style.overflow = 'hidden';
    const $ = s => el.querySelector(s), video = $('video'), mask = $('canvas'), view = $('.view'), note = $('.note'); $('select').value = place;
    const small = document.createElement('canvas'); small.width = small.height = SIZE; const sc = small.getContext('2d', { willReadFrequently: true });
    const say = (t, more = '') => { note.innerHTML = t ? `<p>${t}</p>${more}` : ''; };
    const spots = k => PLACE[place][k] || PLACE[place].extra[k] || [];
    const list = k => { const s = spots(k); return birds.filter(b => inMonth(b) && (!st.region || b.zones[st.region]) && b.spots.some(x => s.includes(x))).sort((a, b) => (st.region ? b.zones[st.region] - a.zones[st.region] : 0) || Math.min(...a.spots.map((x, i) => s.includes(x) ? i : 9)) - Math.min(...b.spots.map((x, i) => s.includes(x) ? i : 9)) || a.name.localeCompare(b.name)); };
    const where = () => [st.region ? Z[st.region].name : 'All of the UK', st.month ? MON[st.month - 1] : 'any month'].join(', ');
    let drawn = '';
    function sheet() {
      const k = pinned || now, id = k + place + st.region + st.month; if (id === drawn) return; drawn = id;
      const L = k ? list(k) : [];
      $('h2').innerHTML = k ? `${NAME[k]}: ${L.length} ${L.length === 1 ? 'bird' : 'birds'} to look for<small>${esc(where())}</small>` : 'Point at a tree, bush, water or building<small>Or pick what you can see below.</small>';
      $('ul').innerHTML = L.map(b => `<li><a href="#${b.id}">${pic(b)}${esc(b.name)}</a></li>`).join(''); $('ul').scrollLeft = 0; $('ul').hidden = !L.length;
      const keys = ['top', 'mid', 'trunk', 'bush', ...Object.keys(PLACE[place].extra), 'grass', 'ground', 'water', 'building', 'post', 'rock', 'sky'], left = $('.fix').scrollLeft;
      $('.fix').innerHTML = (pinned && stream ? '<button data-live>Back to live</button>' : '') + keys.map(x => `<button data-k="${x}" aria-pressed="${x === k}">${NAME[x]}</button>`).join(''); $('.fix').scrollLeft = pinned ? 0 : left;
    }
    // Zoom: the phone's own camera zoom does as much as it can, and the rest enlarges the picture on screen.
    let lens = 1, busy = false; zoom = 1;
    async function setLens() {
      const t = stream && stream.getVideoTracks()[0], c = t && t.getCapabilities ? t.getCapabilities().zoom : null; if (!c || !(c.max > 1) || busy) return;
      busy = true;
      try { for (let want; (want = Math.max(1, c.min, Math.min(c.max, zoom))) !== lens;) { await t.applyConstraints({ advanced: [{ zoom: want }] }); lens = want; } } catch { lens = 1; }
      busy = false; layout();
    }
    function setZoom(z) {
      zoom = Math.max(1, Math.min(MAX_ZOOM, z)); $('.zoomer output').textContent = (zoom < 9.95 ? Math.round(zoom * 10) / 10 : Math.round(zoom)) + 'x';
      $('[data-zoom="-1"]').disabled = zoom <= 1; $('[data-zoom="1"]').disabled = zoom >= MAX_ZOOM; votes = []; $('.tags').innerHTML = ''; mask.width = G; layout(); setLens();
    }
    const frame = () => { // the square of the picture that is read, and where it sits on screen
      const W = view.clientWidth, H = view.clientHeight, vw = video.videoWidth, vh = video.videoHeight, d = Math.max(1, zoom / lens), fit = Math.max(W / vw, H / vh), s = fit * d, side = Math.min(vw, vh) / d, ay = H * .48;
      const ox = (W - vw * s) / 2, oy = ay - (ay - (H - vh * fit) / 2) * d; // enlarge around the ring
      const sx = (vw - side) / 2, sy = Math.max(0, Math.min(vh - side, (ay - oy) / s - side / 2));
      return { W, H, ay, side, sx, sy, ox, oy, s, vw, vh, px: x => ox + (sx + (x + .5) / G * side) * s, py: y => oy + (sy + (y + .5) / G * side) * s, gx: p => Math.round(((p - ox) / s - sx) / side * G - .5), gy: p => Math.round(((p - oy) / s - sy) / side * G - .5), size: side * s };
    };
    function layout() { if (!video.videoWidth) return; const f = frame(); Object.assign(video.style, { left: f.ox + 'px', top: f.oy + 'px', width: f.vw * f.s + 'px', height: f.vh * f.s + 'px' }); }
    video.addEventListener('loadedmetadata', () => { $('.zoomer').hidden = false; setZoom(1); }); video.addEventListener('resize', layout);
    const watchSize = new ResizeObserver(layout); watchSize.observe(view);
    const fingers = new Map(); let pinch = null;
    const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    view.addEventListener('pointerdown', e => { fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch = fingers.size === 2 ? { d: spread(), z: zoom } : null; });
    view.addEventListener('pointermove', e => { if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pinch && fingers.size === 2) setZoom(pinch.z * spread() / Math.max(20, pinch.d)); });
    const lift = e => { fingers.delete(e.pointerId); pinch = null; };
    addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    const clampG = v => Math.max(0, Math.min(G - 1, v));
    function paint(m, f, r) {
      const c = mask.getContext('2d'), im = c.createImageData(G, G), kind = { top: 'tree', mid: 'tree', trunk: 'tree' }[now] || now;
      for (let i = 0; i < G * G; i++) { const k = KIND[m[i]]; if (k && (k === kind || (now === 'bush' && k === 'tree' && kindAt(m, clampG(f.gx(f.W / 2)), clampG(f.gy(f.ay))) === 'tree'))) { im.data[i * 4] = 240; im.data[i * 4 + 1] = 117; im.data[i * 4 + 2] = 42; im.data[i * 4 + 3] = 255; } }
      c.putImageData(im, 0, 0); Object.assign(mask.style, { left: f.px(-.5) + 'px', top: f.py(-.5) + 'px', width: f.size + 'px', height: f.size + 'px' });
      const seen = new Set(), used = [];
      for (const t of r.tags) {
        if (!spots(t.k).length) continue; let b = $(`.tag[data-k="${t.k}"]`);
        const half = NAME[t.k].length * 4 + 18, x = Math.max(half, Math.min(f.W - half, f.px(t.x))), py = Math.max(84, Math.min(f.H - (f.px(t.x) + half > f.W - 150 ? 92 : 48), f.py(t.y))), y = Math.abs(x - f.W / 2) < half + 30 && Math.abs(py - f.ay) < 46 ? f.ay + 50 : py; // keep the ring clear
        if (used.some(u => Math.abs(u[0] - x) < u[2] + half && Math.abs(u[1] - y) < 34)) continue; used.push([x, y, half]); seen.add(t.k);
        if (!b) { b = document.createElement('button'); b.className = 'tag'; b.dataset.k = t.k; b.innerHTML = `<span>${NAME[t.k]}</span>`; $('.tags').append(b); }
        b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; b.setAttribute('aria-pressed', t.k === (pinned || now));
      }
      el.querySelectorAll('.tag').forEach(b => { if (!seen.has(b.dataset.k)) b.remove(); });
    }
    async function loop() {
      if (dead) return;
      if (!document.hidden && video.readyState > 1 && video.videoWidth) try {
        const z0 = zoom, f = frame(); sc.drawImage(video, f.sx, f.sy, f.side, f.side, 0, 0, SIZE, SIZE);
        const m = await classify(small); if (dead) return;
        if (z0 !== zoom) { timer = setTimeout(loop, 30); return; } // zoomed while reading, so this answer is for the old view
        const r = read(m, clampG(f.gx(f.W / 2)), clampG(f.gy(f.ay)), up, place === 'land');
        votes = [...votes, r.k].slice(-4); const n = {}; votes.forEach(v => n[v] = (n[v] || 0) + 1); const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0];
        if (n[top] > 1 || votes.length < 2) now = top === 'null' ? null : top;
        $('.aim').hidden = false; Object.assign($('.aim').style, { left: '50%', top: f.ay + 'px' }); paint(m, f, r); sheet();
      } catch (e) { console.error(e); say('The camera view stopped working on this phone. You can still pick what you see below.'); return; }
      timer = setTimeout(loop, 220);
    }
    const tilt = e => { if (e.beta === null) return; const R = Math.PI / 180; up = Math.asin(Math.max(-1, Math.min(1, -Math.cos(e.beta * R) * Math.cos(e.gamma * R)))) / R; };
    const key = e => { if (e.key === 'Escape') app.close(); };
    ui = { stop() { dead = true; clearTimeout(timer); removeEventListener('deviceorientation', tilt); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); watchSize.disconnect(); removeEventListener('keydown', key); if (stream) stream.getTracks().forEach(t => t.stop()); el.remove(); document.documentElement.style.overflow = ''; ui = null; } };
    addEventListener('deviceorientation', tilt); addEventListener('keydown', key);
    $('select').onchange = e => { place = e.target.value; try { localStorage.setItem('birdfinder-place', place); } catch {} pinned = null; sheet(); };
    el.onclick = e => { const k = e.target.closest('[data-k]'); if (e.target.closest('[data-close]')) return app.close(); const zb = e.target.closest('[data-zoom]'); if (zb) return setZoom(zb.dataset.zoom > 0 ? zoom * 1.5 : zoom / 1.5); if (e.target.closest('[data-live]')) pinned = null; else if (k) pinned = k.dataset.k; else return; sheet(); el.querySelectorAll('.tag').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === (pinned || now))); };
    $('[data-close]').focus(); sheet();
    say('Allow the camera when your phone asks. Pictures stay on your phone.');
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } } }); }
    catch (e) { if (!dead) say(e.name === 'NotAllowedError' ? 'The camera is blocked for this site. Allow it in your browser settings and open this again, or pick what you see below.' : 'No camera could be opened. Pick what you see below instead.'); return; }
    if (dead) return stream.getTracks().forEach(t => t.stop());
    video.srcObject = stream; video.play().catch(() => {});
    if (!model) say('Getting ready. The first time downloads about 6 MB.', '<progress max="1" value="0" aria-label="Loading"></progress>');
    try { await loadModel(v => { const p = $('progress'); if (p) p.value = v; }); } catch (e) { console.error(e); if (!dead) say('The part that recognises things did not load. Check your signal and try again, or pick what you see below.'); return; }
    if (dead) return; say(''); loop();
  },
  close() { if (ui) ui.stop(); }
};
}
