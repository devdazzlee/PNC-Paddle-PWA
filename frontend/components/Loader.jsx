/*
 * One spinner, sized for where it sits:
 *   xs 14px  inside small text and links
 *   sm 18px  inside buttons and inputs (takes the button's text colour)
 *   md 28px  a panel or a list that is loading
 *   lg 40px  a whole page that is loading or redirecting
 */
export function Spinner({ size = 'sm', className = '' }) {
  return <span className={`spin spin-${size}${className ? ` ${className}` : ''}`} aria-hidden="true" />;
}

/** Spinner and label for a button or a line of text, e.g. "Saving…". */
export function LoaderInline({ label = 'Please wait', size = 'sm' }) {
  const text = label.endsWith('…') ? label : `${label}…`;
  return (
    <span className="loader-inline" role="status" aria-live="polite">
      <Spinner size={size} />
      <span>{text}</span>
    </span>
  );
}

/** Centred spinner with a short label under it, for a page or a panel. */
export default function Loader({ label = 'Loading', size = 'lg', className = '' }) {
  return (
    <div className={`loader loader-${size}${className ? ` ${className}` : ''}`} role="status" aria-live="polite" aria-busy="true">
      <Spinner size={size} />
      {label ? <p className="loader-label">{label}</p> : null}
    </div>
  );
}
