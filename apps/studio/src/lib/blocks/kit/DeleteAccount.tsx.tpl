import { type FormEvent, useId, useState } from 'react';

type DeleteAccountProps = { account?: string; days?: string };

/** Closing an account for good: says what happens, offers a copy of the data first, and asks you to type the account name to confirm. There is a grace period to change your mind. */
export function DeleteAccount({ account = 'fernway', days = '14' }: DeleteAccountProps) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed === account) setDone(true);
  };
  if (done)
    return (
      <div className="ui-banner-alert ui-tone-warning" role="status">
        <div className="ui-banner-alert-body">
          <strong>Your account will close in {days} days</strong>
          <span>We emailed you a link to keep it, in case you change your mind before then.</span>
        </div>
        <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setDone(false)}>
          Keep my account
        </button>
      </div>
    );
  return (
    <form className="ui-card ui-danger-zone" onSubmit={submit}>
      <h3>Close your account</h3>
      <ul className="ui-checklist ui-checklist-plain">
        <li>Your projects, files and team settings are removed after {days} days.</li>
        <li>Your team loses access at once.</li>
        <li>Invoices you paid stay available by email, as the law asks.</li>
      </ul>
      <p>
        <a href="__HREF:settings/export__">Download a copy of your data</a> first if you want to keep it.
      </p>
      <div className="ui-field">
        <label htmlFor={`${id}-confirm`}>
          Type <strong>{account}</strong> to confirm
        </label>
        <input id={`${id}-confirm`} className="ui-input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      </div>
      <button type="submit" className="ui-btn ui-btn-danger-solid" disabled={typed !== account}>
        Close my account
      </button>
    </form>
  );
}
