export function friendlyPushError(error) {
  const message = String(error?.message || error || '');
  if (/push service not available|not supported/i.test(message)) {
    return 'This browser cannot receive push alerts yet. Install the app, then allow notifications.';
  }
  if (/registration failed|push service error|AbortError/i.test(message)) {
    return "Alerts couldn't be set up on this device. Please try again in a moment.";
  }
  return message || 'Could not enable notifications.';
}

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

export function isIos() {
  if (typeof window === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function pushSupported() {
  return typeof window !== 'undefined'
    && 'serviceWorker' in navigator
    && 'PushManager' in window
    && 'Notification' in window;
}

export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}

export async function registerPwaWorker() {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' });
  registration.update().catch(() => {});
  return registration;
}

export async function showLocalNotification(title, body, tag = `pnc-${Date.now()}`, url = '/dashboard') {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;
  // No renotify: a notification with the same tag as a push the server already sent replaces it quietly
  // instead of buzzing the phone twice.
  const options = { body, icon: '/icons/icon-192.png', tag, data: { url } };

  // Phones (Android, installed iPhone apps) only allow notifications from the service worker.
  try {
    const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration('/') : null;
    if (registration?.active) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall back to a page notification below.
  }
  try {
    const note = new Notification(title, options);
    note.onclick = () => {
      window.focus();
      note.close();
    };
    return true;
  } catch {
    return false;
  }
}

function withTimeout(promise, ms, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

// The site's service worker. Normally already running; serviceWorker.ready waits for it on a first visit.
async function getWorker() {
  const existing = await navigator.serviceWorker.getRegistration('/');
  if (existing?.active) return existing;
  if (!existing) registerPwaWorker().catch(() => {});
  return withTimeout(navigator.serviceWorker.ready, 15000, 'Could not start notifications. Reload the page and try again.');
}

export async function getPushSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration ? registration.pushManager.getSubscription() : null;
}

let vapidKeyPromise = null;

function getVapidKey() {
  if (!vapidKeyPromise) {
    vapidKeyPromise = fetch('/api/push/vapid', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.publicKey) throw new Error(data.error || 'Push notifications are not ready yet.');
        return data.publicKey;
      })
      .catch((error) => {
        vapidKeyPromise = null;
        throw error;
      });
  }
  return vapidKeyPromise;
}

/** Loads the push key ahead of time, so turning alerts on has one less request to wait for. */
export function prefetchPushKey() {
  if (pushSupported()) getVapidKey().catch(() => {});
}

/**
 * Shows the browser's "Allow notifications?" dialog and returns 'granted', 'denied' or 'default'
 * (closed without choosing). Nothing slow happens here, so the page can react as soon as the player answers.
 * Call it straight from a click handler: browsers only show the dialog in response to a tap or click.
 */
export async function requestNotificationPermission() {
  if (!pushSupported()) throw new Error('This browser does not support notifications.');
  if (Notification.permission !== 'default') return Notification.permission;
  getVapidKey().catch(() => {}); // Fetched while the dialog is open.
  return Notification.requestPermission();
}

const SYNC_KEY = 'pnc-push-synced';

function readSynced(key = SYNC_KEY) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSynced(value, key = SYNC_KEY) {
  try {
    if (value) window.sessionStorage.setItem(key, value);
    else window.sessionStorage.removeItem(key);
  } catch {
    // Without sessionStorage the subscription is just saved again next time.
  }
}

/**
 * Makes sure this browser has a push subscription and the server has it saved. This is the slow part
 * (it talks to the browser's push service and to our server), so run it in the background once
 * permission is granted. Safe to call on every page: it saves to the server once per browser session,
 * unless `force` is set. The admin portal saves to its own address (`saveUrl`), tracked under its own key.
 */
export async function ensurePushSubscription({
  force = false,
  saveUrl = '/api/me/push/subscribe',
  syncKey = SYNC_KEY,
} = {}) {
  if (!pushSupported() || Notification.permission !== 'granted') return null;
  const registration = await getWorker();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    const publicKey = await getVapidKey();
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }
  if (!force && readSynced(syncKey) === subscription.endpoint) return subscription;

  const response = await fetch(saveUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(subscription.toJSON()),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Could not save notification settings.');
  }
  writeSynced(subscription.endpoint, syncKey);
  return subscription;
}

/** Permission dialog and subscription in one go, for callers that want to wait for everything. */
export async function subscribeToPush() {
  const permission = await requestNotificationPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission was not allowed.');
  }
  return ensurePushSubscription({ force: true });
}

export async function unsubscribeFromPush() {
  if (!pushSupported()) return;
  writeSynced(null);
  try {
    // getRegistration() answers at once. serviceWorker.ready waits forever when no worker is registered.
    const registration = await navigator.serviceWorker.getRegistration('/');
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await fetch('/api/me/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  } catch {
    // Best-effort cleanup on logout.
  }
}
