import { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicHeader from '../components/PublicHeader.jsx';
import { Parties } from '../components/Handshake.jsx';
import { Button, Mark } from '../components/ui.jsx';

const DEMO = {
  pending: ['Waiting for Aai', 'Only her signed-in account can answer.'],
  approved: ['Aai approved', 'The request really was from her. When in doubt, still call.'],
  rejected: ['Aai rejected', 'She did not send it. Nothing gets paid.'],
};

function Demo() {
  const [state, setState] = useState('pending');
  return (
    <figure className="demo">
      <div className="sms">
        <span>Message from an unknown number</span>
        <p>“Beta, this is my new number. Send ₹15,000 urgently. Can’t talk right now.”</p>
      </div>
      <div className="slip demo-slip">
        <Parties from="You" to="Aai" state={state} />
        <blockquote>Did you just ask me for ₹15,000 from a new number?</blockquote>
        <div aria-live="polite" className={`demo-out demo-${state}`}><strong>{DEMO[state][0]}</strong><span>{DEMO[state][1]}</span></div>
        <div className="actions">
          {state === 'pending' ? (<>
            <Button variant="approve" onClick={() => setState('approved')}>Approve as Aai</Button>
            <Button variant="reject" onClick={() => setState('rejected')}>Reject as Aai</Button>
          </>) : <Button variant="quiet" onClick={() => setState('pending')}>Replay the example</Button>}
        </div>
      </div>
      <figcaption>An example you can try. Nothing here is sent.</figcaption>
    </figure>
  );
}

export default function Landing() {
  return (
    <>
      <PublicHeader />
      <main>
        <section className="wrap hero">
          <div>
            <h1>Before you send the money, ask the real person.</h1>
            <p className="lede">Voices can be cloned and numbers can be borrowed. TRUST DNA gives your family a private way to check: send a request, and only the relative you named can answer it, from their own account.</p>
            <div className="actions">
              <Link to="/register" className="btn btn-primary btn-lg">Create a family space</Link>
              <Link to="/register" className="btn btn-quiet btn-lg">Join with a code</Link>
            </div>
          </div>
          <Demo />
        </section>

        <section className="band">
          <div className="wrap">
            <h2>How a Trust Handshake works</h2>
            <ol className="steps">
              <li><h3>Gather your family</h3><p>One person creates a family space and shares its invitation code. Each relative joins with their own account.</p></li>
              <li><h3>Ask the question</h3><p>Got a strange message or call? Choose the relative it claims to be from and write what needs confirming.</p></li>
              <li><h3>They answer</h3><p>They sign in and approve or reject. Nobody else can answer, including you and other family members.</p></li>
              <li><h3>Five minutes, then it lapses</h3><p>You see the answer as it arrives. Silence expires the request, and expired means unverified.</p></li>
            </ol>
          </div>
        </section>

        <section className="wrap split">
          <div>
            <h2>What an approval tells you</h2>
            <p>Someone signed in to your relative’s account saw your exact question and said yes, within five minutes. Every request and answer stays in the family’s history.</p>
          </div>
          <div>
            <h2>What it cannot tell you</h2>
            <p>It cannot detect a stolen password or an unlocked phone in the wrong hands, and it cannot tell whether someone is being pressured. For anything large or frightening, also call a number you already trust.</p>
          </div>
        </section>

        <section className="wrap teaser">
          <div>
            <h2>Not sure about a message?</h2>
            <p>Paste it into Message Check. It points out pressure, payment requests, code requests and suspicious links. It is a pattern-based aid, not proof either way, and your text stays in your browser.</p>
          </div>
          <Link to="/check" className="btn btn-primary btn-lg">Check a message</Link>
        </section>
      </main>
      <footer className="foot"><div className="wrap"><span className="brand"><Mark />TRUST DNA</span><span>A hackathon project for safer families. In an emergency or a suspected fraud in India, call 1930.</span></div></footer>
    </>
  );
}
