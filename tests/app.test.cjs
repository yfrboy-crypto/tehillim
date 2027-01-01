// Browser checks for the Tehillim player. Uses stand-in text and a stand-in voice,
// so no request is made to the text service and nothing is spoken aloud.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
// The service worker that existing visitors already have installed.
const OLD_WORKER = `const CACHE='tehillim-shell-v3';
const FILES=['./','./index.html','./manifest.webmanifest','./icons/icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(u.origin===location.origin){e.respondWith(caches.match(e.request).then(cached=>cached||fetch(e.request).then(r=>{const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));return r}).catch(()=>caches.match('./index.html'))));}});`;

function serve(overrides = {}) {
  const server = http.createServer((req, res) => {
    let name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (name === '/') name = '/index.html';
    if (overrides[name] !== undefined) {
      res.writeHead(200, { 'content-type': TYPES[path.extname(name)] });
      return res.end(overrides[name]);
    }
    const file = path.join(ROOT, name);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(name)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ server, url: 'http://127.0.0.1:' + server.address().port + '/' })));
}

// Every chapter has three verses, "C<chapter> V<verse>". Speaking takes window.speakMs.
function standIns() {
  const realFetch = window.fetch.bind(window);
  window.fetch = (url, options) => {
    const match = String(url).match(/Psalms\.(\d+)/);
    if (!match) return realFetch(url, options);
    const text = [1, 2, 3].map(v => 'C' + match[1] + ' V' + v);
    return Promise.resolve(new Response(JSON.stringify({ versions: [{ language: 'en', text }, { language: 'he', text }] })));
  };
  window.spoken = [];
  window.speakMs = 30;
  window.overlaps = 0;
  let current = null;
  Object.defineProperty(window, 'speechSynthesis', { value: {
    getVoices: () => [], pause() {}, resume() {},
    speak(u) {
      if (current) window.overlaps++;
      window.spoken.push(u.text);
      const timer = setTimeout(() => { current = null; u.onend(); }, window.speakMs);
      current = { u, timer };
      u.onstart();
    },
    cancel() { if (current) { const { u, timer } = current; current = null; clearTimeout(timer); setTimeout(() => u.onerror(), 0); } }
  } });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
}

const shown = page => page.evaluate(() => ({
  now: document.querySelector('#title').textContent + ' ' + document.querySelector('#now').textContent,
  verse: document.querySelector(document.querySelector('#language').value === 'he' ? '#verseHeb' : '#verseEn').textContent
}));
const saved = (queue, qIndex = 0, verseIndex = 0) => JSON.stringify({ queue, qIndex, verseIndex, language: 'en', speed: 1, extraPause: 0 });

async function waitForCache(page, name) {
  const end = Date.now() + 15000;
  while (await page.evaluate(async () => (await caches.keys()).join()) !== name) {
    assert.ok(Date.now() < end, 'the worker for ' + name + ' was not installed in time');
    await page.waitForTimeout(200);
  }
}

const checks = {
  async 'shared link opens that chapter for a new visitor'(open) {
    const page = await open('?chapter=100');
    await page.waitForTimeout(300);
    const s = await shown(page);
    assert.match(s.now, /^Kapitel 100 /);
    assert.ok(await page.locator('.pasuk').first().isVisible(), 'the chapter itself is on screen');
    assert.equal(s.verse, 'C100 V1');
  },
  async 'shared link opens that chapter and keeps the saved queue'(open) {
    const page = await open('?chapter=100', saved([1, 2, 3], 1, 2));
    await page.waitForTimeout(300);
    assert.match((await shown(page)).now, /^Kapitel 100 /);
    assert.deepEqual(await page.evaluate(() => queue), [1, 2, 100, 3], 'the linked chapter is placed next, and nothing is lost');
    assert.equal(new URL(page.url()).search, '', 'refreshing does not jump back to the link');
  },
  async 'returning visitor sees the saved verse, not "Loading…"'(open) {
    const page = await open('', saved([5, 6], 1, 1));
    await page.waitForTimeout(300);
    assert.equal((await shown(page)).verse, 'C6 V2');
  },
  async 'Next moves to the next chapter and stops at the end of the queue'(open) {
    const page = await open('#player', saved([5, 6]));
    await page.waitForTimeout(200);
    const seen = [];
    for (let i = 0; i < 8; i++) {
      await page.click('#next');
      await page.waitForTimeout(50);
      seen.push((await shown(page)).verse);
    }
    assert.deepEqual(seen, ['C5 V2', 'C5 V3', 'C6 V1', 'C6 V2', 'C6 V3', 'C6 V3', 'C6 V3', 'C6 V3']);
  },
  async 'the whole queue is read once, in order'(open) {
    const page = await open('#mytehillim', saved([5, 6]));
    await page.click('#playQueue');
    await page.waitForFunction(() => document.querySelector('#message').textContent === 'Queue complete.', null, { timeout: 8000 });
    assert.deepEqual(await page.evaluate(() => spoken), ['C5 V1', 'C5 V2', 'C5 V3', 'C6 V1', 'C6 V2', 'C6 V3']);
  },
  async 'pressing Play queue twice does not start two readers'(open) {
    const page = await open('#mytehillim', saved([5, 6]));
    await page.evaluate(() => { speakMs = 400; });
    await page.click('#playQueue');
    await page.waitForTimeout(60);
    await page.evaluate(() => { location.hash = 'mytehillim'; });
    await page.click('#playQueue');
    await page.waitForFunction(() => document.querySelector('#message').textContent === 'Queue complete.', null, { timeout: 9000 });
    assert.deepEqual(await page.evaluate(() => spoken), ['C5 V1', 'C5 V1', 'C5 V2', 'C5 V3', 'C6 V1', 'C6 V2', 'C6 V3']);
    assert.equal(await page.evaluate(() => overlaps), 0, 'verses never overlap');
  },
  async 'Next works during the silent gap between verses'(open) {
    const page = await open('#mytehillim', saved([5]));
    await page.evaluate(() => { document.querySelector('#extraPause').value = '1'; });
    await page.click('#playQueue');
    await page.waitForTimeout(300);
    await page.click('#next');
    await page.waitForTimeout(450);
    assert.deepEqual(await page.evaluate(() => spoken), ['C5 V1', 'C5 V2'], 'the next verse starts right away');
    await page.waitForTimeout(1500);
    assert.deepEqual(await page.evaluate(() => spoken), ['C5 V1', 'C5 V2', 'C5 V3'], 'and no verse is skipped');
  },
  async 'removing an earlier chapter keeps the current one'(open) {
    const page = await open('#mytehillim', saved([5, 6, 7], 1));
    await page.locator('#queue .qchip button').first().click();
    assert.equal(await page.evaluate(() => currentChapter()), 6);
  },
  async 'tapping a kapitel opens the whole chapter, ready to play'(open) {
    const page = await open('#library');
    await page.click('[aria-label="Kapitel 42"]');
    await page.waitForSelector('.pasuk');
    assert.deepEqual(await page.locator('.pasuk .words').allTextContents(), ['C42 V1', 'C42 V2', 'C42 V3']);
    assert.ok(await page.locator('#playPause').isVisible(), 'the play button is on the same screen');
    assert.ok(!await page.locator('#chapterGrid').isVisible());
  },
  async 'looking around does not fill the list, but a kapitel that was played stays'(open) {
    const page = await open('', saved([1, 2, 3], 1));
    const list = async numbers => { for (const n of numbers) await page.evaluate(x => openChapter(x), n); return page.evaluate(() => [...queue, currentChapter()]); };
    assert.deepEqual(await list([50, 60, 70]), [1, 2, 70, 3, 70]);
    assert.deepEqual(await list([3]), [1, 2, 3, 3]);
    await list([50]);
    await page.click('#playPause');
    await page.waitForFunction(() => spoken.length > 0);
    assert.deepEqual(await list([60]), [1, 2, 3, 50, 60, 60]);
  },
  async 'the highlight follows the pasuk being read, and tapping a pasuk moves to it'(open) {
    const page = await open('#player', saved([5]));
    await page.evaluate(() => { speakMs = 500; });
    const marked = () => page.locator('.pasuk[aria-current]').allTextContents();
    await page.locator('.pasuk').nth(2).click();
    assert.deepEqual(await marked(), ['C5 V33']);
    assert.deepEqual(await page.evaluate(() => spoken), [], 'tapping does not start the voice by itself');
    await page.locator('.pasuk').nth(0).click();
    await page.click('#playPause');
    await page.waitForFunction(() => spoken.length === 2);
    assert.deepEqual(await marked(), ['C5 V22']);
    await page.locator('.pasuk').nth(0).click();
    await page.waitForFunction(() => spoken.length === 3);
    assert.deepEqual(await page.evaluate(() => spoken), ['C5 V1', 'C5 V2', 'C5 V1']);
    assert.equal(await page.evaluate(() => overlaps), 0);
  },
  async 'the page and one-pasuk views show the same pasuk, and the choice is remembered'(open) {
    const page = await open('#player', saved([5], 0, 1));
    await page.click('#view');
    assert.equal(await page.locator('#verseEn').innerText(), 'C5 V2');
    assert.ok(!await page.locator('.pasuk').first().isVisible());
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#verseEn').textContent === 'C5 V2');
    assert.ok(await page.locator('#onePasuk').isVisible());
  },
  async 'several kapitlach can be picked and added in order'(open) {
    const page = await open('#library', saved([5]));
    await page.click('#pickSeveral');
    for (const n of [30, 2, 90, 30]) await page.click(`[aria-label="Kapitel ${n}"]`);
    await page.click('#addSelected');
    assert.deepEqual(await page.evaluate(() => queue), [5, 2, 90]);
    await page.locator('#queue').waitFor({ state: 'visible', timeout: 3000 });
  },
  async 'all 150 kapitlach are there, and the number search works'(open) {
    const page = await open('#library');
    assert.deepEqual(await page.locator('.chapter').allTextContents(), Array.from({ length: 150 }, (_, i) => String(i + 1)));
    await page.fill('#chapterSearch', '15');
    assert.deepEqual(await page.locator('.chapter:visible').allTextContents(), ['15', '150']);
    await page.fill('#chapterSearch', '999');
    assert.ok(await page.locator('#noChapter').isVisible());
  },
  async 'the computer voice is clearly labelled'(open) {
    const page = await open('#player', saved([5]));
    await page.click('#settings');
    assert.match(await page.locator('#sheet .voice').innerText(), /computer voice/);
  },
  async 'the phone\'s Back button moves between screens'(open) {
    const page = await open('#home');
    await page.click('.tabs a[href="#library"]');
    await page.click('[aria-label="Kapitel 7"]');
    await page.goBack();
    assert.ok(await page.locator('#chapterGrid').isVisible());
  },
  async 'the pasuk being read stays clear of the controls on small, large-text and sideways phones'(open) {
    const page = await open('#player', saved([5]));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { chapterData['5_en'] = Array.from({ length: 40 }, (_, i) => 'word '.repeat(4 + i % 9 * 3)); renderCurrent(); });
    for (const [width, height, size] of [[390, 844, 28], [320, 568, 42], [844, 390, 28]]) {
      await page.setViewportSize({ width, height });
      const hidden = await page.evaluate(size => {
        setTextSize(size);
        const bad = [];
        for (verseIndex = 0; verseIndex < 40; verseIndex++) {
          say('Reading'); renderCurrent();
          const pasuk = document.querySelector('.pasuk[aria-current]').getBoundingClientRect();
          const top = document.querySelector('.bar').getBoundingClientRect().bottom, bottom = document.querySelector('.dock').getBoundingClientRect().top;
          const fits = pasuk.height <= bottom - top - 12;
          if (pasuk.top < top - 1 || (fits && pasuk.bottom > bottom + 1)) bad.push(verseIndex + 1);
        }
        verseIndex = 0;
        return bad;
      }, size);
      assert.deepEqual(hidden, [], width + 'x' + height);
    }
  },
  async 'nothing runs off the side of a small phone'(open) {
    const page = await open('', saved([5, 119]));
    await page.setViewportSize({ width: 320, height: 568 });
    for (const screen of ['home', 'library', 'mytehillim', 'player']) {
      await page.evaluate(name => { location.hash = name; }, screen);
      await page.waitForTimeout(60);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), screen);
    }
  }
};

(async () => {
  const browser = await chromium.launch();
  const failures = [];
  const { server, url } = await serve();
  const report = (name, error) => {
    console.log((error ? 'FAIL: ' : 'PASS: ') + name + (error ? '\n      ' + String(error.message).split('\n').slice(0, 12).join('\n      ') : ''));
    if (error) failures.push(name);
  };
  const run = async (name, check) => { try { await check(); report(name); } catch (error) { report(name, error); } };

  await Promise.all(Object.entries(checks).map(([name, check]) => run(name, async () => {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const errors = [];
    try {
      await context.addInitScript(standIns);
      await check(async (query, state) => {
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        if (state) await page.addInitScript(value => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; localStorage.setItem('tehillim_v2_state', value); } }, state);
        await page.goto(url + query);
        return page;
      });
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  })));

  await run('returning visitors get a new version after one reload, and it still opens offline', async () => {
    const files = { '/sw.js': OLD_WORKER, '/index.html': `<!doctype html><title>old</title><script>navigator.serviceWorker.register('./sw.js')</script>` };
    const site = await serve(files);
    const context = await browser.newContext();
    try {
      await context.addInitScript(standIns);
      const page = await context.newPage();
      await page.goto(site.url);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await waitForCache(page, 'tehillim-shell-v3');
      await page.reload();
      delete files['/sw.js'];
      delete files['/index.html'];
      await page.reload();
      // Browsers look for an updated worker shortly after the page has loaded.
      await waitForCache(page, 'tehillim-shell-v5');
      await page.reload();
      assert.match(await page.title(), /Tehillim/);
      await page.evaluate(() => navigator.serviceWorker.ready);
      // A later update must show on the very next visit.
      files['/index.html'] = '<!doctype html><title>newer</title>';
      await page.reload();
      assert.equal(await page.title(), 'newer');
      delete files['/index.html'];
      await page.reload();
      await page.waitForTimeout(300);
      site.server.closeAllConnections();
      await new Promise(resolve => site.server.close(resolve));
      await page.goto(site.url + '?chapter=23');
      assert.match(await page.title(), /Tehillim/, 'opens offline');
    } finally { await context.close(); site.server.close(() => {}); }
  });

  await browser.close();
  server.closeAllConnections();
  server.close();
  if (failures.length) { console.error(failures.length + ' check(s) failed'); process.exit(1); }
  console.log('All Tehillim browser checks passed.');
})().catch(error => { console.error(error); process.exit(1); });
