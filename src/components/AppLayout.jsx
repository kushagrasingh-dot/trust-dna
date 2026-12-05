import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Brand, Button, Alert, Loading } from './ui.jsx';
import { Result } from './Handshake.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useFamily } from '../lib/family.jsx';

export default function AppLayout() {
  const { signOut, user } = useAuth();
  const { loading, family, error, refresh, incoming, results, dismissResult, me } = useFamily();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    document.title = incoming.length ? `(${incoming.length}) Answer needed — TRUST DNA` : 'TRUST DNA — Family identity verification';
  }, [incoming.length]);

  const logout = async () => { setLeaving(true); await signOut(); navigate('/', { replace: true }); };

  return (
    <div className="app">
      <header className="topbar">
        <div className="wrap topbar-in">
          <Brand to="/app" />
          <nav aria-label="Main">
            <NavLink to="/app" end>Dashboard</NavLink>
            <NavLink to="/app/history">History</NavLink>
            <NavLink to="/app/check">Message check</NavLink>
            <NavLink to="/app/family">Family</NavLink>
          </nav>
          <div className="who">
            <span>{me?.name ?? user?.user_metadata?.display_name ?? user?.email}</span>
            <Button variant="onDark" busy={leaving} onClick={logout}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="wrap page">
        {error && <Alert>{error} <button className="textlink" onClick={refresh}>Retry now</button></Alert>}
        {results.map((r) => <Result key={r.id} request={r} onDismiss={() => dismissResult(r.id)} />)}
        {incoming.length > 0 && pathname !== '/app' && (
          <Alert tone="pending">
            {incoming.length === 1 ? `${incoming[0].requester_name} is waiting for your answer.` : `${incoming.length} requests are waiting for your answer.`}{' '}
            <Link to="/app">Answer now</Link>
          </Alert>
        )}
        {loading ? <Loading label="Loading your family space" /> : !family && error ? null : <Outlet />}
      </main>
    </div>
  );
}
