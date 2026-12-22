'use client';
import { useEffect, useState } from 'react';
import { isIos, isStandalone } from '@/lib/pwa';

export default function InstallGuide() {
  const [installEvent, setInstallEvent] = useState(null);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setIos(isIos());
    setInstalled(isStandalone());
    const onPrompt = (event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  async function installApp() {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    setInstallEvent(null);
  }

  return (
    <div className="install-guide">
      {installed ? (
        <p className="ok">PNC Padel is already installed on this device. Allow notifications to get alerts like other apps.</p>
      ) : null}

      <section className="glass install-block">
        <p className="rk">Android</p>
        <h2>Install on Android</h2>
        <ol>
          <li>Open PNC Padel in Chrome.</li>
          <li>Tap <b>Install</b> below, or open the Chrome menu and choose <b>Install app</b> / <b>Add to Home screen</b>.</li>
          <li>Open PNC Padel from the home screen.</li>
          <li>Log in and tap <b>Allow notifications</b>.</li>
        </ol>
        {!ios && installEvent ? (
          <button type="button" className="btn on" onClick={installApp}>Install on Android</button>
        ) : null}
      </section>

      <section className="glass install-block">
        <p className="rk">iPhone</p>
        <h2>Install on iPhone</h2>
        <ol>
          <li>Open PNC Padel in Safari. iPhone install works in Safari.</li>
          <li>Tap the <b>Share</b> button.</li>
          <li>Tap <b>Add to Home Screen</b>, then tap <b>Add</b>.</li>
          <li>Open PNC Padel from the Home Screen. iPhone alerts work after this step, on iOS 16.4 or newer.</li>
          <li>Log in and tap <b>Allow notifications</b>.</li>
        </ol>
      </section>
    </div>
  );
}
