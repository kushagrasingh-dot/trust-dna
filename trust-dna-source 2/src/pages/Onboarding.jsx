import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Field } from '../components/ui.jsx';
import { useFamily } from '../lib/family.jsx';

function Option({ title, text, label, rpcName, arg, button, validate, initial = '', ...input }) {
  const { act } = useFamily();
  const [value, setValue] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const problem = validate(value.trim());
    if (problem) return setError(problem);
    setBusy(true); setError('');
    try { await act(rpcName, { [arg]: value.trim() }); } catch (err) { setError(err.message); }
    setBusy(false);
  };
  return (
    <form className="panel" onSubmit={submit} noValidate>
      <h2>{title}</h2><p>{text}</p>
      <Field id={arg} label={label} value={value} onChange={(e) => setValue(e.target.value)} error={error} {...input} />
      <Button type="submit" busy={busy}>{button}</Button>
    </form>
  );
}

export default function Onboarding() {
  const [params] = useSearchParams();
  const invite = params.get('invite') ?? '';
  return (
    <>
      <h1>Set up your family space</h1>
      <p className="lede">A family space is private. Only people holding its invitation code can join.</p>
      <div className="two">
        <Option title="Start a new one" text="You become the owner and can invite relatives." label="Family name" rpcName="create_family" arg="p_name" button="Create family space" maxLength={50} placeholder="The Deshmukh family"
          validate={(v) => (v.length < 2 ? 'Enter a family name of at least 2 characters.' : '')} />
        <Option title="Join your relatives" text="Ask someone already inside for the invitation code." label="Invitation code" rpcName="join_family" arg="p_code" button="Join family" initial={invite} maxLength={14} placeholder="ABCDE-23456" autoCapitalize="characters" spellCheck={false}
          validate={(v) => (v.replace(/[^a-z0-9]/gi, '').length !== 10 ? 'Invitation codes have 10 characters, like ABCDE-23456.' : '')} />
      </div>
    </>
  );
}
