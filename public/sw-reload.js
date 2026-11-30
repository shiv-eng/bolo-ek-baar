// Loaded by the service worker. When a new version replaces an older one, reload every page that is
// still showing the older copy, so nobody keeps an old screen after a release. Unfinished entries are
// kept as drafts when the page unloads. On a first visit there is no older copy, so nothing is reloaded.
let replacesOlderVersion = false;
self.addEventListener('install', () => {
  replacesOlderVersion = !!self.registration.active;
});

// The reload is not passed to event.waitUntil(): the reloaded page needs this worker to answer its
// requests, and the worker answers only once activation has finished, so waiting would deadlock.
self.addEventListener('activate', () => {
  if (!replacesOlderVersion) return;
  setTimeout(() => {
    self.clients
      .matchAll({ type: 'window' })
      .then((pages) => pages.forEach((p) => p.navigate(p.url).catch(() => undefined)));
  }, 0);
});
