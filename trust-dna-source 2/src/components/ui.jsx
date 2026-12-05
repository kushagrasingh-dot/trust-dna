import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 24 28" aria-hidden="true">
      <path d="M4 2c0 12 16 12 16 24M20 2c0 12-16 12-16 24" fill="none" stroke="currentColor" strokeWidth="2" />
      <path className="mark-rung" d="M7 7h10M7 21h10" strokeWidth="1.6" />
    </svg>
  );
}
export const Brand = ({ to = '/' }) => <Link to={to} className="brand"><Mark />TRUST DNA</Link>;

export function Button({ busy, children, variant = 'primary', className = '', ...props }) {
  return (
    <button {...props} className={`btn btn-${variant} ${className}`} disabled={busy || props.disabled} aria-busy={busy || undefined}>
      {busy && <span className="spinner" aria-hidden="true" />}{children}
    </button>
  );
}

// Destructive or consequential actions ask for a second, deliberate press.
export function ConfirmButton({ confirmLabel, onConfirm, children, ...props }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return undefined;
    const t = setTimeout(() => setArmed(false), 5000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <Button type="button" {...props} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      {armed ? confirmLabel : children}
    </Button>
  );
}

export const Alert = ({ children, tone = 'error' }) =>
  children ? <div className={`alert alert-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>{children}</div> : null;

export const Loading = ({ label = 'Loading' }) => (
  <div className="loading" role="status"><span className="spinner" aria-hidden="true" />{label}…</div>
);

export function Field({ label, hint, error, id, as: Tag = 'input', ...props }) {
  const note = error || hint;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-invalid={error ? true : undefined} aria-describedby={note ? `${id}-note` : undefined} {...props} />
      {note && <p id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{note}</p>}
    </div>
  );
}

const LABELS = { pending: 'Waiting', approved: 'Approved', rejected: 'Rejected', expired: 'Expired', cancelled: 'Withdrawn', requested: 'Requested' };
export const Status = ({ value }) => <span className={`status status-${value}`}>{LABELS[value] ?? value}</span>;
