self.addEventListener('install', (e) => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => e.respondWith(fetch(e.request)));
self.addEventListener('notificationclick', (e) => {
e.notification.close();
const url = (e.notification.data && e.notification.data.url) || '/';
e.waitUntil(
self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
for (const c of clients) {
if ('focus' in c) {
c.navigate(url);
return c.focus();
}
}
return self.clients.openWindow ? self.clients.openWindow(url) : undefined;
})
);
});

