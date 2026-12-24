'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useFormik } from 'formik';
import { useState } from 'react';
import { fieldErrors, registerSchema } from '@/lib/registerSchema';
import PasswordField from '@/components/PasswordField';
import { AuthCard } from './AuthPage';
import { useAuth } from './AuthProvider';
import GuestOnly from './GuestOnly';
import { LoaderInline } from './Loader';
import PhotoField from './PhotoField';
import SocialButtons from './SocialButtons';
import { socialNotice } from '@/lib/social';

function RegisterFormFields({ providers }) {
  const searchParams = useSearchParams();
  const socialError = socialNotice(searchParams);
  const [formError, setFormError] = useState('');
  const { startSession } = useAuth();
  const router = useRouter();

  const formik = useFormik({
    initialValues: { name: '', email: '', phone: '', password: '', confirmPassword: '', photo: null },
    validate: (values) => {
      const parsed = registerSchema.safeParse(values);
      const errors = parsed.success ? {} : fieldErrors(parsed.error);
      if (values.photo && values.photo.size > 5 * 1024 * 1024) errors.photo = 'Photo must be 5 MB or smaller.';
      return errors;
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      try {
        const body = new FormData();
        body.append('name', values.name.trim());
        body.append('email', values.email.trim());
        body.append('phone', values.phone.trim());
        body.append('password', values.password);
        body.append('confirmPassword', values.confirmPassword);
        if (values.photo) body.append('photo', values.photo);
        const response = await fetch('/api/register', {
          method: 'POST',
          credentials: 'same-origin',
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (data.fields) helpers.setErrors(data.fields);
          setFormError(data.error || 'Could not create your account. Please try again.');
          return;
        }
        if (data.signedIn && data.player) {
          // Logged in straight away. GuestOnly then opens the dashboard.
          startSession(data.player);
          return;
        }
        router.replace('/login?created=1');
      } catch {
        setFormError('Could not reach the server. Check your connection and try again.');
      }
    },
  });

  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <AuthCard as="form" title="Create account" subtitle="Join PNC Padel to enter tournaments." onSubmit={formik.handleSubmit} noValidate>
      {socialError && !formError ? <p className="err auth-social-err" role="alert">{socialError}</p> : null}
      <SocialButtons providers={providers} from="signup" next={searchParams.get('next') || ''} />
      <label htmlFor="r1">Full name</label>
      <input id="r1" name="name" autoComplete="name" placeholder="Your full name" value={formik.values.name} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('name') ? 'true' : 'false'} />
      {show('name') && <p className="err">{formik.errors.name}</p>}
      <label htmlFor="r3">Email</label>
      <input id="r3" name="email" type="email" autoComplete="email" placeholder="you@email.com" value={formik.values.email} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('email') ? 'true' : 'false'} />
      {show('email') && <p className="err">{formik.errors.email}</p>}
      <label htmlFor="r4">Phone</label>
      <input id="r4" name="phone" type="tel" autoComplete="tel" placeholder="03xx xxxxxxx" value={formik.values.phone} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('phone') ? 'true' : 'false'} />
      {show('phone') && <p className="err">{formik.errors.phone}</p>}
      <label htmlFor="r5">Password</label>
      <PasswordField id="r5" name="password" autoComplete="new-password" placeholder="At least 8 characters" value={formik.values.password} onChange={formik.handleChange} onBlur={formik.handleBlur} invalid={!!show('password')} />
      {show('password') && <p className="err">{formik.errors.password}</p>}
      <label htmlFor="r6">Confirm password</label>
      <PasswordField id="r6" name="confirmPassword" autoComplete="new-password" placeholder="Repeat password" value={formik.values.confirmPassword} onChange={formik.handleChange} onBlur={formik.handleBlur} invalid={!!show('confirmPassword')} />
      {show('confirmPassword') && <p className="err">{formik.errors.confirmPassword}</p>}
      <PhotoField
        id="r0"
        compact
        file={formik.values.photo}
        error={show('photo') ? formik.errors.photo : ''}
        onChange={(file) => {
          formik.setFieldValue('photo', file);
          formik.setFieldTouched('photo', true, false);
        }}
      />
      {formError ? <p role="alert" className="err" style={{ marginTop: 8 }}>{formError}</p> : null}
      <button className="btn on" type="submit" disabled={formik.isSubmitting}>{formik.isSubmitting ? <LoaderInline label="Creating account" /> : 'Create account'}</button>
      <p className="auth-hint">Already have an account? <Link href="/login">Log in</Link></p>
    </AuthCard>
  );
}

export default function RegisterForm({ providers = [] }) {
  return (
    <GuestOnly>
      <RegisterFormFields providers={providers} />
    </GuestOnly>
  );
}
