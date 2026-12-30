// Makes the game installable as a web app. It caches nothing on purpose: the ?v= tags in index.html and the
// modules already decide what is fresh, and a cache here would keep serving old code after an update.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
