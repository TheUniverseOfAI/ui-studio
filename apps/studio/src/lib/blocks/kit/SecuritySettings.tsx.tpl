import { type FormEvent, useId, useState } from 'react';

type SecuritySettingsProps = { heading?: string };
type Session = { id: string; device: string; place: string; last: string; current?: boolean };

const SESSIONS: Session[] = [
  { id: 's1', device: 'Chrome on Mac', place: 'Austin, US', last: 'Now', current: true },
  { id: 's2', device: 'Safari on iPhone', place: 'Austin, US', last: '2 hours ago' },
  { id: 's3', device: 'Firefox on Windows', place: 'Lisbon, PT', last: '3 days ago' },
];

/** Password, two-step sign-in and where you are signed in, with a way to sign out of other devices. The calls to your server are stand-ins. */
export function SecuritySettings({ heading = 'Security' }: SecuritySettingsProps) {
  const id = useId();
  const [sessions, setSessions] = useState(SESSIONS);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const change = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = String(f.get('next') ?? '');
    if (next.length < 12) return setError('Use at least 12 characters.');
    if (next !== String(f.get('again') ?? '')) return setError('The two new passwords do not match.');
    setError('');
    setMsg('Password changed. Other devices stay signed in until you sign them out.');
    e.currentTarget.reset();
  };
  const signOut = (s: Session) => {
    setSessions(sessions.filter((x) => x.id !== s.id));
    setMsg(`Signed out of ${s.device}.`);
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow ui-settings">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        {msg ? <p className="ui-success">{msg}</p> : null}
        <form className="ui-card ui-settings-card" onSubmit={change} noValidate>
          <h3>Password</h3>
          <div className="ui-field">
            <label htmlFor={`${id}-now`}>Current password</label>
            <input id={`${id}-now`} name="now" className="ui-input" type="password" autoComplete="current-password" required />
          </div>
          <div className="ui-field">
            <label htmlFor={`${id}-next`}>New password</label>
            <p id={`${id}-rule`} className="ui-hint">
              At least 12 characters. A short sentence works well.
            </p>
            <input id={`${id}-next`} name="next" className="ui-input" type="password" autoComplete="new-password" aria-describedby={`${id}-rule`} required />
          </div>
          <div className="ui-field">
            <label htmlFor={`${id}-again`}>New password again</label>
            <input id={`${id}-again`} name="again" className="ui-input" type="password" autoComplete="new-password" required />
          </div>
          {error ? (
            <p className="ui-field-error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="submit" className="ui-btn ui-btn-primary">
            Change password
          </button>
        </form>
        <div className="ui-card ui-settings-card">
          <h3>Two-step sign-in</h3>
          <p>
            <span className="ui-badge">Off</span> Ask for a code from your phone as well as your password.
          </p>
          <a className="ui-btn ui-btn-outline" href="__HREF:settings/two-step__">
            Turn on
          </a>
        </div>
        <div className="ui-card ui-settings-card">
          <h3>Where you are signed in</h3>
          <ul className="ui-rows">
            {sessions.map((s) => (
              <li key={s.id} className="ui-row">
                <span>
                  <strong>{s.device}</strong>
                  <br />
                  <span className="ui-muted">
                    {s.place} · {s.last}
                  </span>
                </span>
                {s.current ? (
                  <span className="ui-badge">This device</span>
                ) : (
                  <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => signOut(s)}>
                    Sign out<span className="ui-sr-only"> of {s.device}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          {sessions.length > 1 ? (
            <button
              type="button"
              className="ui-btn ui-btn-outline"
              onClick={() => {
                setSessions(sessions.filter((s) => s.current));
                setMsg('Signed out of every other device.');
              }}
            >
              Sign out of all other devices
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
