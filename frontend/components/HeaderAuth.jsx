'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from './AuthProvider';
import { LoaderInline } from './Loader';

export default function HeaderAuth() {
  const { status, logout, signingOut } = useAuth();
  const pathname = usePathname();
  const onDashboard = pathname === '/dashboard' || pathname?.startsWith('/dashboard/');

  if (status === 'loading') {
    return (
      <div className="auth-actions" aria-hidden="true">
        <span className="sk sk-btn sk-btn-login" />
      </div>
    );
  }

  if (status === 'authenticated') {
    return (
      <div className={`auth-actions${onDashboard ? ' is-dash' : ''}`}>
        {!onDashboard ? <Link className="btn o auth-dash" href="/dashboard">Dashboard</Link> : null}
        <button className="btn o auth-out" type="button" onClick={() => logout()} disabled={signingOut} aria-busy={signingOut}>
          {signingOut ? <LoaderInline label="Logging out" /> : 'Logout'}
        </button>
      </div>
    );
  }

  return <Link className="btn o" href="/login">Login</Link>;
}
