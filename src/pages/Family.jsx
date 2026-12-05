import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, ConfirmButton } from '../components/ui.jsx';
import { useFamily } from '../lib/family.jsx';

export default function Family() {
  const { family, members, me, userId, act } = useFamily();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  if (!family) return <p className="empty">You are not in a family space yet. <Link to="/app">Create or join one</Link>.</p>;
  const owner = me?.role === 'owner';

  const run = async (key, name, args, done) => {
    setBusy(key); setError(''); setNotice('');
    try { await act(name, args); setNotice(done); } catch (e) { setError(e.message); }
    setBusy('');
  };
  const copy = async (text, done) => {
    setError('');
    try { await navigator.clipboard.writeText(text); setNotice(done); }
    catch { setError('Copying is blocked in this browser. Select the code and copy it by hand.'); }
  };

  return (
    <>
      <div className="page-head"><h1>{family.name}</h1><p>Invite relatives and manage who belongs.</p></div>
      <Alert>{error}</Alert><Alert tone="note">{notice}</Alert>
      <div className="columns">
        <section className="panel">
          <h2>Invitation code</h2>
          <p>Share it only with relatives, in person or on a call you started. Anyone holding it can join.</p>
          <p className="code" data-testid="invite-code">{family.invite_code}</p>
          <div className="actions">
            <Button onClick={() => copy(family.invite_code, 'Code copied.')}>Copy code</Button>
            <Button variant="quiet" onClick={() => copy(`${window.location.origin}/register?invite=${family.invite_code}`, 'Invitation link copied.')}>Copy invitation link</Button>
            {owner && <ConfirmButton variant="quiet" confirmLabel="Press again to replace" busy={busy === 'rotate'} onConfirm={() => run('rotate', 'rotate_invite_code', undefined, 'New code created. The old one no longer works.')}>Replace code</ConfirmButton>}
          </div>
        </section>
        <section>
          <h2>Members</h2>
          <ul className="list">
            {members.map((m) => (
              <li key={m.id}><div className="row">
                <span className="avatar" aria-hidden="true">{m.name.slice(0, 1).toUpperCase()}</span>
                <div className="grow"><strong>{m.name}{m.id === userId ? ' (you)' : ''}</strong><span className="sub">{m.role === 'owner' ? 'Family owner' : 'Member'}</span></div>
                {owner && m.id !== userId && <ConfirmButton variant="quiet" confirmLabel="Press again to remove" busy={busy === m.id} onConfirm={() => run(m.id, 'remove_member', { p_user: m.id }, `${m.name} was removed and the invitation code was replaced.`)}>Remove</ConfirmButton>}
              </div></li>
            ))}
          </ul>
          <div className="leave">
            <p>{members.length === 1 ? 'You are the last member, so leaving deletes this family space and its history.' : owner ? 'If you leave, the longest-standing member becomes owner.' : 'Leaving closes your open requests.'}</p>
            <ConfirmButton variant="reject" confirmLabel="Press again to leave" busy={busy === 'leave'} onConfirm={() => run('leave', 'leave_family', undefined, 'You left the family space.')}>Leave family</ConfirmButton>
          </div>
        </section>
      </div>
    </>
  );
}
