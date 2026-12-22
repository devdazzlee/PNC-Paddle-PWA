'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormik } from 'formik';
import { useState } from 'react';
import { fieldErrors, resetPasswordSchema } from '@/lib/registerSchema';
import PasswordField from '@/components/PasswordField';
import { AuthCard } from './AuthPage';
import { useAuth } from './AuthProvider';
import { LoaderInline } from './Loader';

// Not wrapped in GuestOnly: a reset link must work even if this browser is logged in.
export default function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const { startSession } = useAuth();
  const [done, setDone] = useState(null); // null | { signedIn: boolean }
  const [formError, setFormError] = useState('');
  const [linkExpired, setLinkExpired] = useState(false);

  const formik = useFormik({
    initialValues: { password: '', confirmPassword: '' },
    validate: (values) => {
      const parsed = resetPasswordSchema.safeParse(values);
      return parsed.success ? {} : fieldErrors(parsed.error);
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      setLinkExpired(false);
      try {
        const response = await fetch('/api/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          cache: 'no-store',
          body: JSON.stringify({ ...values, token }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (data.fields) helpers.setErrors(data.fields);
          setLinkExpired(Boolean(data.expired) || Boolean(data.fields?.token));
          setFormError(data.fields?.token || data.error || 'Could not reset your password.');
          return;
        }
        if (data.signedIn && data.player) startSession(data.player);
        setDone({ signedIn: Boolean(data.signedIn && data.player) });
      } catch {
        setFormError('Could not reach the server. Check your connection and try again.');
      }
    },
  });

  if (done) {
    return done.signedIn ? (
      <AuthCard title="Password updated" subtitle="You're logged in. Other devices have been signed out." role="status">
        <Link className="btn on" href="/dashboard">Open dashboard</Link>
      </AuthCard>
    ) : (
      <AuthCard title="Password updated" subtitle="Log in with your new password." role="status">
        <Link className="btn on" href="/login">Go to login</Link>
      </AuthCard>
    );
  }

  if (!token) {
    return (
      <AuthCard title="Link not valid" subtitle="Open the full link from your email, or ask for a new one." role="alert">
        <Link className="btn on" href="/forgot-password">Send a new link</Link>
      </AuthCard>
    );
  }

  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <AuthCard as="form" title="New password" subtitle="Choose a new password for your account." onSubmit={formik.handleSubmit} noValidate>
      <label htmlFor="rp1">New password</label>
      <PasswordField
        id="rp1"
        name="password"
        autoComplete="new-password"
        placeholder="At least 8 characters"
        value={formik.values.password}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        invalid={!!show('password')}
      />
      {show('password') && <p className="err">{formik.errors.password}</p>}
      <label htmlFor="rp2">Confirm password</label>
      <PasswordField
        id="rp2"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Repeat password"
        value={formik.values.confirmPassword}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        invalid={!!show('confirmPassword')}
      />
      {show('confirmPassword') && <p className="err">{formik.errors.confirmPassword}</p>}
      {formError ? (
        <p role="alert" className="err" style={{ marginTop: 8 }}>
          {formError}
          {linkExpired ? <> <Link className="forgot-link" href="/forgot-password">Send a new link</Link></> : null}
        </p>
      ) : null}
      <button className="btn on" type="submit" disabled={formik.isSubmitting}>
        {formik.isSubmitting ? <LoaderInline label="Updating" /> : 'Update password'}
      </button>
      <p className="auth-hint"><Link href="/login">Back to login</Link></p>
    </AuthCard>
  );
}
