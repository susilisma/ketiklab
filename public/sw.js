// KetikLab service worker — offline app shell + data caching.
// VERSION and ASSETS are stamped per build by the sw-version plugin in
// vite.config.ts: activate drops every other cache, and that is the only way an
// entry stored under old rules ever goes away.
const VERSION = "kl-v2";
// the hashed bundle files of this build, filled in at build time
const ASSETS = [];
// The language landing pages are shells too (they carry <base href="/"> and load the
// same bundle), so they are precached: served the root shell instead, /zh/ resolved
// the bundle's relative asset URLs under /zh/assets/ and the app never mounted.
// "./index.html" alone: the shell is read back by that key, so a "./" entry was only a third download of the same document
const CORE = ["./index.html", "./zh/", "./id/", "./en/", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./maskable-512.png"];
// the content the app fetches at start-up: without it an offline shell shows no words.
// zh-pinyin.json is not here: about 215 kB (2026-12-24) that only Chinese practice reads, and the fetch handler
// stores it the first time a Chinese learner actually needs it.
const DATA_CORE = ["./data/words.json", "./data/readings.json", "./data/manifest.json"];
// The worker's scope covers the whole origin, but only the app's own document may
// become the offline shell — never /ops/, sitemap.xml or a JSON file opened in a tab.
const SHELL = new URL("./", self.location).pathname;
// how long a navigation waits on the network before a cached copy of the page answers instead
const NAV_TIMEOUT_MS = 4000;

// Error and redirect responses are never stored: with cache-first assets a cached
// 404/503 would blank the site until the next code deploy.
// Returns the put, so a fetch handler can hand it to e.waitUntil: a background refresh
// that outlived the response used to be cut off with the worker on a slow network.
const store = (key, res) => {
  // ok covers 206 too: a partial response stored whole would be served as the file
  if (res.status !== 200) return Promise.resolve();
  const copy = res.clone();
  return caches.open(VERSION).then((c) => c.put(key, copy)).catch(() => {});
};

self.addEventListener("install", (e) => {
  // "reload": the shell must come from the network, not from an HTTP cache that
  // may still hold the previous deploy's index.html (and its asset names).
  // The hashed bundle files are immutable, so the copy the page just downloaded is
  // the right one: fetched with "reload" too, every first visit and every deploy
  // downloaded the JS and CSS a second time.
  const fresh = (u) => new Request(u, { cache: "reload" });
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE.map(fresh).concat(ASSETS))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // the page that installed this worker was still served by the previous one,
    // so the content JSON it fetched went into the previous cache; carry it over
    // before that cache goes, or the next offline open has a shell with no words
    // (the bundle files of this build are precached above; older ones are not kept)
    const mine = await caches.open(VERSION);
    const keys = await caches.keys();
    for (const k of keys) {
      if (k === VERSION) continue;
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        // the content JSON, and the generated pages read while online (/zh/lib/en-core/,
        // /id/readings/ …): a deploy used to drop them, so a page read yesterday failed offline
        const path = new URL(req.url).pathname;
        if (!path.includes("/data/") && !/^\/(zh|id|en)\/./.test(path)) continue;
        if (await mine.match(req)) continue;
        const res = await old.match(req);
        if (res) await mine.put(req, res);
      }
      await caches.delete(k);
    }
    // a first visit fetched the content JSON before any worker was in charge, so nothing
    // carried it over: an offline reopen then had the shell and "content failed to load".
    // Fetch what the app needs at start-up now, best effort, if it is not cached yet.
    for (const u of DATA_CORE) {
      if (await mine.match(u)) continue;
      // bounded: the page this worker just took over queues every fetch until activate
      // settles, so a stalled download here must not hold the app for minutes
      // ...and revalidated at the server like every other data fetch (see the SWR branch below):
      // the default mode answered from the HTTP cache for ten minutes after a deploy, so a worker
      // activating in that window could store the old words.json as the fresh copy
      try { const res = await fetch(u, { cache: "no-cache", signal: AbortSignal.timeout(8000) }); if (res.ok) await mine.put(u, res); } catch { /* offline already: the next online open fills it */ }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // SPA navigations: network-first, fall back to cached shell offline. The
  // language landing pages load the same bundle, so they are shells too.
  if (req.mode === "navigate") {
    const isShell = url.pathname === SHELL || url.pathname === SHELL + "index.html";
    const landing = url.pathname.match(/^\/(zh|id|en)\/(index\.html)?$/);
    // "no-cache": a shell is revalidated with the server rather than taken from the HTTP
    // cache, which for ten minutes after a deploy still holds the previous HTML — and
    // that HTML names bundle files this worker's activate has just dropped
    // a generated page (/zh/lib/en-core/, /id/readings/ …) is a plain document: kept
    // once seen, so a page read online opens offline instead of failing to load
    const generated = !isShell && !landing && /^\/(zh|id|en)\//.test(url.pathname);
    // a generated page is revalidated the same way, or for the max-age window after a deploy
    // the HTTP cache answered with the previous version and that copy was stored below as
    // the current one. Only in its slash form: the bare /zh/lib/en-core is a 301 on GitHub
    // Pages, and a redirected no-cache Request cannot answer a navigation (net::ERR_FAILED)
    const shellReq = isShell || landing || (generated && url.pathname.endsWith("/")) ? new Request(req.url, { cache: "no-cache", credentials: "same-origin" }) : req;
    // a landing page is cached under its bare path: stored under the full URL, a visit
    // with ?utm_source=… never served the plain /id/ offline, and each query made a copy
    const landingKey = landing ? `./${landing[1]}/` : null;
    // keyed by path like a landing page: stored under the full URL, a page opened from a
    // shared link with ?utm_… never served its plain address offline, and each query made a copy
    const pageKey = landingKey || (generated ? url.pathname : null);
    // GitHub Pages answers /zh or /zh/lib/en-core with a redirect to the slash form; offline,
    // the same redirect comes from here when the slash form is cached (the bare form never is)
    const slashForm = !url.pathname.endsWith("/") && /^\/(zh|id|en)(\/|$)/.test(url.pathname) ? url.pathname + "/" : null;
    // a landing page never visited before this worker installed: send the browser to the
    // root shell in that language rather than serving it under /zh/, where it cannot mount
    // a generated page never opened is sent the same way, in its language, instead of
    // resolving to nothing and leaving the browser's own error page
    // …and to what it was about: /xx/readings/ opens Reading and /xx/lib/<id>/ that list, the
    // entry URLs the pages' own buttons use, instead of the last list practised with no word why
    const target = /^\/(?:zh|id|en)\/(?:(readings)|lib\/([^/]+))\/?$/.exec(url.pathname);
    // the topic pages list one learning language each (/zh/ Indonesian words, /id/ and /en/
    // Chinese), so their redirect names it and the topic words, as the pages' own button does
    const extra = !target ? "" : target[1] ? "&view=articles" : target[2] !== "trio" ? `&lib=${encodeURIComponent(target[2])}` : `&learn=${url.pathname.startsWith("/zh/") ? "id" : "zh"}&lib=trio`;
    // a list is named only when its data is in the cache: ?lib= wins over the saved list, so an
    // uncached one left an offline learner on a load-error banner instead of the list they had
    const toShell = async () => {
      // the channel entry pages (/xhs/, /ig/: the addresses printed in posts) are not precached and
      // not generated-page keys, so offline they resolved to nothing and the browser showed its own
      // error page; they are sent where their own meta refresh sends a visitor (build-seo-pages.py CHANNELS)
      const channel = /^\/(xhs|ig)\/?$/.exec(url.pathname);
      if (channel) return Response.redirect(new URL(channel[1] === "xhs" ? "./?ui=zh&learn=id&from=xhs" : "./?ui=id&learn=zh&step=pinyin&from=ig", self.location).href, 302);
      if (!(landing || generated)) return undefined;
      // the topic words live in words.json
      const lib = target && target[2] ? (target[2] === "trio" ? "words" : target[2]) : null;
      const x = lib && !(await caches.match(`./data/${lib}.json`)) ? "" : extra;
      return Response.redirect(new URL(`./?ui=${url.pathname.slice(1, 3)}${x}`, self.location).href, 302);
    };
    const offline = () => (isShell ? caches.match("./index.html") : caches.match(pageKey || req).then((hit) => hit
      || (slashForm ? caches.match(slashForm).then((slashHit) => slashHit ? Response.redirect(new URL(slashForm + url.search, self.location).href, 301) : toShell()) : toShell())));
    // only a real copy of this very page stands in for a slow or failing network: never the redirect above
    const cached = () => caches.match(isShell ? "./index.html" : pageKey || req);
    const net = fetch(shellReq);
    e.waitUntil(net.then((res) => (isShell ? store("./index.html", res) : pageKey ? store(pageKey, res) : undefined)).catch(() => {}));
    // on lie-fi (a connection that never answers) the navigation waited forever with the shell in the cache,
    // and a host's 5xx page, or a 404 for the shell or a landing page, was shown instead of the cached copy
    e.respondWith((async () => {
      let timer;
      const slow = new Promise((r) => { timer = setTimeout(() => r(null), NAV_TIMEOUT_MS); });
      try {
        const res = await Promise.race([net, slow]);
        if (!res) return (await cached()) || (await net);
        if (res.status >= 500 || (res.status === 404 && (isShell || landing))) return (await cached()) || res;
        return res;
      } catch { return offline(); } finally { clearTimeout(timer); }
    })());
    return;
  }
  // Hashed build assets are immutable: cache-first
  if (url.pathname.includes("/assets/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      e.waitUntil(store(req, res));
      return res;
    })));
    return;
  }
  // a cache-busting query wants the network copy; caching each would store a fresh ~1MB words.json
  if (url.pathname.includes("/data/") && url.search) return;
  // Content JSON: stale-while-revalidate (instant + refreshes in background)
  if (url.pathname.includes("/data/")) {
    e.respondWith(caches.match(req).then((hit) => {
      // revalidated at the server, not the HTTP cache: GitHub Pages serves the data with
      // max-age=600, so for ten minutes after a deploy the default mode answered from the
      // HTTP cache and stored the old words.json back over itself — a new word showed only
      // on the third visit. With no-cache a 304 still costs no transfer.
      const net = fetch(new Request(req, { cache: "no-cache" }));
      // the event is still open here (the response is pending), so the refresh can be
      // registered now; once the cached copy has been returned the worker may be stopped
      // before the network answers, and an unregistered put with it
      e.waitUntil(net.then((res) => store(req, res)).catch(() => {}));
      return hit || net.catch(() => hit);
    }));
    return;
  }
  // Everything else: network, fall back to cache
  e.respondWith(fetch(req).then((res) => {
    e.waitUntil(store(req, res));
    return res;
  }).catch(() => caches.match(req)));
});
