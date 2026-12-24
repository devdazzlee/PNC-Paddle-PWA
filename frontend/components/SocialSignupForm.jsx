'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useFormik } from 'formik';
import { z } from 'zod';
import { fieldErrors } from '@/lib/registerSchema';
import { AuthCard } from './AuthPage';
import { useAuth } from './AuthProvider';
import { FormSkeleton } from './DashboardSkeleton';
import GuestOnly from './GuestOnly';
import { LoaderInline } from './Loader';
import { SOCIAL_MARKS } from './SocialButtons';

const phone = z.string().trim().refine((value) => {
  const digits = value.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}, 'Enter a phone number with 10 to 15 digits.');
const name = z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.');
const email = z.string().trim().email('Enter a valid email address.').max(120, 'Email is too long.');

// A player who came from Google / Facebook for the first time: confirm name (and email when the
// provider didn't give a checked one) and add the phone number other players use to invite them.
function FinishSignup() {
  const { startSession } = useAuth();
  const [state, setState] = useState({ status: 'loading', profile: null, error: '' });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch('/api/auth/social/pending', { method: 'POST', credentials: 'same-origin' });
        const data = await response.json().catch(() => ({}));
        if (cancelled) return;
        if (response.ok && data.profile) setState({ status: 'ready', profile: data.profile, error: '' });
        else if (response.status === 401) setState({ status: 'expired', profile: null, error: '' });
        else setState({ status: 'error', profile: null, error: data.error || 'Something went wrong. Please try again.' });
      } catch {
        if (!cancelled) setState({ status: 'error', profile: null, error: 'Could not reach the server. Check your connection and try again.' });
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const profile = state.profile;
  const formik = useFormik({
    enableReinitialize: true,
    initialValues: { name: profile?.name || '', email: profile?.email || '', phone: '' },
    validate: (values) => {
      const schema = z.object(profile?.emailLocked ? { name, phone } : { name, email, phone });
      const parsed = schema.safeParse(values);
      return parsed.success ? {} : fieldErrors(parsed.error);
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      try {
        const response = await fetch('/api/auth/social/complete', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: values.name.trim(),
            phone: values.phone.trim(),
            ...(profile?.emailLocked ? {} : { email: values.email.trim() }),
          }),
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          setState({ status: 'expired', profile: null, error: '' });
          return;
        }
        if (!response.ok || !data.player) {
          if (data.fields) helpers.setErrors(data.fields);
          setFormError(data.error || 'Could not create your account. Please try again.');
          return;
        }
        // Logged in. GuestOnly opens the dashboard (or ?next=).
        startSession(data.player);
      } catch {
        setFormError('Could not reach the server. Check your connection and try again.');
      }
    },
  });

  if (state.status === 'loading') return <FormSkeleton label="Finishing sign up" />;

  if (state.status !== 'ready') {
    const expired = state.status === 'expired';
    return (
      <AuthCard title={expired ? 'Sign-in expired' : 'Something went wrong'} subtitle={expired
        ? 'That sign-in was more than 20 minutes ago, or was opened in another browser. Start again to continue.'
        : state.error}
      >
        <Link className="btn on" href="/signup">Start again</Link>
        <p className="auth-hint">Already have an account? <Link href="/login">Log in</Link></p>
      </AuthCard>
    );
  }

  const Mark = SOCIAL_MARKS[profile.provider];
  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <AuthCard as="form" title="Almost done" subtitle="Add your phone number so other players can invite you to pair." onSubmit={formik.handleSubmit} noValidate>
      <div className={`social-who is-${profile.provider}`}>
        <span className="social-mark">{Mark ? <Mark /> : null}</span>
        <span>
          Signing up with {profile.label}
          {profile.emailLocked ? <b>{profile.email}</b> : null}
        </span>
      </div>
      <label htmlFor="s1">Full name</label>
      <input id="s1" name="name" autoComplete="name" placeholder="Your full name" value={formik.values.name} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('name') ? 'true' : 'false'} />
      {show('name') && <p className="err">{formik.errors.name}</p>}
      {profile.emailLocked ? null : (
        <>
          <label htmlFor="s2">Email</label>
          <input id="s2" name="email" type="email" autoComplete="email" placeholder="you@email.com" value={formik.values.email} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('email') ? 'true' : 'false'} />
          {show('email') && <p className="err">{formik.errors.email}</p>}
        </>
      )}
      <label htmlFor="s3">Phone</label>
      <input id="s3" name="phone" type="tel" autoComplete="tel" placeholder="03xx xxxxxxx" value={formik.values.phone} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('phone') ? 'true' : 'false'} aria-describedby="s3-help" />
      {show('phone') ? <p className="err">{formik.errors.phone}</p> : <p id="s3-help" className="auth-help">Your pair finds you by this number.</p>}
      {formError ? <p role="alert" className="err" style={{ marginTop: 8 }}>{formError}</p> : null}
      <button className="btn on" type="submit" disabled={formik.isSubmitting}>{formik.isSubmitting ? <LoaderInline label="Creating account" /> : 'Create account'}</button>
      <p className="auth-hint">Not you? <Link href="/signup">Use another account</Link></p>
    </AuthCard>
  );
}

export default function SocialSignupForm() {
  return (
    <GuestOnly>
      <FinishSignup />
    </GuestOnly>
  );
}
