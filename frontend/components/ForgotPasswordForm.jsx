'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormik } from 'formik';
import { useState } from 'react';
import { fieldErrors, forgotPasswordSchema } from '@/lib/registerSchema';
import { AuthCard } from './AuthPage';
import GuestOnly from './GuestOnly';
import { LoaderInline } from './Loader';

function ForgotPasswordFields() {
  const searchParams = useSearchParams();
  const [sentTo, setSentTo] = useState('');
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [formError, setFormError] = useState('');

  const formik = useFormik({
    initialValues: { email: (searchParams.get('email') || '').slice(0, 120) },
    validate: (values) => {
      const parsed = forgotPasswordSchema.safeParse(values);
      return parsed.success ? {} : fieldErrors(parsed.error);
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      const email = values.email.trim();
      try {
        const response = await fetch('/api/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          cache: 'no-store',
          body: JSON.stringify({ email }),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (data.fields) helpers.setErrors(data.fields);
          setFormError(data.error || 'Could not send the reset link. Please try again.');
          return;
        }
        setEmailConfigured(data.emailConfigured !== false);
        setSentTo(email);
      } catch {
        setFormError('Could not reach the server. Check your connection and try again.');
      }
    },
  });

  if (sentTo) {
    if (!emailConfigured) {
      return (
        <AuthCard title="Email not set up" subtitle="Password reset email isn't switched on yet. Please contact the club to get back into your account." role="status">
          <Link className="btn on" href="/login">Back to login</Link>
        </AuthCard>
      );
    }
    return (
      <AuthCard title="Check your email" role="status">
        <p className="auth-sub">
          If an account exists for <b>{sentTo}</b>, we&apos;ve sent a link to reset your password. It expires in 1 hour.
        </p>
        <Link className="btn on" href="/login">Back to login</Link>
        <p className="auth-hint">
          Didn&apos;t get it? Check spam or{' '}
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setSentTo('');
              formik.setSubmitting(false);
            }}
          >
            send again
          </button>
        </p>
      </AuthCard>
    );
  }

  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <AuthCard as="form" title="Forgot password" subtitle="Enter your email and we'll send you a reset link." onSubmit={formik.handleSubmit} noValidate>
      <label htmlFor="f1">Email</label>
      <input
        id="f1"
        name="email"
        type="email"
        autoComplete="email"
        placeholder="you@email.com"
        value={formik.values.email}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        aria-invalid={show('email') ? 'true' : 'false'}
      />
      {show('email') && <p className="err">{formik.errors.email}</p>}
      {formError ? <p role="alert" className="err" style={{ marginTop: 8 }}>{formError}</p> : null}
      <button className="btn on" type="submit" disabled={formik.isSubmitting}>
        {formik.isSubmitting ? <LoaderInline label="Sending" /> : 'Send reset link'}
      </button>
      <p className="auth-hint"><Link href="/login">Back to login</Link></p>
    </AuthCard>
  );
}

export default function ForgotPasswordForm() {
  return (
    <GuestOnly>
      <ForgotPasswordFields />
    </GuestOnly>
  );
}
