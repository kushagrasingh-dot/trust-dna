import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Loading, Status } from '../components/ui.jsx';
import { supabase, friendlyError } from '../lib/supabase.js';
import { useFamily } from '../lib/family.jsx';
import { when } from '../lib/time.js';

const FILTERS = [['all', 'Everything'], ['requested', 'Requests'], ['approved', 'Approvals'], ['rejected', 'Rejections'], ['expired', 'Expirations'], ['cancelled', 'Withdrawn']];
const SENTENCE = {
  requested: (e) => `${e.requester_name} asked ${e.recipient_name} to confirm`,
  approved: (e) => `${e.recipient_name} approved ${e.requester_name}’s request`,
  rejected: (e) => `${e.recipient_name} rejected ${e.requester_name}’s request`,
  expired: (e) => `${e.requester_name}’s request to ${e.recipient_name} expired`,
  cancelled: (e) => `The request from ${e.requester_name} to ${e.recipient_name} was withdrawn`,
};

export default function History() {
  const { family, requests } = useFamily();
  const [filter, setFilter] = useState('all');
  const [limit, setLimit] = useState(50);
  const [state, setState] = useState({ loading: true, events: [], error: '' });
  const version = requests.map((r) => r.id + r.status).join();

  useEffect(() => {
    if (!family) return undefined;
    let alive = true;
    (async () => {
      await supabase.rpc('expire_stale_requests');
      let q = supabase.from('activity_events').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
      if (filter !== 'all') q = q.eq('type', filter);
      const { data, error } = await q;
      if (alive) setState((s) => ({ loading: false, events: error ? s.events : data, error: error ? friendlyError(error) : '' }));
    })();
    return () => { alive = false; };
  }, [family?.id, filter, limit, version]);

  if (!family) return <p className="empty">History begins once you have a family space. <Link to="/app">Set one up</Link>.</p>;
  return (
    <>
      <div className="page-head"><h1>Activity history</h1><p>A permanent record for {family.name}. Entries cannot be edited or deleted from the app.</p></div>
      <div className="filters" role="group" aria-label="Filter history">
        {FILTERS.map(([k, label]) => <button key={k} aria-pressed={filter === k} onClick={() => { setFilter(k); setState((s) => ({ ...s, loading: true })); }}>{label}</button>)}
      </div>
      <Alert>{state.error}</Alert>
      {state.loading ? <Loading label="Loading history" /> : state.events.length === 0 ? <p className="empty">Nothing recorded here yet.</p> : (
        <ol className="list timeline">
          {state.events.map((e) => (
            <li key={e.id}>
              <div className="row row-top">
                <time dateTime={e.created_at}>{when(e.created_at)}</time>
                <div className="grow"><strong>{SENTENCE[e.type](e)}</strong><span className="sub">{e.note}</span></div>
                <Status value={e.type} />
              </div>
            </li>
          ))}
        </ol>
      )}
      {!state.loading && state.events.length === limit && <button className="btn btn-quiet" onClick={() => setLimit(limit + 50)}>Show older entries</button>}
    </>
  );
}
