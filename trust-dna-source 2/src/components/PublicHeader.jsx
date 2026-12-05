import { Link } from 'react-router-dom';
import { Brand } from './ui.jsx';
import { useAuth } from '../lib/auth.jsx';

export default function PublicHeader() {
  const { user } = useAuth();
  return (
    <header className="public-head">
      <div className="wrap topbar-in">
        <Brand />
        <div className="head-links">
          <Link to="/check" className="hide-sm">Message check</Link>
          {user ? <Link to="/app" className="btn btn-primary">Open dashboard</Link> : (<>
            <Link to="/login">Sign in</Link>
            <Link to="/register" className="btn btn-primary">Create account</Link>
          </>)}
        </div>
      </div>
    </header>
  );
}
