import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase, rpc, friendlyError } from './supabase.js';
import { effectiveStatus } from './time.js';

const FamilyContext = createContext(null);
export const useFamily = () => useContext(FamilyContext);

export function FamilyProvider({ userId, children }) {
  const [data, setData] = useState({ loading: true, family: null, members: [], requests: [] });
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  const [results, setResults] = useState([]);
  const offset = useRef(0);          // server clock minus device clock
  const seq = useRef(0);
  const watching = useRef(new Set()); // my open requests, so we can announce their outcome

  const refresh = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const members = await supabase.from('family_members')
        .select('family_id, user_id, role, joined_at, profiles(display_name)').order('joined_at');
      if (members.error) throw members.error;
      let family = null, requests = [];
      const me = members.data.find((m) => m.user_id === userId);
      if (me) {
        const [f, r] = await Promise.all([
          supabase.from('families').select('id, name, invite_code').eq('id', me.family_id).maybeSingle(),
          supabase.from('verification_requests').select('*').order('created_at', { ascending: false }).limit(100),
        ]);
        if (f.error) throw f.error;
        if (r.error) throw r.error;
        family = f.data; requests = r.data;
      }
      if (mine !== seq.current) return;
      const serverNow = Date.now() + offset.current;
      const announced = [];
      for (const r of requests) {
        if (r.requester_id !== userId) continue;
        const s = effectiveStatus(r, serverNow);
        if (s === 'pending') watching.current.add(r.id);
        else if (watching.current.delete(r.id) && s !== 'cancelled') announced.push({ ...r, status: s });
      }
      if (announced.length) setResults((prev) => [...announced, ...prev.filter((p) => !announced.some((a) => a.id === p.id))]);
      setData({
        loading: false, family, requests,
        members: family ? members.data.map((m) => ({ id: m.user_id, role: m.role, joinedAt: m.joined_at, name: m.profiles?.display_name ?? 'Family member' })) : [],
      });
      setError('');
      if (requests.some((r) => r.status === 'pending' && effectiveStatus(r, serverNow) === 'expired')) {
        await supabase.rpc('expire_stale_requests');
      }
    } catch (e) {
      if (mine !== seq.current) return;
      setError(friendlyError(e));
      setData((d) => ({ ...d, loading: false }));
    }
  }, [userId]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const t0 = Date.now();
      const { data: server } = await supabase.rpc('server_now');
      if (server) offset.current = new Date(server).getTime() - (t0 + Date.now()) / 2;
      if (alive) refresh();
    })();
    // Realtime gives instant updates; polling covers networks that block websockets.
    const channel = supabase.channel(`family-${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'verification_requests' }, refresh)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'family_members' }, refresh)
      .subscribe();
    const poll = setInterval(() => { if (!document.hidden) refresh(); }, 4000);
    const tick = setInterval(() => setNow(Date.now() + offset.current), 500);
    const onVisible = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false; clearInterval(poll); clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  const act = useCallback(async (name, args) => {
    try {
      const out = await rpc(name, args);
      if (name === 'create_verification_request' && out?.id) watching.current.add(out.id);
      return out;
    } finally { await refresh(); }
  }, [refresh]);

  const requests = data.requests.map((r) => ({ ...r, status: effectiveStatus(r, now) }));
  const value = {
    ...data, requests, error, now, userId, refresh, act, results,
    dismissResult: (id) => setResults((p) => p.filter((r) => r.id !== id)),
    me: data.members.find((m) => m.id === userId),
    incoming: requests.filter((r) => r.recipient_id === userId && r.status === 'pending'),
    outgoing: requests.filter((r) => r.requester_id === userId && r.status === 'pending'),
  };
  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
}
