import { useState } from 'react';
import { Button, ConfirmButton, Alert } from './ui.jsx';
import { countdown, when } from '../lib/time.js';

export const WINDOW_MS = 5 * 60 * 1000;

export function Timer({ expiresAt, now }) {
  const left = Math.min(WINDOW_MS, Math.max(0, new Date(expiresAt).getTime() - now));
  return (
    <div className={`timer ${left < 60000 ? 'timer-low' : ''}`}>
      <div className="timer-track"><div className="timer-fill" style={{ width: `${(left / WINDOW_MS) * 100}%` }} /></div>
      <span className="timer-text"><strong>{countdown(left)}</strong> left</span>
    </div>
  );
}

export function Parties({ from, to, state = 'pending' }) {
  return (
    <div className={`parties parties-${state}`}>
      <span className="party">{from}</span>
      <span className="link-line" aria-hidden="true"><i /></span>
      <span className="party">{to}</span>
    </div>
  );
}

export function Incoming({ request, now, act }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const respond = async (approve) => {
    setBusy(approve ? 'yes' : 'no'); setError('');
    try {
      const r = await act('respond_to_request', { p_request: request.id, p_approve: approve });
      if (r.status === 'expired') setDone('This request expired before your answer arrived.');
    } catch (e) { setError(e.message); }
    setBusy('');
  };
  return (
    <article className="slip slip-incoming">
      <h3>{request.requester_name} is asking you to confirm</h3>
      <blockquote>{request.note}</blockquote>
      <Timer expiresAt={request.expires_at} now={now} />
      <p className="fine">Approve only if this is true and you recognise it. If you did not send that message or call, reject.</p>
      <Alert>{error}</Alert><Alert tone="note">{done}</Alert>
      <div className="actions">
        <ConfirmButton variant="approve" confirmLabel="Press again to approve" busy={busy === 'yes'} disabled={!!busy} onConfirm={() => respond(true)}>Approve</ConfirmButton>
        <Button variant="reject" busy={busy === 'no'} disabled={!!busy} onClick={() => respond(false)}>Reject</Button>
      </div>
    </article>
  );
}

export function Outgoing({ request, now, act }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const withdraw = async () => {
    setBusy(true); setError('');
    try { await act('cancel_request', { p_request: request.id }); } catch (e) { setError(e.message); }
    setBusy(false);
  };
  return (
    <article className="slip">
      <Parties from="You" to={request.recipient_name} />
      <blockquote>{request.note}</blockquote>
      <Timer expiresAt={request.expires_at} now={now} />
      <p className="fine">{request.recipient_name} needs to sign in and answer. Do not act on the message while you wait.</p>
      <Alert>{error}</Alert>
      <div className="actions"><Button variant="quiet" busy={busy} onClick={withdraw}>Withdraw request</Button></div>
    </article>
  );
}

const OUTCOME = {
  approved: (n) => [`${n} approved your request`, 'The answer came from their signed-in account. If anything still feels wrong, call them on a number you already know.'],
  rejected: (n) => [`${n} rejected your request`, 'Do not send money, codes or information. Call them on a number you already know.'],
  expired: (n) => [`${n} did not answer in time`, 'Treat this as unverified. Call them, or send a new request.'],
};

export function Result({ request, onDismiss }) {
  const [title, body] = OUTCOME[request.status](request.recipient_name);
  return (
    <div className={`result result-${request.status}`} role="alert">
      <div>
        <h2>{title}</h2>
        <p>“{request.note}”</p>
        <p>{body}</p>
        {request.responded_at && <p className="fine">{when(request.responded_at)}</p>}
      </div>
      <Button variant="quiet" onClick={onDismiss}>Dismiss</Button>
    </div>
  );
}
