import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const configured = Boolean(url && key);
export const supabase = configured ? createClient(url, key) : null;

export function friendlyError(error) {
  const m = error?.message || String(error || '');
  if (/failed to fetch|networkerror|load failed/i.test(m)) return 'Cannot reach the server. Check your connection and try again.';
  if (/invalid login credentials/i.test(m)) return 'That email and password do not match an account.';
  if (/already registered|already been registered/i.test(m)) return 'An account with this email already exists. Sign in instead.';
  if (/email not confirmed/i.test(m)) return 'Confirm your email address first. Check your inbox for the link.';
  if (/rate limit/i.test(m)) return 'Too many attempts. Wait a few minutes and try again.';
  if (/not authorized/i.test(m) && /email/i.test(m)) return 'This server cannot send email to that address yet. The site owner needs to turn off email confirmation.';
  if (/jwt expired/i.test(m)) return 'Your session ended. Sign in again.';
  return m || 'Something went wrong. Try again.';
}

export async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new Error(friendlyError(error));
  return data;
}
