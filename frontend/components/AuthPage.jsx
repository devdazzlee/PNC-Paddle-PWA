import Header from './Header';

// Shared layout for login, signup and password pages: the site nav and one centered card.
export default function AuthPage({ children }) {
  return (
    <>
      <Header />
      <main className="auth-page">{children}</main>
    </>
  );
}

// The card itself, used by each form and by the loading skeleton.
export function AuthCard({ title, subtitle, children, as: Tag = 'div', ...rest }) {
  return (
    <Tag className="rf2 glass auth-card" {...rest}>
      <h1>{title}</h1>
      {subtitle ? <p className="auth-sub">{subtitle}</p> : null}
      {children}
    </Tag>
  );
}
