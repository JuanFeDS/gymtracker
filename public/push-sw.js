self.addEventListener('push', (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || 'Root', {
      body: data.body || '',
      icon: 'icons/pwa-192.png',
      badge: 'icons/pwa-192.png',
      tag: data.tag || 'root',
      renotify: true,
      data: { url: data.url || './' }
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data.url, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url.startsWith(self.registration.scope));
      if (!open) return self.clients.openWindow(target);
      return open.focus().then((client) => client.navigate(target)).catch(() => self.clients.openWindow(target));
    })
  );
});
