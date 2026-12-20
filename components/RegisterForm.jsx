'use client';
import { useState } from 'react';

export default function RegisterForm({ slug, name }) {
  const [state, setState] = useState('idle');
  async function submit(e) {
    e.preventDefault();
    setState('sending');
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    try {
      const r = await fetch('/api/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, event: slug }) });
      setState(r.ok ? 'done' : 'error');
    } catch { setState('error'); }
  }
  if (state === 'done') return <p className="ok" role="status">Thank you. Your registration for the {name} has been received. We will email you to confirm your place.</p>;
  return (
    <div className="rf2 glass">
      <label htmlFor="r1">Your name</label><input id="r1" name="name" required autoComplete="name" form="rg" />
      <label htmlFor="r2">Partner name</label><input id="r2" name="partner" required form="rg" />
      <label htmlFor="r3">Email</label><input id="r3" name="email" type="email" required autoComplete="email" form="rg" />
      <label htmlFor="r4">Phone</label><input id="r4" name="phone" type="tel" required autoComplete="tel" form="rg" />
      <button className="btn" type="submit" form="rg" disabled={state === 'sending'}>{state === 'sending' ? 'Sending' : `Register for the ${name}`}</button>
      <p role="status" className="err">{state === 'error' ? 'Something went wrong. Please try again or email us.' : ''}</p>
      <form id="rg" onSubmit={submit} hidden />
    </div>
  );
}
