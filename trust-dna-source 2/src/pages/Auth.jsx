import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import PublicHeader from '../components/PublicHeader.jsx';
import { Alert, Button, Field, Loading } from '../components/ui.jsx';
import { supabase, friendlyError } from '../lib/supabase.js';
import { useAuth } from '../lib/auth.jsx';

export default function Auth({ mode }) {
  const register = mode === 'register';
  const { user, loading } = useAuth();
  const location = useLocation();
  const [params] = useSearchParams();
  const invite = params.get('invite');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (user) return <Navigate to={invite ? `/app?invite=${encodeURIComponent(invite)}` : location.state?.from ?? '/app'} replace />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    const found = {};
    const name = form.name.trim(), email = form.email.trim();
    if (register && (name.length < 2 || name.length > 40)) found.name = 'Enter a name of 2 to 40 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) found.email = 'Enter a complete email address.';
    if (register ? form.password.length < 8 : !form.password) found.password = register ? 'Use at least 8 characters.' : 'Enter your password.';
    setErrors(found); setMessage(''); setNotice('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { data, error } = register
        ? await supabase.auth.signUp({ email, password: form.password, options: { data: { display_name: name }, emailRedirectTo: `${window.location.origin}/app` } })
        : await supabase.auth.signInWithPassword({ email, password: form.password });
      if (error) throw error;
      if (register && !data.session) setNotice('Check your inbox and open the confirmation link, then sign in. If you already have an account with this email, sign in instead.');
    } catch (err) { setMessage(friendlyError(err)); }
    setBusy(false);
  };

  return (
    <>
      <PublicHeader />
      <main className="wrap auth">
        <div className="auth-intro">
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Your account is how your family knows an answer is yours. Use a password you do not use anywhere else.' : 'Sign in to answer requests and check on your family space.'}</p>
        </div>
        <form className="panel" onSubmit={submit} noValidate>
          {register && <Field id="name" label="Your name, as family knows you" autoComplete="name" maxLength={40} value={form.name} onChange={set('name')} error={errors.name} />}
          <Field id="email" type="email" label="Email" autoComplete="email" value={form.email} onChange={set('email')} error={errors.email} />
          <Field id="password" type="password" label="Password" autoComplete={register ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} error={errors.password} hint={register ? 'At least 8 characters.' : undefined} />
          <Alert>{message}</Alert><Alert tone="note">{notice}</Alert>
          <Button type="submit" busy={busy} className="btn-block btn-lg">{register ? 'Create account' : 'Sign in'}</Button>
          <p className="swap">{register ? <>Already registered? <Link to={`/login${location.search}`}>Sign in</Link></> : <>New here? <Link to={`/register${location.search}`}>Create an account</Link></>}</p>
        </form>
      </main>
    </>
  );
}
