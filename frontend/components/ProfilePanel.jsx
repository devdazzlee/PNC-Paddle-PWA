'use client';
import { useFormik } from 'formik';
import { useState } from 'react';
import { fieldErrors, updateProfileSchema } from '@/lib/registerSchema';
import { useAuth } from './AuthProvider';
import { LoaderInline } from './Loader';
import PhotoField, { avatarUrl } from './PhotoField';

export default function ProfilePanel({ player }) {
  const { setPlayer } = useAuth();
  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState('');
  const [flash, setFlash] = useState('');

  const formik = useFormik({
    enableReinitialize: true,
    initialValues: {
      name: player.name || '',
      email: player.email || '',
      phone: player.phone || '',
      photo: null,
    },
    validate: (values) => {
      const parsed = updateProfileSchema.safeParse(values);
      const errors = parsed.success ? {} : fieldErrors(parsed.error);
      if (values.photo && values.photo.size > 5 * 1024 * 1024) errors.photo = 'Photo must be 5 MB or smaller.';
      return errors;
    },
    onSubmit: async (values, helpers) => {
      setFormError('');
      setFlash('');
      try {
        const body = new FormData();
        body.append('name', values.name);
        body.append('email', values.email);
        body.append('phone', values.phone);
        if (values.photo) body.append('photo', values.photo);
        const response = await fetch('/api/me', {
          method: 'PATCH',
          credentials: 'same-origin',
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (data.fields) helpers.setErrors(data.fields);
          setFormError(data.error || 'Could not save your profile.');
          return;
        }
        setPlayer(data.player);
        setEditing(false);
        setFlash('Profile updated.');
        helpers.resetForm({
          values: {
            name: data.player.name,
            email: data.player.email,
            phone: data.player.phone,
            photo: null,
          },
        });
      } catch {
        setFormError('Could not save your profile.');
      }
    },
  });

  const show = (field) => formik.touched[field] && formik.errors[field];

  return (
    <section className="glass dash-panel">
      <div className="dash-panel-head">
        <div>
          <p className="rk">Account</p>
          <h3>{editing ? 'Edit profile' : 'Your details'}</h3>
        </div>
        {!editing ? (
          <button type="button" className="btn o" onClick={() => { setEditing(true); setFlash(''); }}>
            Edit
          </button>
        ) : null}
      </div>

      {flash ? <p className="ok dash-flash" role="status">{flash}</p> : null}

      {editing ? (
        <form className="dash-profile-form" onSubmit={formik.handleSubmit} noValidate>
          <PhotoField
            id="profile-photo"
            file={formik.values.photo}
            currentSrc={avatarUrl(player.avatar)}
            error={show('photo') ? formik.errors.photo : ''}
            onChange={(file) => {
              formik.setFieldValue('photo', file);
              formik.setFieldTouched('photo', true, false);
            }}
          />
          <label htmlFor="profile-name">Full name</label>
          <input id="profile-name" name="name" value={formik.values.name} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('name') ? 'true' : 'false'} />
          {show('name') && <p className="err">{formik.errors.name}</p>}
          <label htmlFor="profile-email">Email</label>
          <input id="profile-email" name="email" type="email" value={formik.values.email} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('email') ? 'true' : 'false'} />
          {show('email') && <p className="err">{formik.errors.email}</p>}
          <label htmlFor="profile-phone">Phone</label>
          <input id="profile-phone" name="phone" type="tel" value={formik.values.phone} onChange={formik.handleChange} onBlur={formik.handleBlur} aria-invalid={show('phone') ? 'true' : 'false'} />
          {show('phone') && <p className="err">{formik.errors.phone}</p>}
          <div className="dash-profile-actions">
            <button className="btn on" type="submit" disabled={formik.isSubmitting}>
              {formik.isSubmitting ? <LoaderInline label="Saving" /> : 'Save changes'}
            </button>
            <button
              type="button"
              className="btn o"
              onClick={() => {
                formik.resetForm();
                setFormError('');
                setEditing(false);
              }}
            >
              Cancel
            </button>
          </div>
          {formError ? <p className="err" role="alert">{formError}</p> : null}
        </form>
      ) : (
        <div className="dash-profile-view">
          <div className="dash-profile-hero">
            <div className="dash-profile-photo">
              {player.avatar ? (
                <img src={avatarUrl(player.avatar)} alt={`${player.name} profile photo`} />
              ) : (
                <span>{(player.name || 'P').slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div className="dash-profile-hero-copy">
              <strong>{player.name}</strong>
              <span>{player.email}</span>
              {!player.avatar ? <p className="dash-hint">No profile photo yet. Use Edit to add one.</p> : null}
            </div>
          </div>
          <dl className="dash-meta">
            <div><dt>Full name</dt><dd>{player.name}</dd></div>
            <div><dt>Email</dt><dd>{player.email}</dd></div>
            <div><dt>Phone</dt><dd>{player.phone}</dd></div>
          </dl>
        </div>
      )}
    </section>
  );
}
