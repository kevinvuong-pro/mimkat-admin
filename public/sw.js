const OFFLINE_URL = '/offline.html';
const CACHE_NAME = 'mimkat-admin-runtime-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.add(OFFLINE_URL))
      .catch(() => undefined)
      .then(() => self.skipWaiting()),
  );
});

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
      caches.match(OFFLINE_URL).then((response) => response || Response.error()),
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

  const data = payload.data || {};
  const notification = payload.notification || {};
  const isIncomingCall = data.type === 'chat_call';
  const title = notification.title || data.title || 'Mimkat Admin';
  const options = {
    icon: '/images/icon-192.png',
    badge: '/images/icon-192.png',
    body: notification.body || data.body || '',
    data: {
      url: data.url || '/',
      type: data.type || 'notification',
      conversationId: data.conversationId || null,
      notificationId: data.notificationId || null,
    },
    ...(isIncomingCall
      ? {
          renotify: true,
          requireInteraction: true,
          vibrate: [200, 100, 200, 100, 200],
          tag: data.conversationId ? `chat-call-${data.conversationId}` : 'chat-call',
        }
      : {}),
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      // Only suppress OS showNotification when a window client is actively focused
      // to comply with Chromium userVisibleOnly background push requirements.
      const focusedClient = clients.find((client) => client.focused);

      if (focusedClient) {
        if (isIncomingCall) {
          focusedClient.postMessage({
            type: 'MIMKAT_INCOMING_CALL_PUSH',
            conversationId: data.conversationId || null,
          });

          return undefined;
        }
        focusedClient.postMessage({
          title,
          body: options.body,
          url: options.data.url,
          type: 'MIMKAT_PUSH_NOTIFICATION',
          notificationId: data.notificationId || null,
        });

        return undefined;
      }
      return self.registration.showNotification(title, options);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  let targetUrl;
  try {
    const requestedUrl = new URL(event.notification.data?.url || '/', self.location.origin);
    targetUrl =
      requestedUrl.origin === self.location.origin
        ? requestedUrl
        : new URL('/', self.location.origin);
  } catch {
    targetUrl = new URL('/', self.location.origin);
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const client = clients.find((candidate) => {
        try {
          return new URL(candidate.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (client) {
        return client
          .navigate(targetUrl.href)
          .then((windowClient) => windowClient?.focus())
          .catch(() => self.clients.openWindow(targetUrl.href));
      }

      return self.clients.openWindow(targetUrl.href);
    }),
  );
});
