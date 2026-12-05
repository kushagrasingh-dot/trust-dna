import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => active && setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => { active = false; data.subscription.unsubscribe(); };
  }, []);
  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    // Clear this device even if the server could not be reached.
    if (error) await supabase.auth.signOut({ scope: 'local' });
  };
  return (
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading: session === undefined, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
