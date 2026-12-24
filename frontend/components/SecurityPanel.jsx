'use client';
import { useEffect, useState } from 'react';
import { useAuth } from './AuthProvider';
import { LoaderInline, Spinner } from './Loader';
import PasswordField from './PasswordField';

const PROVIDER = { google: 'Google', facebook: 'Facebook' };
const EMPTY = { currentPassword: '', password: '', confirmPassword: '' };

// Password and sign-in methods. A player who joined with Google or Facebook has no password yet:
// they can set one here, then sign in with either.
export default function SecurityPanel() {
  const { setPlayer } = useAuth();
  const [info, setInfo] = useState(null); // { hasPassword, providers }
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [flash, setFlash] = useState('');

  useEffect(() => {
    let alive = true;
    fetch('/api/me/security', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (alive && data) setInfo({ hasPassword: Boolean(data.hasPassword), providers: data.providers || [] }); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const set = (name) => (event) => {
    setValues((prev) => ({ ...prev, [name]: event.target.value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  async function submit(event) {
    event.preventDefault();
    const next = {};
    if (info?.hasPassword && !values.currentPassword) next.currentPassword = 'Enter your current password.';
    if (values.password.length < 8) next.password = 'Use at least 8 characters.';
    if (values.confirmPassword !== values.password) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError('');
    setFlash('');
    try {
      const response = await fetch('/api/me/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (data.fields) setErrors(data.fields);
        setError(data.error || 'Could not change your password.');
        return;
      }
      if (data.player) setPlayer(data.player);
      setFlash(info?.hasPassword
        ? 'Password changed. You stay signed in here; other devices are signed out.'
        : 'Password set. You can now sign in with your email and password too.');
      setInfo((prev) => ({ ...(prev || { providers: [] }), hasPassword: true }));
      setValues(EMPTY);
      setOpen(false);
    } catch {
      setError("We can't reach the server right now. Please try again in a minute.");
    } finally {
      setBusy(false);
    }
  }

  const methods = info
    ? [info.hasPassword ? 'Email and password' : null, ...info.providers.map((key) => PROVIDER[key] || key)].filter(Boolean)
    : [];

  return (
    <section className="glass dash-panel" id="security">
      <div className="dash-panel-head">
        <div>
          <p className="rk">Security</p>
          <h3>Password and sign-in</h3>
        </div>
        {!open && info ? (
          <button type="button" className="btn o" onClick={() => { setOpen(true); setFlash(''); }}>
            {info.hasPassword ? 'Change password' : 'Set a password'}
          </button>
        ) : null}
      </div>

      {flash ? <p className="ok dash-flash" role="status">{flash}</p> : null}

      {!info ? (
        <p className="dash-hint"><Spinner size="xs" /> Checking your sign-in methods…</p>
      ) : (
        <dl className="dash-meta">
          <div><dt>Sign in with</dt><dd>{methods.join(', ') || 'Email and password'}</dd></div>
          <div><dt>Password</dt><dd>{info.hasPassword ? 'Set' : 'Not set yet'}</dd></div>
        </dl>
      )}

      {open ? (
        <form className="dash-profile-form dash-security-form" onSubmit={submit} noValidate>
          {info?.hasPassword ? (
            <>
              <label htmlFor="sec-current">Current password</label>
              <PasswordField
                id="sec-current"
                name="currentPassword"
                autoComplete="current-password"
                value={values.currentPassword}
                onChange={set('currentPassword')}
                invalid={Boolean(errors.currentPassword)}
              />
              {errors.currentPassword ? <p className="err">{errors.currentPassword}</p> : null}
            </>
          ) : null}
          <label htmlFor="sec-new">New password</label>
          <PasswordField
            id="sec-new"
            name="password"
            autoComplete="new-password"
            value={values.password}
            onChange={set('password')}
            placeholder="At least 8 characters"
            invalid={Boolean(errors.password)}
          />
          {errors.password ? <p className="err">{errors.password}</p> : null}
          <label htmlFor="sec-confirm">Confirm new password</label>
          <PasswordField
            id="sec-confirm"
            name="confirmPassword"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={set('confirmPassword')}
            invalid={Boolean(errors.confirmPassword)}
          />
          {errors.confirmPassword ? <p className="err">{errors.confirmPassword}</p> : null}
          <div className="dash-profile-actions">
            <button className="btn on" type="submit" disabled={busy} aria-busy={busy}>
              {busy ? <LoaderInline label="Saving" /> : info?.hasPassword ? 'Change password' : 'Set password'}
            </button>
            <button type="button" className="btn o" disabled={busy} onClick={() => { setOpen(false); setValues(EMPTY); setErrors({}); setError(''); }}>
              Cancel
            </button>
          </div>
          {error ? <p className="err" role="alert">{error}</p> : null}
        </form>
      ) : null}
    </section>
  );
}
