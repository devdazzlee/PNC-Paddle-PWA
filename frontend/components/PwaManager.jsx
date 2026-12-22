'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthProvider';
import { LoaderInline } from './Loader';
import {
  ensurePushSubscription,
  friendlyPushError,
  isIos,
  isStandalone,
  prefetchPushKey,
  pushSupported,
  registerPwaWorker,
  requestNotificationPermission,
} from '@/lib/pwa';

/*
 * When the "Install app" and "Turn on alerts" cards appear. This follows common practice for web apps:
 * - Only for logged-in players, and not on their first visit, so nobody is asked before they know the site.
 * - Never on login, signup or password pages (people are in the middle of a form) or on the install guide.
 * - A few seconds after the page opens, and at most one card per visit.
 * - "Not now" is remembered on this device: the card stays away for 30 days, and after the second
 *   "Not now" it never comes back by itself. Players can still install from the "Install app" links
 *   and turn on alerts in the dashboard's Notifications section.
 */
const STORE_KEY = 'pnc-prompts';
const VISIT_KEY = 'pnc-visit-counted';
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_DISMISSALS = 2;
const MIN_VISITS = 2;
const SHOW_DELAY_MS = 4000;
const TOAST_MS = 4000;
const QUIET_PATHS = [/^\/login/, /^\/signup/, /^\/forgot-password/, /^\/reset-password/, /^\/install/, /^\/admin/];

function readStore() {
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY)) || {};
  } catch {
    return {};
  }
}

function writeStore(store) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Private mode or storage full: the card just behaves as on a first visit.
  }
}

// Counts browser sessions, not page loads, so a visit with many pages counts once.
function countVisit() {
  const store = readStore();
  try {
    if (!window.sessionStorage.getItem(VISIT_KEY)) {
      window.sessionStorage.setItem(VISIT_KEY, '1');
      store.visits = (store.visits || 0) + 1;
      writeStore(store);
    }
  } catch {
    // Without sessionStorage the visit is not counted.
  }
  return store.visits || 1;
}

function mayShow(kind) {
  const entry = readStore()[kind] || {};
  if ((entry.count || 0) >= MAX_DISMISSALS) return false;
  return !entry.until || Date.now() > entry.until;
}

function snooze(kind) {
  const store = readStore();
  const entry = store[kind] || {};
  store[kind] = { count: (entry.count || 0) + 1, until: Date.now() + SNOOZE_MS };
  writeStore(store);
}

function markInstalled() {
  const store = readStore();
  store.installed = true;
  writeStore(store);
}

export default function PwaManager() {
  const { status } = useAuth();
  const pathname = usePathname();
  const [installEvent, setInstallEvent] = useState(null);
  const [visits, setVisits] = useState(0);
  const [delayDone, setDelayDone] = useState(false);
  const [doneThisVisit, setDoneThisVisit] = useState(false);
  const [card, setCard] = useState(null); // null | 'notify' | 'install' | 'ios'
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    registerPwaWorker().catch(() => {});
    setVisits(countVisit());

    const onPrompt = (event) => {
      // Keep the browser's own install banner quiet; our card decides when to offer it.
      event.preventDefault();
      setInstallEvent(event);
    };
    const onInstalled = () => {
      markInstalled();
      setInstallEvent(null);
      setCard(null);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    const timer = setTimeout(() => setDelayDone(true), SHOW_DELAY_MS);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      clearTimeout(timer);
    };
  }, []);

  // Alerts already allowed: keep this browser's subscription saved, quietly and once per browser session.
  useEffect(() => {
    if (status === 'authenticated' && pushSupported() && Notification.permission === 'granted') {
      ensurePushSubscription().catch(() => {});
    }
  }, [status]);

  useEffect(() => {
    if (card === 'notify') prefetchPushKey();
  }, [card]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  // Choose at most one card.
  useEffect(() => {
    const quietPage = QUIET_PATHS.some((pattern) => pattern.test(pathname || ''));
    if (!delayDone || doneThisVisit || status !== 'authenticated' || quietPage || visits < MIN_VISITS) {
      setCard(null);
      return;
    }
    const canInstall = !isStandalone() && !readStore().installed;
    if (pushSupported() && Notification.permission === 'default' && mayShow('notify')) setCard('notify');
    else if (canInstall && installEvent && mayShow('install')) setCard('install');
    else if (canInstall && isIos() && mayShow('install')) setCard('ios');
    else setCard(null);
  }, [delayDone, doneThisVisit, status, pathname, visits, installEvent]);

  function notNow(kind) {
    snooze(kind);
    setMessage('');
    setDoneThisVisit(true);
  }

  async function installApp() {
    if (!installEvent) return;
    const event = installEvent;
    setInstallEvent(null); // The browser allows each install prompt to be used once.
    event.prompt();
    const choice = await event.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') markInstalled();
    else snooze('install');
    setDoneThisVisit(true);
  }

  async function enableNotifications() {
    setBusy(true);
    setMessage('');
    let permission;
    try {
      // Only the browser's own dialog is awaited here, so the card reacts the moment the player answers.
      permission = await requestNotificationPermission();
    } catch (error) {
      setMessage(friendlyPushError(error));
      return;
    } finally {
      setBusy(false);
    }

    if (permission === 'granted') {
      setDoneThisVisit(true);
      setToast("Alerts are on. You'll hear about pair invites and payments.");
      // The slow part (push service and saving to our server) finishes in the background.
      // If it fails, it is tried again quietly on the next visit.
      ensurePushSubscription({ force: true }).catch(() => {});
    } else if (permission === 'denied') {
      // Blocked in the browser dialog: the browser won't ask again, so neither do we.
      setDoneThisVisit(true);
    } else {
      // The dialog was closed without an answer: treat it like "Not now".
      notNow('notify');
    }
  }

  if (!card && !toast) return null;

  return (
    <div className="pwa-dock" role="region" aria-label="App install and notifications">
      {toast && !card ? (
        <div className="pwa-toast" role="status">
          <span aria-hidden="true" className="pwa-toast-dot" />
          <p>{toast}</p>
        </div>
      ) : null}

      {card === 'notify' ? (
        <div className="pwa-card">
          <div>
            <strong>Get match alerts</strong>
            <p>Know when your pair accepts or your payment is approved.</p>
            {message ? <p className="err">{message}</p> : null}
          </div>
          <div className="pwa-actions">
            <button type="button" className="btn on" onClick={enableNotifications} disabled={busy}>
              {busy ? <LoaderInline label="Turning on" /> : 'Turn on'}
            </button>
            <button type="button" className="btn o" onClick={() => notNow('notify')}>Not now</button>
          </div>
        </div>
      ) : null}

      {card === 'install' ? (
        <div className="pwa-card">
          <div>
            <strong>Install PNC Padel</strong>
            <p>Open it from your home screen and get alerts faster.</p>
          </div>
          <div className="pwa-actions">
            <button type="button" className="btn on" onClick={installApp}>Install</button>
            <button type="button" className="btn o" onClick={() => notNow('install')}>Not now</button>
          </div>
        </div>
      ) : null}

      {card === 'ios' ? (
        <div className="pwa-card">
          <div>
            <strong>Add PNC Padel to your Home Screen</strong>
            <p>Tap Share, then Add to Home Screen. <Link href="/install">Show me how</Link></p>
          </div>
          <div className="pwa-actions">
            <button type="button" className="btn o" onClick={() => notNow('install')}>Not now</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
