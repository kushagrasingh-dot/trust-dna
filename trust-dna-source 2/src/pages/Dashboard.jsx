import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Onboarding from './Onboarding.jsx';
import { Alert, Button, Field, Status } from '../components/ui.jsx';
import { Incoming, Outgoing } from '../components/Handshake.jsx';
import { useFamily } from '../lib/family.jsx';
import { when } from '../lib/time.js';

const PROMPTS = ['Did you just ask me for money?', 'Is that new phone number really yours?', 'Was that you who just called me?'];

function Composer({ member, onClose }) {
  const { act } = useFamily();
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => { ref.current?.querySelector('textarea')?.focus(); }, []);
  const send = async (e) => {
    e.preventDefault();
    if (note.trim().length < 3) return setError('Describe what needs confirming in at least 3 characters.');
    setBusy(true); setError('');
    try { await act('create_verification_request', { p_recipient: member.id, p_note: note.trim() }); onClose(); }
    catch (err) { setError(err.message); setBusy(false); }
  };
  return (
    <form className="composer" onSubmit={send} ref={ref} noValidate>
      <Field id="note" as="textarea" rows={3} maxLength={200} label={`What should ${member.name} confirm?`} value={note} onChange={(e) => setNote(e.target.value)} error={error} hint={`${note.length}/200. Your family can see this in its history.`} />
      <div className="chips">{PROMPTS.map((p) => <button type="button" key={p} onClick={() => setNote(p)}>{p}</button>)}</div>
      <div className="actions">
        <Button type="submit" busy={busy}>Send request</Button>
        <Button type="button" variant="quiet" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
}

export default function Dashboard() {
  const { family, members, requests, incoming, outgoing, userId, now, act } = useFamily();
  const [target, setTarget] = useState(null);
  if (!family) return <Onboarding />;
  const others = members.filter((m) => m.id !== userId);
  const recent = requests.slice(0, 6);
  const count = (s) => requests.filter((r) => r.status === s).length;

  return (
    <>
      <div className="page-head">
        <h1>{family.name}</h1>
        <p>{members.length} {members.length === 1 ? 'member' : 'members'}. Recent requests: {count('approved')} approved, {count('rejected')} rejected, {count('expired')} expired.</p>
      </div>

      {incoming.length > 0 && (
        <section aria-label="Requests waiting for you" className="stack">
          <h2>Waiting for your answer</h2>
          {incoming.map((r) => <Incoming key={r.id} request={r} now={now} act={act} />)}
        </section>
      )}
      {outgoing.length > 0 && (
        <section aria-label="Your open requests" className="stack">
          <h2>Your open requests</h2>
          {outgoing.map((r) => <Outgoing key={r.id} request={r} now={now} act={act} />)}
        </section>
      )}

      <div className="columns">
        <section>
          <h2>Members</h2>
          {others.length === 0 && (
            <Alert tone="note">You are the only member so far. <Link to="/app/family">Share your invitation code</Link> to start verifying.</Alert>
          )}
          <ul className="list">
            {members.map((m) => {
              const open = outgoing.some((r) => r.recipient_id === m.id);
              return (
                <li key={m.id}>
                  <div className="row">
                    <span className="avatar" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
                    <div className="grow"><strong>{m.name}</strong><span className="sub">{m.id === userId ? 'You' : m.role === 'owner' ? 'Family owner' : 'Member'}</span></div>
                    {m.id !== userId && (open ? <Status value="pending" /> :
                      <Button variant="quiet" aria-expanded={target === m.id} onClick={() => setTarget(target === m.id ? null : m.id)}>Verify<span className="sr"> {m.name}</span></Button>)}
                  </div>
                  {target === m.id && !open && <Composer member={m} onClose={() => setTarget(null)} />}
                </li>
              );
            })}
          </ul>
        </section>
        <section>
          <div className="section-head"><h2>Verification activity</h2>{requests.length > 0 && <Link to="/app/history">Full history</Link>}</div>
          {recent.length === 0 ? <p className="empty">No requests yet. Choose Verify beside a relative to send the first one.</p> : (
            <ul className="list">
              {recent.map((r) => (
                <li key={r.id}>
                  <div className="row row-top">
                    <div className="grow"><strong>{r.requester_id === userId ? 'You' : r.requester_name} asked {r.recipient_id === userId ? 'you' : r.recipient_name}</strong><span className="sub">{r.note}</span><span className="sub">{when(r.created_at)}</span></div>
                    <Status value={r.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
