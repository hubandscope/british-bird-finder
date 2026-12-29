{
const { birds, sites, zones, other } = window.DATA, SC = window.SCENES;
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const ORG = { RSPB: ['RSPB', '#1b4fd0'], WT: ['Wildlife Trusts', '#7a1fa8'], WWT: ['Wetland Trust (WWT)', '#d3145a'], LNR: ['National and Local Reserves', '#0b7a3b'], PL: ['Forests, lakes and parks', '#8a4a00'] };
const pairs = t => t ? t.split(' ').map(p => p.split(':').map(Number)) : [];
sites.forEach(s => { s.seen = pairs(s.seen); });
const reserves = window.RESERVES.map(([id, name, org, zone, lat, lon, x, y, total, seen, trust, lnr, note, around = 1]) => ({ lnr: !!lnr, also: ['', 'Local', 'National', 'National and Local'][lnr || 0], around, note, id, name, org, zone, lat, lon, x, y, total, trust, reserve: true, seen: pairs(seen) }));
const by = list => Object.fromEntries(list.map(x => [x.id, x]));
// The map is drawn in Web Mercator, the same shape as street and satellite map tiles. One unit is 1 km at 54.5 degrees north.
const TURN = 40075.017 * Math.cos(54.5 * Math.PI / 180), OX = 11050, OY = 6650;
const merc = (lat, lon) => ({ x: TURN * (lon + 180) / 360 - OX, y: TURN * (.5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI)) - OY });
const latOf = y => Math.atan(Math.sinh(2 * Math.PI * (.5 - (y + OY) / TURN))), lonOf = x => (x + OX) / TURN * 360 - 180;
const km = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * Math.cos(latOf((a.y + b.y) / 2)) / Math.cos(54.5 * Math.PI / 180);
// Map outlines, towns and postcodes are stored on the British National Grid (km). Work back from grid() to latitude and longitude.
function fromGrid(x, y) {
  let lat = 54.5, lon = -2.5;
  for (let i = 0; i < 6; i++) { const p = grid(lat, lon), t = (lon + 2) * Math.sin(lat * Math.PI / 180) * Math.PI / 180, dx = x - p.x, dy = p.y - y; lat += (dy * Math.cos(t) - dx * Math.sin(t)) / 111.2; lon += (dx * Math.cos(t) + dy * Math.sin(t)) / (111.3 * Math.cos(lat * Math.PI / 180)); }
  return merc(lat, lon);
}
const outline = d => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => { const p = fromGrid(+x, +y); return p.x.toFixed(2) + ',' + p.y.toFixed(2); });
sites.concat(reserves).forEach(s => Object.assign(s, merc(s.lat, s.lon)));
zones.forEach(z => { z.d = outline(z.d); const p = z.d.match(/-?[\d.]+/g).map(Number), X = p.filter((_, i) => i % 2 === 0), Y = p.filter((_, i) => i % 2); z.box = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; });
const B = by(birds), S = { ...by(reserves), ...by(sites) }, Z = by(zones);
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const UK = { x: -10, y: -10, w: 720, h: 1320 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const st = { region: '', month: new Date().getMonth() + 1, off: {}, hab: 'wood', spot: '', q: '', bird: null, site: null, home: null, near: false };
let view = { ...UK }, listTop = 0;
// The website copy (html data-gps) may read the device's position. Pages inside Claude may not.
const GPS = 'gps' in document.documentElement.dataset && 'geolocation' in navigator;

const HERE = 'Your location';
try { const s = JSON.parse(localStorage.getItem('birdfinder') || '{}'); if (Z[s.region]) st.region = s.region; if (s.home && Z[s.home.zone] && isFinite(s.home.x) && isFinite(s.home.y)) { if (!s.home.m) Object.assign(s.home, fromGrid(s.home.x, s.home.y), { m: 1 }); st.home = s.home; st.region = s.home.zone; st.near = true; $('near').value = s.home.gps ? HERE : s.home.name; } } catch {}
const save = () => { try { localStorage.setItem('birdfinder', JSON.stringify({ region: st.region, home: st.home })); } catch {} };
$('region').innerHTML = '<option value="">All of the UK</option>' + zones.map(z => `<option value="${z.id}">${z.name}</option>`).join('');
$('month').innerHTML = '<option value="0">Any month</option>' + MON.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');

const inMonth = b => !st.month || b.months.includes(st.month);
// Search ignores apostrophes, hyphens and capitals, and treats & as and, so "bishops hill" finds Bishop's Hill.
const plain = s => fold(s.replace(/&/g, ' and '));
const matches = () => {
  const q = plain(st.q);
  if (q) return birds.filter(b => plain(b.name + ' ' + b.latin).includes(q));
  return birds.filter(b => inMonth(b) && (!st.region || b.zones[st.region]) && (!st.hab || b.spots.some(s => st.spot ? s === `${st.hab}.${st.spot}` : s.startsWith(st.hab + '.'))))
    .sort((a, b) => (st.region ? b.zones[st.region] - a.zones[st.region] : 0) || a.name.localeCompare(b.name));
};
const size = c => c < 12 ? 'smaller than a robin' : c < 17 ? 'about robin-sized' : c < 23 ? 'between a robin and a blackbird' : c < 29 ? 'about blackbird-sized' : c < 38 ? 'between a blackbird and a woodpigeon' : c < 46 ? 'about woodpigeon-sized' : 'bigger than a woodpigeon';
const pic = b => `<span class="pic" aria-hidden="true" style="background-position:${-84 * (b.thumb % 10)}px ${-84 * Math.floor(b.thumb / 10)}px"></span>`;
const spotName = s => { const [h, k] = s.split('.'); return SC[h].spots[k][2]; };
// Best time of day for each bird, worked out against the real sunrise and sunset at a place. Birds not listed can be seen at any time of day.
const TOD = Object.fromEntries(Object.entries({
  both: 'robin song-thrush blackbird barn-owl nightingale pink-footed-goose redwing grey-partridge quail little-bittern water-rail snipe little-owl grasshopper-warbler savis-warbler marsh-warbler',
  early: 'wren dunnock great-tit marsh-tit nuthatch great-spotted-woodpecker green-woodpecker hawfinch blackcap chiffchaff willow-warbler pied-flycatcher redstart cuckoo skylark chaffinch sparrowhawk bittern bearded-tit reed-warbler red-grouse ring-ouzel mistle-thrush stock-dove turtle-dove bean-goose mandarin garganey capercaillie black-grouse red-legged-partridge crane great-bustard goshawk hoopoe lesser-spotted-woodpecker golden-oriole willow-tit woodlark cettis-warbler wood-warbler garden-warbler lesser-whitethroat whitethroat sedge-warbler short-toed-treecreeper bluethroat tree-pipit parrot-crossbill scottish-crossbill reed-bunting',
  dusk: 'swift whooper-swan puffin rook jackdaw ring-necked-parakeet bewicks-swan greylag-goose white-fronted-goose barnacle-goose manx-shearwater night-heron hen-harrier hobby red-footed-falcon spotted-crake stone-curlew woodcock yellow-legged-gull caspian-gull short-eared-owl', night: 'tawny-owl nightjar corncrake storm-petrel long-eared-owl', mid: 'buzzard red-kite golden-eagle white-stork honey-buzzard montagus-harrier rough-legged-buzzard bee-eater', tide: 'knot oystercatcher curlew brent-goose shelduck pintail grey-plover ringed-plover black-tailed-godwit bar-tailed-godwit turnstone curlew-sandpiper sanderling dunlin purple-sandpiper redshank'
}).flatMap(([k, l]) => l.split(' ').map(id => [id, k])));
const todOf = b => { const m = st.month || new Date().getMonth() + 1; return b.id === 'starling' && (m > 10 || m < 3) || b.id === 'marsh-harrier' && (m > 9 || m < 4) ? 'dusk' : TOD[b.id] || 'any'; };
// Sunrise and sunset, good to about two minutes. Today, or the middle of the month when another month is chosen.
function sun(p) {
  const now = new Date(), R = Math.PI / 180, { sin, cos } = Math, day = !st.month || st.month === now.getMonth() + 1 ? now : new Date(now.getFullYear(), st.month - 1, 15);
  const n = Math.round(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12) / 864e5 + 2440587.5 - 2451545), noon = n - p.lon / 360;
  const M = (357.5291 + .98560028 * noon) % 360 * R, L = (M / R + 1.9148 * sin(M) + .02 * sin(2 * M) + 282.9372) % 360 * R, mid = noon + .0053 * sin(M) - .0069 * sin(2 * L), dec = Math.asin(sin(L) * sin(23.4397 * R));
  const h = Math.acos((sin(-.833 * R) - sin(p.lat * R) * sin(dec)) / (cos(p.lat * R) * cos(dec))) / (2 * Math.PI), at = d => (d + 2451545 - 2440587.5) * 864e5;
  return { rise: at(mid - h), set: at(mid + h), other: day !== now };
}
const clock = (t, round) => new Date(round ? Math.round(t / 3e5) * 3e5 : t).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/London' }).replace(/^0/, '');
function bestTime(b, p) {
  const s = p && sun(p), c = (t, m) => clock(t + m * 6e4, true);
  return { any: 'Any time of day', tide: 'Around high tide on the coast', mid: 'Middle of the day', early: 'Early morning' + (s ? `, ${c(s.rise, 0)} to ${c(s.rise, 150)}` : ''), both: s ? `Dawn, ${c(s.rise, 0)}, or dusk, ${c(s.set, 0)}` : 'Dawn or dusk', dusk: 'Towards dusk' + (s ? `, ${c(s.set, -60)} to ${c(s.set, 15)}` : ''), night: 'After dark' + (s ? `, from ${c(s.set, 30)}` : '') }[todOf(b)];
}
const sunLine = p => { const s = sun(p); return `Sunrise ${clock(s.rise)}, sunset ${clock(s.set)}${s.other ? ` in mid ${MON[st.month - 1]}` : ''}`; };
const card = (b, p) => `<li><a href="#${b.id}">${pic(b)}<span><b>${esc(b.name)}</b><small>${b.spots.filter(s => !st.hab || s.startsWith(st.hab)).concat(b.spots).filter((s, i, a) => a.indexOf(s) === i).slice(0, 2).map(spotName).join(', ')}</small>${st.region && b.zones[st.region] === 1 ? '<small>Scarce or local here</small>' : ''}${st.q && !inMonth(b) ? `<small>Hard to find in ${MON[st.month - 1]}</small>` : ''}${p && todOf(b) !== 'any' ? `<small class="best">Best: ${bestTime(b, p).replace(/^./, c => c.toLowerCase())}</small>` : ''}</span></a></li>`;
const orgName = s => s.org === 'WT' ? s.trust || 'Wildlife Trust reserve' : s.org === 'PL' || (s.org === 'LNR' && s.trust) ? s.trust : { RSPB: 'RSPB reserve', WWT: 'WWT wetland centre', LNR: 'Local Nature Reserve' }[s.org];
const shown = s => !st.off[s.org] || (s.lnr && !st.off.LNR);
const what = s => s.reserve ? orgName(s) + (s.lnr ? `, also a ${s.also} Nature Reserve` : '') + (s.note ? ' (' + s.note + ')' : '') : s.what + (s.org ? ' (' + { RSPB: 'RSPB', WT: 'Wildlife Trust', WWT: 'WWT' }[s.org] + ')' : '');
const miles = (a, b) => km(a, b) / 1.609;
const mi = d => d < 1.5 ? 'about a mile' : `about ${Math.round(d)} miles`;
const place = s => `<li><a href="#at-${s.id}"><b>${esc(s.name)}</b><small class="soft">${esc(what(s))}${st.home ? `, ${mi(miles(s, st.home))} from you` : ''}</small></a></li>`;
const nearest = () => [...sites, ...reserves].filter(shown).map(s => [miles(s, st.home), s]).sort((a, b) => a[0] - b[0]).slice(0, 4).map(o => o[1]);
const scene = (h, on, live) => `<div class="scene"><svg viewBox="0 0 480 300" aria-hidden="true">${SC[h].art}</svg>${Object.entries(SC[h].spots).filter(([k]) => live || on.includes(k)).map(([k, [x, y, l]]) => {
  const at = `style="left:${x / 4.8}%;top:${y / 3}%"`;
  return live ? `<button class="spot" data-spot="${k}" ${at} aria-pressed="${on.includes(k)}"><span>${l}</span></button>` : `<div class="spot here" ${at}><span>${l}</span></div>`;
}).join('')}</div>`;

function drawList() {
  const L = matches(), q = plain(st.q);
  const all = [...sites, ...reserves], P = q ? all.filter(s => plain(s.name + ' ' + what(s)).includes(q)).sort((a, b) => plain(b.name).includes(q) - plain(a.name).includes(q)).slice(0, 120) : st.region ? sites.filter(s => s.zone === st.region) : [];
  const more = !q && st.region ? ['PL', 'RSPB', 'WWT', 'WT', 'LNR'].map(o => [o, reserves.filter(s => s.zone === st.region && s.org === o)]).filter(([, l]) => l.length) : [];
  const where = [q ? `“${esc(st.q.trim())}”` : '', !q && st.region ? Z[st.region].name : '', !q && st.month ? MON[st.month - 1] : ''].filter(Boolean).join(', ');
  const tabs = [['', 'All habitats'], ...Object.entries(SC).map(([k, v]) => [k, v.name])];
  $('pane').innerHTML = (!q && st.near ? `<div class="wide"><h3>Nearest to ${esc(st.home.name)}</h3><ul class="places">${nearest().map(place).join('')}</ul></div>` : '') + (q ? '' : `<div class="tabs" role="group" aria-label="Habitat">${tabs.map(([k, n]) => `<button data-hab="${k}" aria-pressed="${st.hab === k}">${n}</button>`).join('')}</div>` + (st.hab ? scene(st.hab, st.spot ? [st.spot] : [], true) : '')) +
    `<div class="count"><h2>${L.length} ${L.length === 1 ? 'bird' : 'birds'}${st.spot && !q ? ': ' + SC[st.hab].spots[st.spot][2].toLowerCase() : ''}</h2><span class="soft">${where}</span></div>` +
    (L.length ? `<ul class="list">${L.map(b => card(b)).join('')}</ul>` : `<p>${P.length ? 'No bird has that name, but these places match.' : 'Nothing matches. Try any month, another part of the scene, or all of the UK.'}</p>`) +
    (P.length ? `<div class="wide"><h3>${q ? 'Places' : 'Places to go in ' + Z[st.region].name}</h3><ul class="places">${P.map(place).join('')}</ul></div>` : '') +
    more.map(([o, l]) => `<details class="cal"${l.length < 13 ? ' open' : ''}><summary>${o === 'LNR' ? 'National and Local Nature Reserves' : o === 'PL' ? 'Forests, lakes, country parks and headlands' : o === 'WT' ? 'Wildlife Trust reserves' : o === 'RSPB' ? 'More RSPB reserves' : 'More WWT wetland centres'} (${l.length})</summary><ul class="places">${l.sort((a, b) => a.name.localeCompare(b.name)).map(place).join('')}</ul></details>`).join('');
}

const back = '<div><a class="btn" href="#birds" style="display:inline-flex;align-items:center;text-decoration:none">Back<span class="wide-only">&nbsp;to the list</span></a></div>';
// Life size: photo.wide is how many cm of real life the photo is across, so width in px = wide * px per cm.
let ppc = innerWidth < 600 && matchMedia('(pointer: coarse)').matches ? 60 : 38, set = false;
try { const v = +localStorage.getItem('birdfinder-cm'); if (v > 15 && v < 160) { ppc = v; set = true; } } catch {}
const lifeHTML = b => `<div class="wide"><h3>Life size</h3><div class="life" id="life" tabindex="0" role="group" aria-label="${esc(b.name)} at life size. Scroll to see more."><img src="photos/${b.id}.webp" alt="${esc(b.name)}" draggable="false"></div>
  <div class="rule" id="rule"></div><p class="soft" id="lifenote"></p>
  <details class="cal"${set ? '' : ' open'}><summary>Set the size for this screen</summary><p>Hold the short edge of a bank card against this box, then move the slider until they are the same width.</p><div class="card" id="card">Short edge of a bank card</div><label for="ppc">Box width</label><input id="ppc" type="range" min="18" max="140" step="0.25" value="${ppc}"></details></div>`;
function setLife(b) {
  const box = $('life'), img = box.firstElementChild, p = b.photo, w = p.wide * ppc, h = w * p.h / p.w;
  img.style.width = w + 'px'; img.style.height = h + 'px';
  const len = Math.hypot((p.tail[0] - p.head[0]) * p.wide, (p.tail[1] - p.head[1]) * p.wide * p.h / p.w);
  const at = i => p.head[i] + (p.tail[i] - p.head[i]) * Math.min(.14, 5 / len); // just behind the bill, so the head shows first
  box.scrollLeft = at(0) * w - box.clientWidth / 2; box.scrollTop = at(1) * h - box.clientHeight / 2;
  const cm = [10, 5, 2].find(c => c * ppc < box.clientWidth) || 1;
  $('rule').style.width = cm * ppc + 'px'; $('card').style.width = 5.398 * ppc + 'px'; $('card').style.height = 2.6 * ppc + 'px';
  $('lifenote').textContent = `The line is ${cm} cm. ` + (p.note ? 'This photo shows only the head and shoulders. ' : w > box.clientWidth * 1.4 ? 'The bird is bigger than this window, so drag or scroll to see the rest, and expect some blur. ' : '') + (set ? '' : 'Set your screen below to make it true to size. ') + 'Scaled from the average length, so allow a little for pose.';
}
// Places for a bird. With a location: the nearest ones where it makes up a fair share of the bird records (at least the middle place's share), so one stray sighting next door does not count.
const share = (b, r) => { const n = birds.indexOf(b), c = (r.seen.find(s => s[0] === n) || [0, 0])[1]; return c > 9 ? c / r.total : 0; };
const byMiles = L => st.home ? [...L].sort((p, q) => miles(p, st.home) - miles(q, st.home)) : L;
const local = () => st.home && (st.near || !st.region);
function nearFor(b) {
  if (!local()) return [];
  const all = reserves.filter(shown).map(r => [r, share(b, r)]).filter(o => o[1]), mid = all.map(o => o[1]).sort((p, q) => p - q)[Math.floor(all.length / 2)] || 0;
  return byMiles([...all.filter(o => o[1] >= mid).map(o => o[0]), ...b.sites.map(i => S[i])]).slice(0, 8);
}
function placesFor(b) {
  const near = nearFor(b), rest = byMiles(b.sites.map(i => S[i]).filter(s => !near.includes(s))), ul = (t, L, note = '') => L.length ? `<div class="wide"><h3>${t}</h3>${note}<ul class="places">${L.map(place).join('')}</ul></div>` : '';
  if (near.length) return ul('Nearest good places to try', near, '<p class="soft">These are places to look for it. It may not be found where you are now.</p>') + ul('Well known for it, further away', rest);
  const top = reserves.filter(r => r.total > 400 && (!st.region || r.zone === st.region)).map(r => [r, share(b, r)]).filter(o => o[1]).sort((p, q) => q[1] - p[1]).slice(0, 8).map(o => o[0]);
  return ul('Good places to try', rest, st.home ? '' : '<p class="soft">Type your town or postcode at the top to see the nearest places first.</p>') + ul('Reserves where it is often recorded' + (st.region ? ' in ' + Z[st.region].name : ''), byMiles(top));
}
function drawBird(b) {
  const habs = [...new Set(b.spots.map(s => s.split('.')[0]))];
  const status = { R: 'Red-listed: highest conservation concern', A: 'Amber-listed: moderate conservation concern', G: 'Green-listed: lowest conservation concern', N: 'Not on the UK conservation lists: an introduced bird or a scarce visitor' }[b.status];
  const here = st.region ? `${{ 2: 'A good chance of seeing it', 1: 'Scarce or local' }[b.zones[st.region]] || 'Not usually found'} in ${Z[st.region].name}. ` : '';
  const p = b.photo;
  $('pane').innerHTML = back + `<div class="top">${p ? `<div><img src="photos/${b.id}.webp" alt="${esc(b.name)}"><small class="soft">Photo: <a href="${esc(p.url)}">${esc(p.by || 'Wikimedia Commons')}</a>, ${esc(p.lic)}</small></div>` : ''}<div><h2>${esc(b.name)}</h2><p class="soft"><i>${esc(b.latin)}</i></p><p>${esc(b.look)}</p><p>${b.cm} cm long, ${size(b.cm)}.</p>${b.mix ? `<p><b>Easy to confuse with:</b> ${esc(b.mix)}.</p>` : ''}</div></div>
  <div class="sec how"><h3>How to find it</h3><p>${esc(b.how)}</p></div>
  ${placesFor(b) || `<div class="wide"><h3>Places to try</h3><p>${b.quiet ? 'Exact places are not listed for this bird, so that nests are left in peace. The regions and habitat below show the kind of place to look.' : 'It is too scarce to list places for it.'}</p></div>`}
  <div class="wide"><h3>Where to look</h3><p style="max-width:68ch">${esc(b.where)}</p><div class="duo">${habs.map(h => scene(h, b.spots.filter(s => s.startsWith(h + '.')).map(s => s.split('.')[1]), false)).join('')}</div></div>
  <div class="wide"><h3>When to look</h3><p>${esc(b.when)}.</p><p><b>Best time of day:</b> ${bestTime(b, st.home && inMonth(b) && { lat: latOf(st.home.y) * 180 / Math.PI, lon: lonOf(st.home.x) }).replace(/^./, c => c.toLowerCase())}${st.home && inMonth(b) && /\d/.test(bestTime(b, { lat: 54, lon: -2 })) ? (st.home.gps ? ' where you are' : ' at ' + esc(st.home.name)) : ''}.</p>${inMonth(b) ? '' : `<p><b>${MON[st.month - 1]} is not a good month to look.</b></p>`}<div class="months" role="img" aria-label="Present in ${b.months.map(m => MON[m - 1]).join(', ')}">${MON.map((m, i) => `<span class="${b.months.includes(i + 1) ? 'in' : ''}${st.month === i + 1 ? ' now' : ''}">${m[0]}</span>`).join('')}</div><p class="soft">Orange months are the ones to look in.${st.month ? ` ${MON[st.month - 1]} is outlined.` : ''}</p></div>
  ${lifeHTML(b)}
  <div class="sec"><h3>What to listen for</h3><p>${esc(b.sound)}</p></div>
  <div class="sec"><h3>Status</h3><p>${here}${status}.</p></div>
  ${b.prot ? '<p class="warn">This bird has extra legal protection when nesting in Great Britain. Disturbing it at or near an active nest is an offence, so watch from a distance.</p>' : ''}`;
  setLife(b);
}
// A photo of the place, on the website only: Claude artifact pages may not load pictures from other sites.
// The visitor's browser asks Wikimedia Commons for free-to-use photos taken near the place, then the best matches are shown: one as a thumbnail, the rest when it is tapped.
const PHOTOS = 'gps' in document.documentElement.dataset, shots = new Map();
const photosNear = s => `https://commons.wikimedia.org/w/index.php?ns6=1&search=${encodeURIComponent(`nearcoord:${Math.max(2, s.around || 1)}km,${s.lat},${s.lon}`)}`;
const GOOD = /\b(views?|lake|loch|lough|llyn|reservoir|water|woods?|woodland|forest|trees?|path|track|marsh|fen|reedbeds?|beach|cliffs?|hide|shore|moor|heath|reserve|river|stream|pond|pools?|meadow|estuary|island|dunes|hill|valley|bay|saltmarsh|mudflats|landscape|coast|headland|park)\b/i;
const BAD = /\b(church|chapel|house|cottage|road|street|bus|train|station|railway|locomotive|signs?|signpost|map|plaque|pub|inn|hotel|school|memorial|grave|stone|post ?box|trig|car park|junction|lane|bridge|coin|brooch|finds?|diagram|logo|portrait|people|wedding|football|building|toilets?|gate|farm|interior|statue|ship|aircraft|bench mark|benchmark|fung\w+|moth|beetle|spider|flowers?|insect|fly)\b/i;
// Close-ups of plants and animals say little about the landscape: common subjects, or a scientific name in brackets.
const CLOSE = /\([A-Z][a-z]+ [a-z-]+\)|\b(umbellifers?|orchids?|bluebells?|snowdrops?|primroses?|daffodils?|cowslips?|thistles?|ragwort|foxgloves?|lichens?|moss on|toadstools?|mushrooms?|berries|blossom|catkins?|in flower|in bloom|close-?up|bees?|dragonfly|damselfly|butterfly|frogs?|toads?|swans?|ducks?|geese|heron|robin|cattle|cows?|sheep|pon(?:y|ies)|horses?|dogs?)\b/i;
function rankShots(s, pages) {
  const words = fold(s.name).split(' ').filter(w => w.length > 3 && !GOOD.test(w) && !/^(national|local|nature|reserve|country|north|south|east|west|upper|lower|great|little)$/.test(w));
  const seen = new Set();
  return pages.map(p => {
    const i = p.imageinfo && p.imageinfo[0]; if (!i || i.mime !== 'image/jpeg' || i.width < 600 || i.width < i.height * 1.15 || i.width > i.height * 2.6) return null;
    const title = p.title.replace(/^File:|\.jpe?g$/gi, '').replace(/\s*-?\s*geograph\.org\.uk.*$/i, '').replace(/_/g, ' ').trim(), t = fold(title);
    const named = words.length ? words.filter(w => t.includes(w)).length / words.length : 0;
    return { title, i, page: i.descriptionurl, named, score: named * 6 + (GOOD.test(title) ? 2.5 : 0) - (BAD.test(title) ? 4 : 0) - (CLOSE.test(title) ? 8 : 0) - (p.index || 0) / 25 };
  }).filter(Boolean).sort((a, b) => b.score - a.score).filter(b => { const k = fold(b.title).replace(/[\d()]+/g, '').trim(); return !seen.has(k) && seen.add(k); }).filter((b, n) => !n || b.score > -1.5).slice(0, 12);
}
// Geograph photos fill in where Wikimedia Commons has little. Its search answers as a script, so that script runs in a sealed frame that cannot reach this page.
const GEO_KEY = '289b9e59ad', geoNear = s => `https://www.geograph.org.uk/near/${s.lat},${s.lon}`;
function geoAsk(url) {
  return new Promise((ok, no) => {
    const f = document.createElement('iframe'), end = (go, v) => { clearTimeout(t); removeEventListener('message', got); f.remove(); go(v); };
    const got = e => { if (e.source === f.contentWindow) e.data && Array.isArray(e.data.rows) ? end(ok, e.data.rows) : end(no, new Error('geograph')); };
    const t = setTimeout(() => end(no, new Error('geograph timeout')), 12000);
    f.hidden = true; f.setAttribute('sandbox', 'allow-scripts'); addEventListener('message', got);
    f.srcdoc = `<script>function bar(d){parent.postMessage({rows:d&&d.rows||[]},'*')}<\/script><script src="${esc(url)}" onerror="parent.postMessage(0,'*')"><\/script>`;
    document.body.append(f);
  });
}
function geoURL(id, hash) {
  const z = (n, w) => String(n).padStart(w, '0'), m = Math.floor(id / 1e6), ab = z(Math.floor(id % 1e6 / 1e4), 2), cd = z(Math.floor(id % 1e4 / 100), 2);
  return `https://s0.geograph.org.uk/${m ? 'geophotos/' + z(m, 2) : 'photos'}/${ab}/${cd}/${z(id, 6)}_${hash}`;
}
async function geoShots(s) {
  if (!GEO_KEY) return [];
  for (const metres of [Math.min(5000, 1200 * (s.around || 1)), 6000]) {
    const rows = await geoAsk(`https://api.geograph.org.uk/api-facetql.php?match=&geo=${s.lat},${s.lon},${metres}&select=id,realname,wgs84_lat+as+lat,wgs84_long+as+lng,hash,title&order=geodist+asc&limit=100&callback=bar&key=${encodeURIComponent(GEO_KEY)}`);
    const far = o => Math.hypot(o.lat * 57.29578 - s.lat, (o.lng * 57.29578 - s.lon) * Math.cos(s.lat / 57.29578));
    const pages = rows.filter(o => /^\d+$/.test(o.id) && /^\w+$/.test(o.hash)).sort((a, b) => far(a) - far(b)).map((o, n) => { const u = geoURL(+o.id, o.hash); return { index: n / 2, title: String(o.title || 'Photo'), imageinfo: [{ mime: 'image/jpeg', width: 640, height: 480, url: u + '.jpg', thumburl: u + '.jpg', small: u + '_213x160.jpg', descriptionurl: 'https://www.geograph.org.uk/photo/' + +o.id, extmetadata: { Artist: { value: esc(String(o.realname || '')) }, LicenseShortName: { value: 'CC BY-SA 2.0' }, LicenseUrl: { value: 'https://creativecommons.org/licenses/by-sa/2.0/' } } }] }; });
    const b = rankShots(s, pages); if (b.length) return b;
  }
  return [];
}
async function findShots(s) {
  if (shots.has(s.id)) return shots.get(s.id);
  let best = [], broke = null;
  try { for (const metres of [Math.min(5000, 1200 * (s.around || 1)), 6000]) {
    const q = new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, origin: '*', generator: 'geosearch', ggscoord: `${s.lat}|${s.lon}`, ggsradius: metres, ggsnamespace: 6, ggslimit: 50, prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: 960, iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl' });
    const r = await fetch('https://commons.wikimedia.org/w/api.php?' + q, { signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error('photo service ' + r.status);
    const b = rankShots(s, (await r.json()).query?.pages || []); if (b.length && (!best.length || b[0].score > best[0].score)) best = b;
    if (best.length && best[0].score > 1) break;
  } } catch (e) { broke = e; }
  if (best.length < 3 || best[0].score < 1) {
    const g = await geoShots(s).catch(() => []), have = new Set(best.map(b => fold(b.title)));
    best = [...best, ...g.filter(b => !have.has(fold(b.title)))].sort((a, b) => b.score - a.score).slice(0, 12);
  }
  if (!best.length && broke) throw broke;
  shots.set(s.id, best); return best;
}
const webURL = u => /^https?:\/\//.test(u || '') ? u : '';
function credit(b, short) {
  const m = b.i.extmetadata || {}, text = v => new DOMParser().parseFromString(v || '', 'text/html').body.textContent.trim();
  const lic = esc(text(m.LicenseShortName?.value) || 'licence on the photo page'), url = webURL(m.LicenseUrl?.value);
  const by = `${esc(text(m.Artist?.value).slice(0, 80) || 'see photo page')}, ${url ? `<a href="${esc(url)}">${lic}</a>` : lic}`;
  if (short) return `<a href="${esc(webURL(b.page))}">Photo</a>: ${by}`;
  return `${b.named ? '' : 'Taken nearby: '}<a href="${esc(webURL(b.page))}">${esc(b.title)}</a>. Photo: ${by}`;
}
async function showShot(s) {
  const box = $('shot'); if (!box) return;
  let L = [], failed = false; try { L = await findShots(s); } catch { failed = true; }
  if (st.site !== s || $('shot') !== box) return;
  const none = t => { box.remove(); $('shotby').innerHTML = t; };
  if (!L.length) return none(`${failed ? 'The photo could not be loaded just now.' : 'No photo was found here on Wikimedia Commons or Geograph.'} <a href="${geoNear(s)}">See photos near here on Geograph</a>`);
  const src = webURL(L[0].i.thumburl || L[0].i.url);
  box.innerHTML = `<button class="pic" aria-label="See photos of ${esc(s.name)}"><img alt="" src="${esc(L[0].i.small || src.replace('/960px-', '/330px-'))}"></button>`; $('shotby').innerHTML = credit(L[0], true) + '.';
  box.querySelector('img').onerror = () => none('The photo could not be loaded just now.');
  box.querySelectorAll('button').forEach(b => { b.onclick = () => gallery(s, L); });
}
function gallery(s, L) {
  const d = document.createElement('dialog'); d.className = 'gallery'; d.setAttribute('aria-label', 'Photos of ' + s.name);
  d.innerHTML = `<div class="gtop"><b>${esc(s.name)}</b><button data-g="x">Close</button></div><div class="gpic"><img alt=""></div><p class="gcap"></p><div class="gnav"${L.length > 1 ? '' : ' hidden'}><button data-g="-1">Previous</button><span aria-live="polite"></span><button data-g="1">Next</button></div><p><a href="${photosNear(s)}">More on Wikimedia Commons</a> or <a href="${geoNear(s)}">on Geograph</a></p>`;
  let n = 0, x0 = null; const img = d.querySelector('img');
  const go = k => { n = (k + L.length) % L.length; img.src = webURL(L[n].i.thumburl || L[n].i.url); img.alt = L[n].title; d.querySelector('.gcap').innerHTML = credit(L[n]); d.querySelector('.gnav span').textContent = `${n + 1} of ${L.length}`; };
  img.onerror = () => { d.querySelector('.gcap').textContent = 'This photo could not be loaded just now.'; };
  d.onclick = e => { const g = e.target.closest('[data-g]')?.dataset.g; if (g === 'x') d.close(); else if (g) go(n + +g); };
  d.onkeydown = e => { if (L.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) go(n + (e.key === 'ArrowRight' ? 1 : -1)); };
  const pic = d.querySelector('.gpic'); pic.ontouchstart = e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; };
  pic.ontouchend = e => { const dx = x0 === null ? 0 : e.changedTouches[0].clientX - x0; x0 = null; if (L.length > 1 && Math.abs(dx) > 45) go(n + (dx < 0 ? 1 : -1)); };
  const shut = () => d.close(); addEventListener('hashchange', shut);
  d.onclose = () => { removeEventListener('hashchange', shut); d.remove(); document.documentElement.style.overflow = ''; };
  document.body.append(d); document.documentElement.style.overflow = 'hidden'; d.showModal(); go(0);
}

const LINKS = window.LINKS || {}, host = u => u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
const findSite = s => 'https://www.google.com/search?q=' + encodeURIComponent(`${s.name} ${s.reserve && s.org !== 'PL' ? 'nature reserve ' : ''}${Z[s.zone].name} official website`);
// Places to stay: the nearest campsites from camps.js, and an Airbnb search of the area within about six miles (Airbnb has no open list to show here).
function stay(s) {
  const L = CAMPS.map(([n, lat, lon]) => ({ n, lat, lon, d: Math.hypot((lat - s.lat) * 69.1, (lon - s.lon) * 69.1 * Math.cos(s.lat * Math.PI / 180)) })).filter(c => c.d <= 25).sort((a, b) => a.d - b.d).slice(0, 4);
  const w = .09 / Math.cos(s.lat * Math.PI / 180), air = 'https://www.airbnb.co.uk/s/homes?' + new URLSearchParams({ ne_lat: (s.lat + .09).toFixed(4), ne_lng: (s.lon + w).toFixed(4), sw_lat: (s.lat - .09).toFixed(4), sw_lng: (s.lon - w).toFixed(4), zoom: 11, search_by_map: true });
  const maps = c => `https://www.google.com/maps/search/${encodeURIComponent(c.n + (/camp|caravan|glamp|holiday park|touring/i.test(c.n) ? '' : ' campsite'))}/@${c.lat},${c.lon},14z`;
  return `<details><summary>Stay nearby</summary><div><a class="air" href="${esc(air)}">Airbnb homes near here</a><h3>${L.length ? 'Nearest campsites' : 'No campsites found within 25 miles'}</h3>${L.length ? `<ul class="places">${L.map(c => `<li><a href="${esc(maps(c))}"><b>${esc(c.n)}</b><small class="soft">${mi(c.d).replace('a', 'A')} in a straight line</small></a></li>`).join('')}</ul><p class="soft">Opens in Google Maps. Check the site is open and takes your tent or van before you go.</p>` : ''}</div></details>`;
}
function drawSite(s) {
  const picked = s.reserve ? [] : birds.filter(b => b.sites.includes(s.id)), all = [...new Set([...picked, ...s.seen.map(([i]) => birds[i])])], now = all.filter(inMonth), later = all.filter(b => !inMonth(b));
  const near = [...sites, ...reserves].filter(o => o !== s).map(o => ({ o, d: km(o, s) })).sort((a, b) => a.d - b.d).slice(0, 4);
  $('pane').innerHTML = `<div class="toprow">${back}<div class="now"><p id="sitewx" hidden></p><p>${sunLine(s)}</p></div></div><div class="sitehead"><h2>${esc(s.name)}</h2><p class="soft">${esc(what(s))}, ${Z[s.zone].name}</p>${PHOTOS ? '<figure class="shot" id="shot"><div class="wait"></div></figure>' : ''}
    <div class="acts"><a href="${esc(LINKS[s.id] || findSite(s))}">${LINKS[s.id] ? 'Website' : 'Find website'}</a><a href="https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}">Directions</a>${stay(s)}<details><summary>More details</summary><div>
    <p>${s.reserve ? 'The birds below have' : 'The birds this place is best for come first. The rest have'} been recorded within about ${s.around > 1 ? s.around + ' miles' : 'a mile'} since 2015, most often recorded first. Some may have been outside the ${s.reserve && s.org !== 'PL' ? 'reserve' : 'site'} itself.${s.org === 'PL' ? ' Check access, parking and any permit before you go.' : ''}</p><p id="wxmore" hidden></p>${LINKS[s.id] ? `<p>Website: ${esc(host(LINKS[s.id]))}. Not working? <a href="${findSite(s)}">Search for it</a></p>` : ''}<p>The map position is approximate.</p><p><span id="shotby"></span> <a href="${photosNear(s)}">More photos near here</a> on Wikimedia Commons</p></div></details></div></div>` +
    `<div class="wide"><h3>${st.month ? 'To look for in ' + MON[st.month - 1] : 'Birds to look for'}</h3>${now.length ? `<ul class="list">${now.map(b => card(b, s)).join('')}</ul>` : '<p>No birds listed here for this month.</p>'}</div>` +
    (later.length ? `<div class="wide"><h3>At other times of year</h3><ul class="list">${later.map(b => card(b)).join('')}</ul></div>` : '') +
    `<div class="wide"><h3>Nearest other places</h3><ul class="places">${near.map(({ o, d }) => `<li><a href="#at-${o.id}"><b>${esc(o.name)}</b><small class="soft">${mi(d / 1.609).replace('a', 'A')} in a straight line</small></a></li>`).join('')}</ul></div>`;
  showShot(s); showWx(s);
}

const svg = $('map');
svg.innerHTML = `<g id="tiles"></g><path class="other" d="${outline(other)}"/>` + zones.map(z => `<path class="zone" data-zone="${z.id}" tabindex="0" role="button" aria-label="${z.name}" d="${z.d}"/>`).join('') + '<g id="pins"></g>';
// Town and village names, for bearings once zoomed in past the regions.
let gz = null;
function names(x0, y0, r, k, boxes) {
  if (view.w > 60 || BASES[ground()].names) return '';
  if (!gz) { loadGaz().then(g => { if (!gz) { gz = g; drawPins(); } }).catch(() => {}); return ''; }
  const f = 13 * k, need = view.w > 35 ? 2 : 1, x1 = x0 + r.width * k, y1 = y0 + r.height * k; let out = '', n = 0;
  for (const t of gz.sorted) {
    if (t.big < need) break;
    t.at ||= XY([t.x, t.y]); const { x, y } = t.at; if (x < x0 || x > x1 || y < y0 || y > y1) continue;
    const w = t.name.length * f * .56, b = [x - w / 2, y - f * .6, x + w / 2, y + f * .6];
    if (b[0] < x0 || b[2] > x1 || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
    boxes.push(b); out += `<text class="town" x="${x}" y="${y + f * .35}" font-size="${f}" text-anchor="middle">${esc(t.name)}</text>`;
    if (++n > 24) break;
  }
  return out;
}
function drawPins() {
  drawTiles(view); const r = svg.getBoundingClientRect(); if (!r.width) return;
  const k = Math.max(view.w / r.width, view.h / r.height), f = 14 * k;
  const picks = (st.bird ? st.bird.sites.map(i => S[i]) : sites).filter(s => s === st.site || shown(s));
  const inView = s => s.x > view.x - view.w && s.x < view.x + 2 * view.w && s.y > view.y - view.h * .5 && s.y < view.y + 1.5 * view.h;
  const nearby = new Set(st.bird ? nearFor(st.bird) : []), n = st.bird && birds.indexOf(st.bird), extra = reserves.filter(s => s === st.site || (shown(s) && inView(s) && (!st.bird || nearby.has(s) || (s.total > 400 && s.seen.some(o => o[0] === n && o[1] > 9)))));
  const show = [...picks, ...extra], close = view.w < 130;
  const label = st.bird || st.site || view.w < 420, boxes = picks.map(s => [s.x - 7 * k, s.y - 7 * k, s.x + 7 * k, s.y + 7 * k]);
  const order = [...show].sort((a, b) => (b === st.site) - (a === st.site)), small = Math.min(wx && close ? 7 : 5, Math.max(wx && close ? 6 : 2, 1000 / view.w));
  const x0 = view.x + view.w / 2 - r.width * k / 2, y0 = view.y + view.h / 2 - r.height * k / 2;
  const c = $('key').firstElementChild && [...$('key').children, ...document.querySelectorAll('.zoom button:not([hidden])')].map(e => e.getBoundingClientRect());
  for (const e of c || []) boxes.push([x0 + (e.left - r.left) * k, y0 + (e.top - r.top) * k, x0 + (e.right - r.left) * k, y0 + (e.bottom - r.top) * k]);
  const far = view.w > 420, H = st.home;
  if (H) boxes.push([H.x - 11 * k, H.y - 11 * k, H.x + 14 * k + 26 * k, H.y + 11 * k]);
  $('pins').setAttribute('class', far ? 'far' : '');
  const pins = order.map(s => {
    const rad = s === st.site ? 9 : s.reserve ? small : 6;
    let t = '';
    if (label && (!s.reserve || close || s === st.site)) {
      const w = s.name.length * f * .54, h = f * 1.1, gap = (s === st.site ? 18 : 10) * k;
      for (const [x, y] of [[s.x + gap, s.y - h / 2], [s.x - gap - w, s.y - h / 2], [s.x - w / 2, s.y - h - gap + k], [s.x - w / 2, s.y + gap - k]]) {
        const b = [x, y, x + w, y + h];
        if (x < x0 + 6 * k || b[2] > x0 + (r.width - 6) * k || y < y0 || b[3] > y0 + r.height * k) continue;
        if (boxes.some(o => o !== boxes[picks.indexOf(s)] && b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        boxes.push(b); t = `<text x="${x}" y="${y + h * .8}" font-size="${f}" stroke-width="${3.5 * k}">${esc(s.name)}</text>`; break;
      }
    }
    return `<g class="pin ${s.org} ${s.reserve ? 'res' : ''}${s === st.site ? ' on' : ''}" data-site="${s.id}">${far && s.reserve ? '' : `<title>${esc(s.name)}</title>`}<circle cx="${s.x}" cy="${s.y}" r="${rad * k}" stroke-width="${(s.reserve ? 1 : 2) * k}"/>${wx && view.w < 130 ? half(s, rad * k) : ''}${s === st.site ? [['#fff', 6], ['#12282d', 2.5]].map(([c, n]) => `<circle cx="${s.x}" cy="${s.y}" r="${12 * k}" stroke-width="${n * k}" style="fill:none;stroke:${c}"/>`).join('') : ''}${far && s.reserve ? '' : `<circle cx="${s.x}" cy="${s.y}" r="${(s.reserve ? Math.max(6, small * 1.8) : 14) * k}" style="fill:transparent;stroke:none"/>`}${t}</g>`;
  }).reverse().join('');
  $('pins').innerHTML = names(x0, y0, r, k, boxes) + pins + (H ? `<g class="you"><circle cx="${H.x}" cy="${H.y}" r="${9 * k}" stroke-width="${4 * k}"/><text x="${H.x + 14 * k}" y="${H.y + 5 * k}" font-size="${15 * k}" stroke-width="${4 * k}">You</text></g>` : '');
  if (wx) wxView(); else wxNote();
}
// Map backgrounds, on the website only: a Claude artifact page cannot load map tiles.
const esri = n => (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/${n}/MapServer/tile/${z}/${y}/${x}`, OSM = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const BASES = {
  simple: { name: 'Simple', urls: [] },
  streets: { name: 'Roads', names: true, max: 18, urls: [esri('World_Street_Map')], credit: 'Map © Esri, HERE, Garmin, ' + OSM },
  paths: { name: 'Paths', names: true, max: 19, urls: [(z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`], credit: 'Map ' + OSM },
  satellite: { name: 'Satellite', names: true, max: 18, urls: [esri('World_Imagery'), esri('Reference/World_Transportation'), esri('Reference/World_Boundaries_and_Places')], credit: 'Imagery © Esri, Maxar, Earthstar Geographics' }
};
const TILES = 'gps' in document.documentElement.dataset, kept = new Map();
let base = 'simple', wx = TILES;
if (TILES) { base = 'streets'; try { const o = JSON.parse(localStorage.getItem('birdfinder-map') || '{}'); if (BASES[o.base]) base = o.base; wx = o.wx !== false; } catch {} }
// With no connection the simple map is drawn instead, and the chosen background is tried again after a minute or when the connection returns.
let off = TILES && !navigator.onLine, offAt = Date.now(), setBase = () => {};
const ground = () => off ? 'simple' : base;
const lost = v => { if (off === v) return; off = v; offAt = Date.now(); setBase(); drawPins(); wxNote(); };
if (TILES) { addEventListener('offline', () => lost(true)); addEventListener('online', () => { wxFail = 0; lost(false); }); }
function drawTiles(v) {
  if (off && navigator.onLine && Date.now() - offAt > 6e4) { off = false; setBase(); }
  const b = BASES[ground()], r = svg.getBoundingClientRect(), g = $('tiles'); if (!r.width) return;
  if (!b.urls.length) { if (kept.size) { kept.clear(); g.innerHTML = ''; } return; }
  const k = Math.max(v.w / r.width, v.h / r.height), z = Math.max(3, Math.min(b.max, Math.round(Math.log2(TURN / k / 256) + (devicePixelRatio > 1.4 ? .6 : 0)))), t = TURN / 2 ** z;
  const cx = v.x + v.w / 2 + OX, cy = v.y + v.h / 2 + OY, hw = r.width * k / 2, hh = r.height * k / 2, need = new Set();
  b.urls.forEach((url, layer) => { for (let y = Math.floor((cy - hh) / t); y * t < cy + hh; y++) for (let x = Math.floor((cx - hw) / t); x * t < cx + hw; x++) {
    const id = [base, layer, z, x, y].join('/'); need.add(id); if (kept.has(id)) continue;
    const e = document.createElementNS('http://www.w3.org/2000/svg', 'image'); kept.set(id, e);
    e.setAttribute('x', x * t - OX); e.setAttribute('y', y * t - OY); e.setAttribute('width', t * 1.002); e.setAttribute('height', t * 1.002); e.dataset.layer = layer;
    e.onload = () => { e.done = true; tidy(); }; e.onerror = () => { e.done = e.bad = true; tidy(); }; e.setAttribute('href', url(z, x, y));
    const above = [...g.children].find(o => o.dataset.layer > layer); g.insertBefore(e, above || null);
  } });
  // Old tiles stay underneath until every new one has arrived, so the map never flashes blank.
  function tidy() { if (drawTiles.need !== need || ![...need].every(i => kept.get(i)?.done)) return; if (need.size && [...need].every(i => kept.get(i).bad)) return void setTimeout(() => lost(true)); for (const [i, e] of kept) if (!need.has(i)) { e.remove(); kept.delete(i); } }
  drawTiles.need = need; tidy();
}
// Weather for being out looking at birds: the daylight still to come today, or tomorrow's once it is dark. Places share a forecast for each square of about 15 miles.
const WX = { good: ['Good', '#5fe39a'], fair: ['Mixed', '#f2c230'], poor: ['Poor', '#e2483d'] }, wxAt = {}, wxStep = .25;
const wxKey = s => [Math.round(s.lat / wxStep) * wxStep, Math.round(s.lon / wxStep) * wxStep].join(',');
let wxBusy = false, wxFail = 0, wxTry = 0;
const wxOf = s => { const w = wxAt[wxKey(s)]; return w && Date.now() - w.at < 36e5 ? w : null; };
const half = (s, r) => { const w = wxOf(s); if (off && !w) return ''; return `<path class="wx" d="M${s.x},${s.y - r}A${r},${r} 0 0 0 ${s.x},${s.y + r}Z" style="fill:${w ? WX[w.kind][1] : '#b9c4c4'}"/>`; };
function wxRead(h) {
  const now = Date.now() / 1000, T = h.time, rest = T.map((t, i) => i).filter(i => T[i] + 3600 > now && h.is_day[i]); if (!rest.length) return null;
  const day = T[rest[0]], hrs = rest.filter(i => T[i] - day < 57600), max = k => Math.max(...hrs.map(i => h[k][i])), n = hrs.length;
  const bad = i => h.wind_speed_10m[i] >= 25 || h.precipitation[i] >= .5 && h.precipitation_probability[i] >= 50 || h.visibility[i] < 500;
  const ok = i => h.wind_speed_10m[i] < 16 && h.precipitation_probability[i] < 45 && h.visibility[i] >= 2000;
  const good = hrs.filter(ok).length / n, poor = hrs.filter(bad).length / n;
  return { at: Date.now(), kind: good >= .6 ? 'good' : poor >= .5 ? 'poor' : 'fair', day: new Date(day * 1000).toDateString() === new Date().toDateString() ? 'today' : 'tomorrow', wind: Math.round(max('wind_speed_10m')), rain: max('precipitation_probability'), lo: Math.round(Math.min(...hrs.map(i => h.temperature_2m[i]))), hi: Math.round(max('temperature_2m')), fog: hrs.some(i => h.visibility[i] < 1000) };
}
async function wxLoad(list) {
  const want = [...new Set(list.filter(s => !wxOf(s)).map(wxKey))].slice(0, 60); if (!want.length || wxBusy || Date.now() - wxFail < 6e4) return false;
  wxBusy = true;
  try {
    const p = want.map(k => k.split(',')), a = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.map(o => o[0])}&longitude=${p.map(o => o[1])}&hourly=temperature_2m,precipitation,precipitation_probability,wind_speed_10m,visibility,is_day&wind_speed_unit=mph&timeformat=unixtime&timezone=Europe%2FLondon&forecast_days=2`, { signal: AbortSignal.timeout(12000) });
    if (!a.ok) throw 0; const j = await a.json(); [].concat(j).forEach((o, i) => { const w = wxRead(o.hourly); if (w) wxAt[want[i]] = w; });
    if (!want.some(k => wxAt[k])) throw 0; return true;
  } catch { wxFail = Date.now(); return false; } finally { wxBusy = false; }
}
function wxView() {
  clearTimeout(wxTry); if (!wx || view.w >= 130) return wxNote();
  wxTry = setTimeout(async () => { const got = await wxLoad([...sites, ...reserves].filter(s => shown(s) && Math.abs(s.x - view.x - view.w / 2) < view.w * .7 && Math.abs(s.y - view.y - view.h / 2) < view.h * .6)); wxNote(); if (got) drawPins(); }, 350);
}
function wxNote() {
  const e = $('wxnote'); if (!e) return; e.hidden = !wx; if (!wx) return;
  const some = Object.values(wxAt)[0];
  e.innerHTML = off ? (navigator.onLine ? 'The detailed map did not load, so this is the simple map.' : 'No connection, so this is the simple map without weather.') : view.w >= 130 ? 'Zoom in to see the weather on each place.' : Date.now() - wxFail < 6e4 ? 'The weather did not load. Try again in a minute.' : `<b>Left half: weather ${some ? some.day : 'today'}</b>` + Object.values(WX).map(([n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
}
const wxShort = w => `<i style="background:${WX[w.kind][1]}"></i><span><b>${WX[w.kind][0]} weather ${w.day}</b> ${w.hi}°C, wind ${w.wind} mph, rain ${w.rain}%</span>`;
const wxLine = w => `<b>Weather ${w.day}: ${{ good: 'good for birdwatching', fair: 'mixed', poor: 'poor for birdwatching' }[w.kind]}.</b> ${w.lo === w.hi ? w.hi : w.lo + ' to ' + w.hi}°C, wind up to ${w.wind} mph, rain chance up to ${w.rain}%${w.fog ? ', mist or fog likely' : ''}. <small class="soft" style="display:inline">Daylight hours, from <a href="https://open-meteo.com/">Open-Meteo</a></small>`;
async function showWx(s) { if (!TILES) return; if (!wxOf(s)) await wxLoad([s]); const w = wxOf(s), e = $('sitewx'); if (w && e && st.site === s) { e.innerHTML = wxShort(w); e.hidden = false; $('wxmore').innerHTML = wxLine(w); $('wxmore').hidden = false; } }
let raf = 0, goal = null;
const scale = r => Math.max(view.w / r.width, view.h / r.height);
const clampW = w => Math.min(864, Math.max(1.5, w)); // from the whole UK down to about a mile across
const box = (cx, cy, w, h) => { cx = Math.min(UK.x + UK.w, Math.max(UK.x, cx)); cy = Math.min(UK.y + UK.h, Math.max(UK.y, cy)); return { x: cx - w / 2, y: cy - h / 2, w, h }; };
function show(v) { Object.assign(view, v); svg.classList.toggle('near', view.w < 130); svg.setAttribute('viewBox', [view.x, view.y, view.w, view.h].join(' ')); }
function go(to) {
  goal = to; drawTiles(to);
  cancelAnimationFrame(raf); const from = { ...view }, t0 = performance.now();
  const step = t => {
    const p = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 350)), e = 1 - Math.pow(1 - p, 3);
    show(Object.fromEntries(['x', 'y', 'w', 'h'].map(k => [k, from[k] + (to[k] - from[k]) * e])));
    if (p < 1) raf = requestAnimationFrame(step); else { goal = null; drawPins(); }
  };
  step(t0);
}
const zoneView = z => { const [a, b, c, d] = z.box, m = 40; return { x: a - m, y: b - m, w: c - a + 2 * m, h: d - b + 2 * m }; };
const around = (x, y, w) => ({ x: x - w / 2, y: y - w * .7, w, h: w * 1.4 });
const zoomBy = f => { const v = goal || view, w = clampW(v.w * f); go(box(v.x + v.w / 2, v.y + v.h / 2, w, v.h * w / v.w)); };

// A bird opens on the nearest good places when we know where the person is, otherwise on the whole UK range.
function birdView(b) {
  const L = nearFor(b); if (!L.length) return UK;
  const H = st.home, r = svg.getBoundingClientRect(), dx = Math.max(...L.map(s => Math.abs(s.x - H.x))), dy = Math.max(...L.map(s => Math.abs(s.y - H.y))), k = Math.max(2.5 * dx / (r.width || 1), 2.3 * dy / (r.height || 1)), w = Math.max(16, k * (r.width || 1));
  return w > 420 ? UK : around(H.x, H.y, Math.min(w, r.height ? Math.max(w, k * r.height / 1.4) : w));
}
function drawMap(move = true) {
  svg.querySelectorAll('.zone').forEach(p => {
    const v = st.bird && st.bird.zones[p.dataset.zone];
    p.setAttribute('class', 'zone' + (v ? ' r' + v : '') + (p.dataset.zone === st.region ? ' on' : ''));
    p.setAttribute('aria-label', Z[p.dataset.zone].name + (st.bird ? `: ${v === 2 ? 'most likely' : v ? 'scarce or local' : 'not usual'}` : ''));
  });
  // Says what each marker is, so nobody takes the ringed place, or a bird's places, for their own position.
  const any = st.bird && Object.values(st.bird.zones), you = st.home ? `<span><i class="dot me"></i>${st.home.gps ? 'Your location' : `You (${esc(st.home.name)})`}</span>` : '';
  $('key').innerHTML = st.bird ? `<b>${esc(st.bird.name)}</b>${any.includes(2) ? '<span><i style="background:var(--hot)"></i>Most likely regions</span>' : ''}${any.includes(1) ? '<span><i style="background:var(--warm)"></i>Scarce or local</span>' : ''}${placesFor(st.bird) ? '<span><i class="dot"></i>Places to look for it</span>' : ''}${you}` : st.site ? `<b>${esc(st.site.name)}</b><span><i class="dot ring"></i>Selected place</span><span><i class="dot"></i>Other places nearby</span>${you}` : st.near ? `<b>Near ${esc(st.home.name)}</b>` : st.region ? `<b>${Z[st.region].name}</b>` : '<b>Tap a region or a place</b>';
  if (!move) return drawPins();
  const S1 = st.site, seen = S1 && Math.abs(S1.x - view.x - view.w / 2) < view.w / 2 && Math.abs(S1.y - view.y - view.h / 2) < view.h / 2, wide = S1 && Math.max(6, (S1.around || 1) * 4);
  go(S1 ? around(S1.x, S1.y, seen ? Math.min(view.w, wide) : wide) : st.bird ? birdView(st.bird) : st.near ? around(st.home.x, st.home.y, st.home.gps ? 40 : 100) : st.region ? zoneView(Z[st.region]) : UK);
}
function draw(move) { $('me').hidden = !st.home && !GPS; $('region').value = st.region; $('month').value = st.month; st.bird ? drawBird(st.bird) : st.site ? drawSite(st.site) : drawList(); drawMap(move); }
// Camera view, on the website only: it needs a phone or tablet camera, which a Claude artifact page cannot open.
const CAN_POINT = 'gps' in document.documentElement.dataset && !!navigator.mediaDevices?.getUserMedia && matchMedia('(pointer:coarse)').matches;
let cameFrom = false;
async function camera() {
  if (!window.CAMERA) await new Promise(done => { const s = document.createElement('script'); s.src = 'camera/camera.js'; s.onload = s.onerror = done; document.head.append(s); });
  if (location.hash !== '#camera') return;
  if (!window.CAMERA) { $('point').textContent = 'The camera view did not load. Tap to try again'; location.hash = ''; return; }
  window.CAMERA.open({ birds, st, SC, MON, Z, inMonth, esc, pic, close: () => { if (cameFrom) history.back(); else location.hash = ''; } });
}
if (CAN_POINT) {
  const b = document.createElement('button'); b.id = 'point'; b.textContent = 'Point your camera at a tree or bush';
  b.style.cssText = 'grid-column:1/-1;min-height:48px;border:0;border-radius:8px;background:#f0752a;color:#1d1005;font-weight:700';
  b.onclick = () => { cameFrom = true; b.textContent = 'Point your camera at a tree or bush'; location.hash = 'camera'; }; document.querySelector('.find').append(b);
}

function route() {
  const h = location.hash.slice(1); if (h === 'camera' && CAN_POINT) { camera(); return; }
  if (window.CAMERA) window.CAMERA.close();
  const was = st.bird || st.site;
  if (!was) listTop = scrollY;
  st.bird = B[h] || null; st.site = h.startsWith('at-') && S[h.slice(3)] || null; draw();
  if (st.bird || st.site) scrollTo(0, innerWidth <= 820 ? $('key').parentNode.offsetTop : Math.min(scrollY, $('pane').offsetTop)); else if (was) scrollTo(0, listTop);
}
const toList = () => { if (st.bird || st.site) { st.bird = st.site = null; history.replaceState(null, '', '#birds'); } };
function pickRegion(id) { busy = true; st.region = id; st.near = false; save(); if (st.site) toList(); draw(!st.bird); }

$('region').onchange = e => pickRegion(e.target.value);
$('month').onchange = e => { st.month = +e.target.value; draw(false); };
$('q').oninput = e => { st.q = e.target.value; toList(); draw(false); };
const layers = () => $('layers').innerHTML = Object.entries(ORG).map(([k, [n, c]]) => `<button data-org="${k}" aria-pressed="${!st.off[k]}"><i style="background:${c}"></i>${n}</button>`).join('');
$('layers').onclick = e => { const b = e.target.closest('button'); if (!b) return; st.off[b.dataset.org] = !st.off[b.dataset.org]; layers(); drawPins(); $('layers').querySelector(`[data-org="${b.dataset.org}"]`).focus(); };
layers();
$('pane').addEventListener('input', e => { if (e.target.id !== 'ppc') return; ppc = +e.target.value; set = true; try { localStorage.setItem('birdfinder-cm', ppc); } catch {} setLife(st.bird); });
let grab = null;
$('pane').addEventListener('pointerdown', e => { const l = e.target.closest('.life'); if (l && e.pointerType === 'mouse') grab = { l, x: e.clientX + l.scrollLeft, y: e.clientY + l.scrollTop }; });
addEventListener('pointermove', e => { if (grab) { grab.l.scrollLeft = grab.x - e.clientX; grab.l.scrollTop = grab.y - e.clientY; } });
addEventListener('pointerup', () => { grab = null; });
$('in').onclick = () => zoomBy(.5); $('out').onclick = () => zoomBy(2);
const goHome = () => { st.near = true; st.region = st.home.zone; toList(); draw(); };
$('me').onclick = () => { if (GPS && watch === null) return locate(true); if (st.home) goHome(); };
// Choosing the map background and the weather colours
if (TILES) {
  const b = document.createElement('button'), m = document.createElement('div'); b.textContent = 'Map'; b.id = 'mapb'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'mapm'); m.id = 'mapm'; m.hidden = true;
  m.innerHTML = `<fieldset><legend>Background</legend>${Object.entries(BASES).map(([k, o]) => `<label><input type="radio" name="base" value="${k}"${k === base ? ' checked' : ''}>${o.name}</label>`).join('')}</fieldset><fieldset><legend>On the places</legend><label><input type="checkbox" id="wxon"${wx ? ' checked' : ''}>Weather</label></fieldset>`;
  $('me').after(b); $('key').parentNode.append(m); const n = document.createElement('p'), c = document.createElement('p'); n.id = 'wxnote'; n.setAttribute('aria-live', 'polite'); c.id = 'credit'; $('key').parentNode.append(n, c);
  const set = setBase = () => { svg.dataset.base = ground(); c.innerHTML = BASES[ground()].credit || ''; c.hidden = !c.innerHTML; };
  const shut = () => { m.hidden = true; b.setAttribute('aria-expanded', 'false'); };
  b.onclick = () => { m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden); if (!m.hidden) m.querySelector(':checked').focus(); };
  m.onchange = e => { if (e.target.name === 'base') base = e.target.value; else wx = e.target.checked; try { localStorage.setItem('birdfinder-map', JSON.stringify({ base, wx })); } catch {} set(); drawPins(); };
  m.onkeydown = e => { if (e.key === 'Escape') { shut(); b.focus(); } };
  document.addEventListener('pointerdown', e => { if (!m.hidden && !m.contains(e.target) && e.target !== b) shut(); }); set(); wxNote();
}
// Real position: found on load, then followed. The map moves to it only once, so it never pulls away from where the person is looking.
let watch = null, busy = false;
const say = t => { hits = []; $('hits').innerHTML = `<p>${t}</p>`; $('hits').hidden = false; };
const stopGPS = () => { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; };
function locate(asked) {
  let first = true; busy = false;
  const id = watch = navigator.geolocation.watchPosition(p => {
    if (watch !== id) return;
    const at = merc(p.coords.latitude, p.coords.longitude), old = st.home;
    if (Math.min(...sites.concat(reserves).map(s => miles(s, at))) > 40) { stopGPS(); if (asked || !st.home) say('You seem to be outside the UK. Type a UK town or postcode to open the map there.'); return; }
    st.home = { name: 'you', gps: true, m: 1, ...at, zone: zoneAt(at) };
    if (document.activeElement !== $('near')) $('near').value = HERE;
    $('me').hidden = false; save();
    const move = first && (asked || !(busy || st.bird || st.site || st.q)); first = false;
    if (move) return goHome();
    if (!old || miles(old, at) > .3) { if (st.near && !st.bird && !st.site && !st.q && document.activeElement !== $('near')) { st.region = st.home.zone; $('region').value = st.region; drawList(); } }
    drawPins();
  }, e => {
    if (watch !== id || (!first && e.code !== 1)) return;
    stopGPS(); if (!asked) return;
    if (st.home) goHome();
    say(e.code === 1 ? 'Location is blocked for this site. Allow it in your browser settings, or type your town or postcode.' : 'Your location could not be found just now. Try again, or type your town or postcode.');
  }, { enableHighAccuracy: true, maximumAge: 60000, timeout: 20000 });
}
// WGS84 latitude and longitude to map units: Helmert shift to OSGB36, then the National Grid projection (good to about 5 m).
function grid(lat, lon) {
  const R = Math.PI / 180, { sin, cos, tan, sqrt } = Math; let f = lat * R, l = lon * R;
  const a1 = 6378137, e1 = .00669437999, n1 = a1 / sqrt(1 - e1 * sin(f) ** 2), X = n1 * cos(f) * cos(l), Y = n1 * cos(f) * sin(l), H = n1 * (1 - e1) * sin(f);
  const s = 1 + 20.4894e-6, sec = R / 3600, rx = -.1502 * sec, ry = -.2470 * sec, rz = -.8421 * sec;
  const x = -446.448 + X * s - Y * rz + H * ry, y = 125.157 + X * rz + Y * s - H * rx, z = -542.060 - X * ry + Y * rx + H * s;
  const a = 6377563.396, b = 6356256.909, e2 = 1 - b * b / (a * a), p = sqrt(x * x + y * y); f = Math.atan2(z, p * (1 - e2));
  for (let i = 0; i < 6; i++) f = Math.atan2(z + e2 * a / sqrt(1 - e2 * sin(f) ** 2) * sin(f), p);
  l = Math.atan2(y, x);
  const F = .9996012717, f0 = 49 * R, n = (a - b) / (a + b), v = a * F / sqrt(1 - e2 * sin(f) ** 2), r = a * F * (1 - e2) * (1 - e2 * sin(f) ** 2) ** -1.5, h = v / r - 1, d = f - f0, g = f + f0, t = tan(f), c = cos(f), q = l + 2 * R;
  const M = b * F * ((1 + n + 1.25 * n * n + 1.25 * n ** 3) * d - (3 * n + 3 * n * n + 21 / 8 * n ** 3) * sin(d) * cos(g) + (15 / 8 * n * n + 15 / 8 * n ** 3) * sin(2 * d) * cos(2 * g) - 35 / 24 * n ** 3 * sin(3 * d) * cos(3 * g));
  const N = M - 100000 + v / 2 * sin(f) * c * q ** 2 + v / 24 * sin(f) * c ** 3 * (5 - t * t + 9 * h) * q ** 4 + v / 720 * sin(f) * c ** 5 * (61 - 58 * t * t + t ** 4) * q ** 6;
  const E = 400000 + v * c * q + v / 6 * c ** 3 * (v / r - t * t) * q ** 3 + v / 120 * c ** 5 * (5 - 18 * t * t + t ** 4 + 14 * h - 58 * t * t * h) * q ** 5;
  return { x: (E + 10000) / 1000, y: (1225000 - N) / 1000 };
}
// Your town or postcode. gaz.js (town and postcode centres) loads only when the box is first used.
let gaz = null, hits = [];
const loadGaz = () => gaz ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'gaz.js'; s.onload = ok; s.onerror = () => { gaz = null; s.remove(); no(); }; document.head.append(s); }).then(() => {
  const G = window.GAZ, P = {}, O = {};
  for (const line of G.pc.split(';')) { const [out, list] = line.split('='); let n = 0, x = 0, y = 0; for (const p of list.split(' ')) { const [d, a, b] = p.split(','); P[out + d] = [+a, +b]; x += +a; y += +b; n++; } O[out] = [x / n, y / n]; }
  const towns = G.towns.split(';').map(t => { const [name, big, x, y] = t.split('|'); return { name, big: +big, x: +x, y: +y, key: fold(name) }; });
  return { P, O, towns, sorted: [...towns].sort((a, b) => b.big - a.big), big: towns.filter(t => t.big > 1) };
});
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’.]/g, '').replace(/[-\s]+/g, ' ').trim();
const XY = ([a, b]) => fromGrid(a / 10 + 10, 1225 - b / 10);
function lookup(text, { P, O, towns, big }) {
  const c = text.toUpperCase().replace(/\s+/g, ''), m = c.match(/^([A-Z]{1,2}\d[A-Z\d]?)(\d)[A-Z]{0,2}$/), gap = text.trim().match(/^(\S+)\s+\d/);
  if (O[c] && !gap) return [{ name: c, sub: 'postcode', ...XY(O[c]) }];
  if (m && P[m[1] + m[2]]) return [{ name: m[1] + ' ' + m[2], sub: 'postcode', ...XY(P[m[1] + m[2]]) }];
  if (m && O[m[1]]) return [{ name: m[1], sub: 'postcode', ...XY(O[m[1]]) }];
  const q = fold(text); if (q.length < 2) return [];
  return towns.filter(t => t.key.startsWith(q)).sort((a, b) => (b.key === q) - (a.key === q) || b.big - a.big || a.name.localeCompare(b.name)).slice(0, 7).map(t => {
    const p = XY([t.x, t.y]); if (t.big > 2) return { name: t.name, sub: Z[zoneAt(p)].name, ...p };
    let best = null, d = 1e9; for (const o of big) { const e = Math.hypot(o.x - t.x, o.y - t.y); if (o.name !== t.name && e < d) { d = e; best = o; } }
    return { name: t.name, sub: 'near ' + best.name + (t.big > 1 ? ', ' + Z[zoneAt(p)].name : ''), ...p };
  });
}
const closeHits = () => { hits = []; $('hits').hidden = true; };
function zoneAt(p) {
  const pt = svg.createSVGPoint(); pt.x = p.x; pt.y = p.y;
  const z = [...svg.querySelectorAll('.zone')].find(e => e.isPointInFill(pt));
  return z ? z.dataset.zone : [...sites, ...reserves].reduce((a, b) => miles(a, p) < miles(b, p) ? a : b).zone; // coast just outside the simplified outline
}
function setHome(h) {
  stopGPS();
  closeHits(); st.home = { name: h.name, m: 1, x: h.x, y: h.y, zone: zoneAt(h) }; st.region = st.home.zone; st.near = true; st.q = $('q').value = ''; $('near').value = h.name;
  save(); $('near').blur(); toList(); draw();
}
async function suggest() {
  const text = $('near').value; let G;
  if (!text.trim()) { closeHits(); stopGPS(); if (st.home) { st.home = null; st.near = false; save(); draw(false); } return; }
  try { G = await loadGaz(); } catch { if ($('near').value === text) { hits = []; $('hits').innerHTML = '<p>The town list did not load. Check your connection and type again.</p>'; $('hits').hidden = false; } return; }
  if ($('near').value !== text) return;
  hits = lookup(text, G);
  $('hits').innerHTML = hits.length ? hits.map((h, i) => `<button type="button" data-hit="${i}"><b>${esc(h.name)}</b> ${esc(h.sub)}</button>`).join('') : `<p>${/^bt\d/i.test(text.trim()) ? 'Northern Ireland postcodes are not included. Type your town.' : text.trim().length < 2 ? 'Keep typing.' : 'No match. Try the nearest town, or the first part of a postcode.'}</p>`;
  $('hits').hidden = false;
}
$('near').onfocus = () => { loadGaz().catch(() => {}); $('near').select(); };
$('near').oninput = suggest;
$('near').onkeydown = async e => { if (e.key === 'Escape') closeHits(); if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); $('hits').firstElementChild.focus(); } if (e.key === 'Enter') { e.preventDefault(); if ($('near').value === HERE) return $('near').blur(); await suggest(); if (hits[0]) setHome(hits[0]); } };
$('hits').onkeydown = e => { const n = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' }[e.key]; if (n) { e.preventDefault(); (e.target[n] || $('near')).focus(); } if (e.key === 'Escape') { closeHits(); $('near').focus(); } };
$('hits').onclick = e => { const b = e.target.closest('[data-hit]'); if (b) setHome(hits[+b.dataset.hit]); };
document.addEventListener('focusin', e => { if (!e.target.closest('.near')) closeHits(); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('.near')) closeHits(); });
$('all').onclick = () => { if (st.bird) go(UK); else { pickRegion(''); go(UK); } };
$('pane').onclick = e => {
  const h = e.target.closest('[data-hab]'), s = e.target.closest('[data-spot]');
  if (!h && !s) return;
  if (h) { st.hab = h.dataset.hab; st.spot = ''; } else st.spot = st.spot === s.dataset.spot ? '' : s.dataset.spot;
  const left = document.querySelector('.tabs').scrollLeft; drawList(); document.querySelector('.tabs').scrollLeft = left;
  $('pane').querySelector(h ? `[data-hab="${st.hab}"]` : `[data-spot="${s.dataset.spot}"]`).focus({ preventScroll: true });
};
// The mouse drags the map. On a touch screen one finger scrolls the page (touch-action in the CSS), and two fingers move and zoom the map.
const hint = document.createElement('p'); hint.id = 'twohint'; hint.textContent = 'Use two fingers to move the map'; hint.setAttribute('aria-hidden', 'true'); svg.after(hint);
let hints = 3, hintOff = 0, hinted = false;
const showHint = () => { if (hinted || hints < 1) return; hinted = true; hints--; hint.classList.add('on'); clearTimeout(hintOff); hintOff = setTimeout(() => hint.classList.remove('on'), 1500); };
const hold = e => { if (e.cancelable && (e.touches.length > 1 || moved)) e.preventDefault(); };
svg.addEventListener('touchstart', hold, { passive: false }); svg.addEventListener('touchmove', hold, { passive: false });
const ptr = new Map(); let moved = false, start = null, tick = 0;
const grip = () => { const p = [...ptr.values()], n = p.length; return { n, x: p.reduce((a, q) => a + q[0], 0) / n, y: p.reduce((a, q) => a + q[1], 0) / n, d: n > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0 }; };
svg.onpointerdown = e => { if (e.pointerType === 'mouse' && e.button) return; busy = true; if (!ptr.size) moved = hinted = false; ptr.set(e.pointerId, [e.clientX, e.clientY]); start = grip(); };
addEventListener('pointermove', e => {
  if (!ptr.has(e.pointerId)) return;
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  const now = grip(), r = svg.getBoundingClientRect();
  if (e.pointerType !== 'mouse' && now.n < 2) { if (!moved && Math.hypot(now.x - start.x, now.y - start.y) > 12) showHint(); return; }
  if (now.n > 1) { hints = 0; hint.classList.remove('on'); }
  if (!moved) { if (now.n < 2 && Math.hypot(now.x - start.x, now.y - start.y) < 6) return; moved = true; cancelAnimationFrame(raf); for (const id of ptr.keys()) svg.setPointerCapture(id); }
  const k = scale(r), w = clampW(start.d > 20 && now.d > 20 ? view.w * start.d / now.d : view.w), f = w / view.w;
  const mx = view.x + view.w / 2 + (start.x - r.left - r.width / 2) * k, my = view.y + view.h / 2 + (start.y - r.top - r.height / 2) * k;
  const cx = mx - (now.x - r.left - r.width / 2) * k * f, cy = my - (now.y - r.top - r.height / 2) * k * f;
  start = now; show(box(cx, cy, w, view.h * f)); goal = null;
  tick ||= requestAnimationFrame(() => { tick = 0; drawPins(); });
});
const drop = e => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointercancel' && !ptr.size && !moved) showHint(); if (ptr.size) start = grip(); else if (moved) drawPins(); };
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
// A trackpad pinch, or the wheel with Ctrl held, zooms at the pointer. A plain wheel scrolls the page.
svg.addEventListener('wheel', e => {
  if (!e.ctrlKey) return; e.preventDefault(); cancelAnimationFrame(raf); goal = null;
  const r = svg.getBoundingClientRect(), k = scale(r), w = clampW(view.w * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * .01)), f = w / view.w;
  const px = (e.clientX - r.left - r.width / 2) * k, py = (e.clientY - r.top - r.height / 2) * k;
  show(box(view.x + view.w / 2 + px * (1 - f), view.y + view.h / 2 + py * (1 - f), w, view.h * f)); tick ||= requestAnimationFrame(() => { tick = 0; drawPins(); });
}, { passive: false });
const tap = t => { const p = t.closest('[data-site]'), z = t.closest('[data-zone]'); if (p) location.hash = 'at-' + p.dataset.site; else if (z) pickRegion(st.region === z.dataset.zone && !st.bird ? '' : z.dataset.zone); };
svg.onclick = e => { if (!moved) tap(e.target); };
svg.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(e.target); } };
addEventListener('hashchange', route);
const mapSize = new ResizeObserver(drawPins); mapSize.observe(svg);
route();
if (GPS) locate(false);
}
