import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/instrument-sans';
import './styles.css';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { FamilyProvider } from './lib/family.jsx';
import { configured } from './lib/supabase.js';
import { Loading } from './components/ui.jsx';
import AppLayout from './components/AppLayout.jsx';
import PublicHeader from './components/PublicHeader.jsx';
import Landing from './pages/Landing.jsx';
import Auth from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import History from './pages/History.jsx';
import Family from './pages/Family.jsx';
import MessageCheck from './pages/MessageCheck.jsx';

function Protected() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Checking your session" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <FamilyProvider key={user.id} userId={user.id}><AppLayout /></FamilyProvider>;
}

const PublicCheck = () => <><PublicHeader /><main className="wrap page"><MessageCheck /></main></>;
const Missing = () => <><PublicHeader /><main className="wrap page"><h1>Page not found</h1><p><Link to="/">Go to the home page</Link></p></main></>;

const root = createRoot(document.getElementById('root'));
if (!configured) {
  root.render(<main className="wrap page"><h1>Setup needed</h1><p>The database address and publishable key are missing from this build.</p></main>);
} else {
  root.render(
    <StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Auth key="login" mode="login" />} />
            <Route path="/register" element={<Auth key="register" mode="register" />} />
            <Route path="/check" element={<PublicCheck />} />
            <Route path="/app" element={<Protected />}>
              <Route index element={<Dashboard />} />
              <Route path="history" element={<History />} />
              <Route path="check" element={<MessageCheck />} />
              <Route path="family" element={<Family />} />
            </Route>
            <Route path="*" element={<Missing />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </StrictMode>,
  );
}
