export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function when(iso) {
  const d = new Date(iso);
  const today = d.toDateString() === new Date().toDateString();
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return today ? `Today, ${time}` : `${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`;
}
// A pending request whose window has closed reads as expired, even before the server records it.
export function effectiveStatus(r, now) {
  return r.status === 'pending' && new Date(r.expires_at).getTime() <= now ? 'expired' : r.status;
}
