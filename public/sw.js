const CACHE_NAME = 'mimkat-admin-runtime-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;

  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match('/').then((response) => response || Response.error()),
    ),
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload;
  const rawData = event.data.text();
  try {
    payload = JSON.parse(rawData);
  } catch {
    payload = { notification: { body: rawData } };
  }

  const notification = payload.notification || {};
  const data = payload.data || {};
  const isIncomingCall = data.type === 'chat_call';
  const title = notification.title || data.title || 'Mimkat Admin';
  const options = {
    body: notification.body || data.body || '',
    icon: '/images/icon-192.png',
    badge: '/images/icon-192.png',
    data: {
      url: data.url || '/',
      type: data.type || 'notification',
      conversationId: data.conversationId || null,
    },
    ...(isIncomingCall
      ? {
          tag: data.conversationId ? `chat-call-${data.conversationId}` : 'chat-call',
          renotify: true,
          requireInteraction: true,
          vibrate: [200, 100, 200, 100, 200],
        }
      : {}),
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const visibleClients = clients.filter((client) => client.visibilityState === 'visible');
      const targetClient = visibleClients.find((client) => client.focused) || visibleClients[0];
      if (targetClient) {
        if (isIncomingCall) {
          targetClient.postMessage({
            type: 'MIMKAT_INCOMING_CALL_PUSH',
            conversationId: data.conversationId || null,
          });
          return undefined;
        }
        targetClient.postMessage({
          type: 'MIMKAT_PUSH_NOTIFICATION',
          title,
          body: options.body,
          url: options.data.url,
        });
        return undefined;
      }
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const requestedUrl = new URL(event.notification.data?.url || '/', self.location.origin);
  const targetUrl =
    requestedUrl.origin === self.location.origin
      ? requestedUrl
      : new URL('/', self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const client = clients.find(
        (candidate) => new URL(candidate.url).origin === self.location.origin,
      );
      if (client) {
        const relativePath = `${targetUrl.pathname}${targetUrl.search}${targetUrl.hash}`;
        return client
          .focus()
          .then((focusedClient) => {
            (focusedClient || client).postMessage({
              type: 'MIMKAT_NOTIFICATION_CLICK',
              url: relativePath,
            });
          })
          .catch(() => self.clients.openWindow(targetUrl.href));
      }
      return self.clients.openWindow(targetUrl.href);
    }),
  );
});
