'use client';

const firebaseConfig = {
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
};

const isConfigured = () =>
  Boolean(
    firebaseConfig.appId &&
    firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.messagingSenderId &&
    process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  );

const loadFirebaseMessaging = async () => {
  const [firebaseApp, firebaseMessaging] = await Promise.all([
    import('firebase/app'),
    import('firebase/messaging'),
  ]);
  return { firebaseApp, firebaseMessaging };
};

const getSupportedMessaging = async () => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Push notifications require a browser with service worker support');
  }
  const { firebaseApp, firebaseMessaging } = await loadFirebaseMessaging();
  if (!(await firebaseMessaging.isSupported())) {
    throw new Error('Push notifications are not supported by this browser');
  }

  const app =
    firebaseApp.getApps().find((existingApp) => existingApp.name === 'gia-pha-admin-push') ??
    firebaseApp.initializeApp(firebaseConfig, 'gia-pha-admin-push');
  return { firebaseMessaging, messaging: firebaseMessaging.getMessaging(app) };
};

const getServiceWorkerRegistration = async () => {
  const existingRegistration = await navigator.serviceWorker.getRegistration('/');
  const registration =
    existingRegistration ??
    (await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }));
  await navigator.serviceWorker.ready;
  return registration;
};

const requestPushToken = async () => {
  if (!isConfigured()) {
    throw new Error('Firebase web push configuration is missing');
  }
  if (!('Notification' in window)) {
    throw new Error('Notifications are not supported by this browser');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was not granted');
  }

  const [{ messaging, firebaseMessaging }, registration] = await Promise.all([
    getSupportedMessaging(),
    getServiceWorkerRegistration(),
  ]);
  const token = await firebaseMessaging.getToken(messaging, {
    serviceWorkerRegistration: registration,
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
  });
  if (!token) throw new Error('Firebase did not return a push token');
  return token;
};

const getExistingPushToken = async () => {
  if (!isConfigured() || typeof window === 'undefined' || !('Notification' in window)) return null;
  if (Notification.permission !== 'granted') return null;

  const [{ messaging, firebaseMessaging }, registration] = await Promise.all([
    getSupportedMessaging(),
    getServiceWorkerRegistration(),
  ]);
  return (
    (await firebaseMessaging.getToken(messaging, {
      serviceWorkerRegistration: registration,
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    })) || null
  );
};

const removePushToken = async () => {
  const { messaging, firebaseMessaging } = await getSupportedMessaging();
  return firebaseMessaging.deleteToken(messaging);
};

export {
  removePushToken,
  requestPushToken,
  getExistingPushToken,
  isConfigured as isPushConfigured,
};
