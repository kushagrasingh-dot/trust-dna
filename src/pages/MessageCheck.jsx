import { useState } from 'react';
import { Alert, Button, Field } from '../components/ui.jsx';
import { checkMessage } from '../lib/messageCheck.js';

const LEVELS = {
  none: ['No warning patterns found', 'This does not mean the message is safe. A careful scam can avoid every pattern.'],
  some: ['One thing to look at', 'Common in ordinary messages too. Check the context.'],
  caution: ['Several warning signs', 'Confirm with the person before doing anything it asks.'],
  high: ['Many warning signs', 'Do not pay, share codes or open links until you have confirmed it another way.'],
};
const SAMPLE = "Hi, this is my new number. Urgent! Send ₹20,000 right now, I'm at the hospital. Don't tell Dad.";

export default function MessageCheck() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const run = (e) => {
    e.preventDefault();
    if (text.trim().length < 5) { setResult(null); return setError('Paste a message of at least 5 characters.'); }
    setError(''); setResult(checkMessage(text));
  };
  return (
    <>
      <div className="page-head"><h1>Message check</h1><p>Paste a text, email or chat message to see which parts deserve a second look.</p></div>
      <Alert tone="note"><strong>These results are heuristic, not proof of fraud.</strong> The check matches common phrases, mostly in English with a little Hinglish. It can flag honest messages and miss dishonest ones. Your text is not sent or saved.</Alert>
      <div className="columns">
        <form onSubmit={run} className="panel" noValidate>
          <Field id="msg" as="textarea" rows={9} maxLength={4000} label="Message" value={text} error={error} onChange={(e) => { setText(e.target.value); setResult(null); }} />
          <div className="actions">
            <Button type="submit">Check message</Button>
            <Button type="button" variant="quiet" onClick={() => { setText(SAMPLE); setResult(null); setError(''); }}>Use an example</Button>
          </div>
        </form>
        <section aria-live="polite">
          {!result ? <p className="empty">Results appear here after you check a message.</p> : (<>
            <div className={`verdict verdict-${result.level}`}><h2>{LEVELS[result.level][0]}</h2><p>{LEVELS[result.level][1]}</p></div>
            {result.found.length > 0 && (<>
              <p className="marked">{result.segments.map((s, i) => (s.flag ? <mark key={i}>{s.text}</mark> : <span key={i}>{s.text}</span>))}</p>
              <ul className="list">{result.found.map((f) => <li key={f.id}><div><strong>{f.title}</strong><span className="sub">{f.why}</span><span className="sub">Matched: {f.matches.map((m) => `“${m}”`).join(', ')}</span></div></li>)}</ul>
            </>)}
            <p className="fine">If it claims to be family, send them a Trust Handshake or call a number you already know. To report fraud in India, call 1930 or visit cybercrime.gov.in.</p>
          </>)}
        </section>
      </div>
    </>
  );
}
