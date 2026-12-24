'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useFormik } from 'formik';
import { useState } from 'react';
import { fieldErrors, loginSchema } from '@/lib/registerSchema';
import { AuthCard } from './AuthPage';
import PasswordField from '@/components/PasswordField';
import { useAuth } from './AuthProvider';
import GuestOnly from './GuestOnly';
import { LoaderInline } from './Loader';
import SocialButtons from './SocialButtons';
import { socialNotice } from '@/lib/social';

function noticeFor(searchParams) {
  if (searchParams.get('loggedOut') === '1') return "You're logged out.";
  if (searchParams.get('expired') === '1') return 'Your session ended. Please log in again.';
  if (searchParams.get('created') === '1') return 'Account created. Please log in to continue.';
  return '';
}

function LoginFormFields({ providers }) {
  const searchParams = useSearchParams();
  const notice = noticeFor(searchParams);
  const socialError = socialNotice(searchParams);
  const { login } = useAuth();
  const [formError, setFormError] = useState('');

  const formik = useFormik({
    initialValues: { email: '', password: '' },
    validate: (values) => {
      const parsed = loginSchema.safeParse(values);
      return parsed.success ? {} : fieldErrors(parsed.error);
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      try {
        const result = await login(values.email.trim(), values.password);
        if (!result.ok) {
          if (result.data?.fields) helpers.setErrors(result.data.fields);
          setFormError(result.data?.error || 'Could not log you in.');
          return;
        }
        // GuestOnly opens the dashboard (or ?next=) as soon as the session is set.
      } catch {
        setFormError('Could not reach the server. Check your connection and try again.');
      }
    },
  });

  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <AuthCard as="form" title="Log in" subtitle="Welcome back to PNC Padel." onSubmit={formik.handleSubmit} noValidate>
      {notice && !formError ? (
        <p className="ok" role="status">{notice}</p>
      ) : null}
      {socialError && !formError ? <p className="err auth-social-err" role="alert">{socialError}</p> : null}
      <SocialButtons providers={providers} from="login" next={searchParams.get('next') || ''} />
      <label htmlFor="l1">Email</label>
      <input id="l1" name="email" type="email" autoComplete="email" placeholder="you@email.com" value={formik.values.email} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('email') ? 'true' : 'false'} />
      {show('email') && <p className="err">{formik.errors.email}</p>}
      <div className="pw-label-row">
        <label htmlFor="l2">Password</label>
        <Link className="forgot-link" href={formik.values.email.trim() ? `/forgot-password?email=${encodeURIComponent(formik.values.email.trim())}` : '/forgot-password'}>Forgot password?</Link>
      </div>
      <PasswordField id="l2" name="password" autoComplete="current-password" placeholder="Your password" value={formik.values.password} onChange={formik.handleChange} onBlur={formik.handleBlur} invalid={!!show('password')} />
      {show('password') && <p className="err">{formik.errors.password}</p>}
      {formError ? <p role="alert" className="err" style={{ marginTop: 8 }}>{formError}</p> : null}
      <button className="btn on" type="submit" disabled={formik.isSubmitting}>{formik.isSubmitting ? <LoaderInline label="Signing in" /> : 'Log in'}</button>
      <p className="auth-hint">New to PNC Padel? <Link href="/signup">Create an account</Link></p>
    </AuthCard>
  );
}

export default function LoginForm({ providers = [] }) {
  return (
    <GuestOnly>
      <LoginFormFields providers={providers} />
    </GuestOnly>
  );
}
