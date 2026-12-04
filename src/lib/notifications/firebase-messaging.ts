'use client';

import { getApps, initializeApp } from 'firebase/app';
import { getToken, deleteToken, isSupported, getMessaging } from 'firebase/messaging';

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

const getSupportedMessaging = async () => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    throw new Error('Push notifications require a browser with service worker support');
  }
  if (!(await isSupported())) {
    throw new Error('Push notifications are not supported by this browser');
  }

  const app =
    getApps().find((existingApp) => existingApp.name === 'mimkat-admin-push') ??
    initializeApp(firebaseConfig, 'mimkat-admin-push');
  return getMessaging(app);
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

  const messaging = await getSupportedMessaging();
  const registration = await getServiceWorkerRegistration();
  const token = await getToken(messaging, {
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error('Firebase did not return a push token');
  return token;
};

const getExistingPushToken = async () => {
  if (!isConfigured() || typeof window === 'undefined' || !('Notification' in window)) return null;
  if (Notification.permission !== 'granted') return null;

  const messaging = await getSupportedMessaging();
  const registration = await getServiceWorkerRegistration();
  return (
    (await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
      serviceWorkerRegistration: registration,
    })) || null
  );
};

const removePushToken = async () => {
  const messaging = await getSupportedMessaging();
  return deleteToken(messaging);
};

export {
  isConfigured as isPushConfigured,
  requestPushToken,
  getExistingPushToken,
  removePushToken,
};
