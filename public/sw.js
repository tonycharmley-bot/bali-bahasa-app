/* Kawani service worker.
   Lets Android/Chrome offer "Install app". It deliberately does NOT cache the app,
   so every launch loads your latest deploy (no stale or half-updated versions).
   Progress lives in the browser's storage, not here.
   Exception: recorded audio clips (/audio/…mp3) are kept once played, so they work offline.
   A clip's file name comes from its text, so a cached clip never goes out of date. */
const AUDIO_CACHE = "kawani-audio-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Remove anything an older service worker may have cached.
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== AUDIO_CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// Always go to the network. If offline, show a simple message instead of a browser error page.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === "GET" && url.origin === self.location.origin && /^\/audio\/(female|male)\/[a-z0-9]+\.mp3$/.test(url.pathname)) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        let full = await cache.match(url.pathname);
        if (!full) {
          const res = await fetch(url.pathname); // whole file, no Range, so it can be cached
          if (!res.ok) return res;
          await cache.put(url.pathname, res.clone());
          full = res;
        }
        // Safari asks for audio in byte ranges and needs a proper 206 reply.
        const range = event.request.headers.get("range");
        if (!range) return full;
        const buf = await full.arrayBuffer();
        const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
        const start = m[1] ? Number(m[1]) : 0;
        const end = m[2] ? Math.min(Number(m[2]), buf.byteLength - 1) : buf.byteLength - 1;
        return new Response(buf.slice(start, end + 1), {
          status: 206,
          headers: { "Content-Type": "audio/mpeg", "Content-Range": `bytes ${start}-${end}/${buf.byteLength}`, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes" }
        });
      }).catch(() => fetch(event.request))
    );
    return;
  }
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#0b1220;color:#e2e8f0;padding:32px;text-align:center"><h2>You\'re offline</h2><p>Kawani needs internet to load. Your progress is safe — try again when you\'re connected.</p></body>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        )
    )
  );
});
