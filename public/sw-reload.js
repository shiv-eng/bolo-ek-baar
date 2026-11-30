// Loaded by the service worker. When a new version becomes active, reload every page that is still
// showing an older copy, so nobody keeps an old screen after a release. Unfinished entries are kept
// as drafts when the page unloads.
//
// The reload is not passed to event.waitUntil(): the reloaded page needs this worker to answer its
// requests, and the worker answers only once activation has finished, so waiting would deadlock.
self.addEventListener('activate', () => {
  setTimeout(() => {
    self.clients
      .matchAll({ type: 'window' })
      .then((pages) => pages.forEach((p) => p.navigate(p.url).catch(() => undefined)));
  }, 0);
});
