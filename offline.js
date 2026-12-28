// Lets the visitor save the whole site in their browser, so it opens with no signal. Nothing is downloaded until they ask.
if ('serviceWorker' in navigator && 'caches' in window && document.getElementById('mapm')) {
  const SW = navigator.serviceWorker, CACHE = 'birdfinder', NOTE = 'birdfinder-offline', MB = n => Math.max(1, Math.round(n / 1e6));
  const memo = { get: () => { try { return localStorage.getItem(NOTE); } catch { return null; } }, set: v => { try { v ? localStorage.setItem(NOTE, v) : localStorage.removeItem(NOTE); } catch {} } };
  const SIZE = document.documentElement.dataset.size;
  const card = document.createElement('section'); card.id = 'offline'; card.hidden = true; card.setAttribute('aria-label', 'Offline use'); card.setAttribute('aria-live', 'polite'); document.body.append(card);
  const box = document.createElement('fieldset'); document.getElementById('mapm').append(box);
  let saved = false, busy = false;

  function say(title, text, buttons) {
    card.innerHTML = '<h2></h2><p></p><div></div>'; card.children[0].textContent = title; card.children[1].textContent = text;
    for (const [name, act] of buttons) { const b = document.createElement('button'); b.textContent = name; b.onclick = act; card.children[2].append(b); }
    card.hidden = false;
  }
  const hide = () => { card.hidden = true; };
  const ask = () => say('Use Bird Finder without a signal?', `Save it on this device, about ${SIZE} MB. The birds, places, simple map and camera view then work offline. Weather, detailed maps and photos of places still need a connection.`,
    [['Save for offline', save], ['Not now', () => { memo.set('no'); hide(); }]]);
  function menu() {
    box.innerHTML = '<legend>Without a signal</legend><button type="button"></button>'; const b = box.lastChild; b.disabled = busy;
    b.textContent = busy ? 'Saving…' : saved ? 'Remove the saved copy' : `Save for offline (${SIZE} MB)`; b.onclick = saved ? remove : save;
  }
  async function save() {
    if (busy) return; busy = true; menu();
    say('Saving Bird Finder', 'Starting. Keep this page open.', []);
    const bar = document.createElement('progress'); bar.max = 1; bar.value = 0; bar.setAttribute('aria-label', 'Download progress'); card.children[1].after(bar);
    let stop = false;
    try {
      const list = await (await fetch('offline.json', { cache: 'no-store' })).json(), c = await caches.open(CACHE), todo = Object.entries(list), all = todo.reduce((a, [, o]) => a + o[0], 0); let done = 0;
      const next = async () => { for (let o; !stop && (o = todo.pop());) {
        const [f, [size, sum]] = o, key = new URL(f + '?h=' + encodeURIComponent(sum), document.baseURI).href;
        if (!await c.match(key, { ignoreVary: true })) { const r = await fetch(key, { integrity: 'sha256-' + sum }); if (!r.ok) throw new Error(f + ' ' + r.status); await c.put(key, r); }
        if (stop) return; done += size; bar.value = done / all; card.children[1].textContent = `${Math.round(done / 1e6)} of ${MB(all)} MB. Keep this page open.`;
      } };
      await Promise.all([next(), next(), next(), next()]);
      const reg = await SW.register('sw.js', { updateViaCache: 'none' }); await SW.ready; watch(reg); navigator.storage?.persist?.().catch(() => {});
      saved = true; memo.set(''); say('Saved for offline', 'Bird Finder now opens without a connection, at the same address. It updates itself when you are back online.', [['OK', hide]]);
    } catch (e) {
      stop = true;
      const full = e?.name === 'QuotaExceededError';
      say(full ? 'Not enough space' : 'The download stopped', full ? `This device needs about ${SIZE} MB free.` : 'Check your connection and try again. It carries on from where it got to.', [['Try again', save], ['Not now', () => { memo.set('no'); hide(); }]]);
    } finally { busy = false; menu(); }
  }
  async function remove() {
    const reg = await SW.getRegistration(); if (reg) await reg.unregister(); await caches.delete(CACHE);
    saved = false; memo.set('no'); menu(); say('Saved copy removed', 'Bird Finder now needs a connection to open. You can save it again from the Map button.', [['OK', hide]]);
  }
  function watch(reg) {
    reg.addEventListener('updatefound', () => { const w = reg.installing, old = SW.controller; if (w && old) w.addEventListener('statechange', () => { if (w.state === 'activated') say('Bird Finder has been updated', 'Reload to see the new version.', [['Reload', () => location.reload()], ['Later', hide]]); }); });
  }
  menu();
  SW.getRegistration().then(reg => {
    saved = !!reg?.active; menu();
    if (saved) { watch(reg); if (navigator.onLine) reg.update().catch(() => {}); addEventListener('online', () => reg.update().catch(() => {})); }
    else if (memo.get() !== 'no' && navigator.onLine) setTimeout(() => { if (!busy && location.hash !== '#camera') ask(); }, 1500);
  });
}
