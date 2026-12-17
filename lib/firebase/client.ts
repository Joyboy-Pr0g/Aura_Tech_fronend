import firebase from 'firebase/compat/app';
import 'firebase/compat/messaging';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const SERVICE_WORKER_PATH = '/firebase-messaging-sw.js';

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey
      && firebaseConfig.projectId
      && firebaseConfig.messagingSenderId
      && firebaseConfig.appId
      && process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim(),
  );
}

/**
 * In-app browsers (Instagram, WhatsApp, Facebook, TikTok WebViews) lack
 * navigator.serviceWorker / PushManager / Notification. Creating the messaging
 * service there throws synchronously, which crashes the whole page.
 */
export function isPushMessagingSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return 'serviceWorker' in navigator
      && 'PushManager' in window
      && 'Notification' in window
      && firebase.messaging.isSupported();
  } catch {
    return false;
  }
}

function ensureCompatApp(): firebase.app.App | null {
  if (!isFirebaseClientConfigured()) return null;
  if (firebase.apps.length > 0) return firebase.app();
  return firebase.initializeApp(firebaseConfig);
}

async function getServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_PATH);
  const registration = existing
    ?? await navigator.serviceWorker.register(SERVICE_WORKER_PATH, { scope: '/', updateViaCache: 'none' });
  await navigator.serviceWorker.ready;
  return registration;
}

async function getTokenWithRetry(
  messaging: firebase.messaging.Messaging,
  vapidKey: string,
  registration: ServiceWorkerRegistration,
  attempts = 5,
): Promise<string> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i += 1) {
    try {
      const token = await messaging.getToken({
        vapidKey,
        serviceWorkerRegistration: registration,
      });
      if (token) return token;
    } catch (error) {
      lastError = error;
      if (i < attempts - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
  }
  throw lastError ?? new Error('Failed to obtain FCM token');
}

export async function requestPushToken(): Promise<string | null> {
  if (!isPushMessagingSupported()) return null;

  const app = ensureCompatApp();
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim();
  if (!app || !vapidKey) return null;

  if (process.env.NODE_ENV === 'development') {
    console.info('[FCM] config', {
      projectId: firebaseConfig.projectId,
      hasApiKey: Boolean(firebaseConfig.apiKey),
      hasVapidKey: Boolean(vapidKey),
    });
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  const registration = await getServiceWorkerRegistration();
  const messaging = firebase.messaging();

  return getTokenWithRetry(messaging, vapidKey, registration);
}

export function subscribeForegroundMessages(
  handler: (payload: firebase.messaging.MessagePayload) => void,
): () => void {
  const noop = () => undefined;
  if (!isFirebaseClientConfigured() || !isPushMessagingSupported()) return noop;

  try {
    ensureCompatApp();
    return firebase.messaging().onMessage(handler);
  } catch (error) {
    console.warn('[FCM] Foreground messaging unavailable:', error);
    return noop;
  }
}
