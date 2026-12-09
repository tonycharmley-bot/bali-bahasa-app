/* Bali Bahasa service worker.
   Lets Android/Chrome offer "Install app". It deliberately does NOT cache the app,
   so every launch loads your latest deploy (no stale or half-updated versions).
   Progress lives in the browser's storage, not here. */

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Remove anything an older service worker may have cached.
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

// Always go to the network. If offline, show a simple message instead of a browser error page.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(
          '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="font-family:system-ui;background:#0b1220;color:#e2e8f0;padding:32px;text-align:center"><h2>You\'re offline</h2><p>Bali Bahasa needs internet to load. Your progress is safe — try again when you\'re connected.</p></body>',
          { headers: { "Content-Type": "text/html; charset=utf-8" } }
        )
    )
  );
});
