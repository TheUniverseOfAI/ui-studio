import { type FormEvent, useId, useState } from 'react';

type MfaSetupProps = { app?: string };

/** Stand-in secret and codes: your server makes the real ones and checks the code. Never make them in the browser for real use. */
const SECRET = 'JBSW Y3DP EHPK 3PXP';
const BACKUP = ['4F7K-29QD', '8MZP-3XTA', 'Q2RV-7HN5', 'C9WE-4LJB', 'T6YS-1KGU', 'N3DF-8PRQ'];

/** Turning on two-step sign-in: add the key to an authenticator app, prove it works with a code, then keep the backup codes. */
export function MfaSetup({ app = 'Acme' }: MfaSetupProps) {
  const id = useId();
  const [step, setStep] = useState<'key' | 'codes' | 'done'>('key');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const verify = (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6 digits your app shows.');
    setError('');
    setStep('codes');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(BACKUP.join('\n'));
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  if (step === 'done')
    return (
      <div className="ui-form ui-form-wide" role="status">
        <h2>Two-step sign-in is on</h2>
        <p className="ui-muted">Next time you sign in to {app}, you will be asked for a code from your app.</p>
      </div>
    );
  if (step === 'codes')
    return (
      <div className="ui-form ui-form-wide">
        <h2>Save your backup codes</h2>
        <p className="ui-muted">Each code works once, if you lose your phone. Keep them somewhere safe, like a password manager.</p>
        <ul className="ui-codes">
          {BACKUP.map((c) => (
            <li key={c}>
              <code>{c}</code>
            </li>
          ))}
        </ul>
        <div className="ui-form-actions">
          <button type="button" className="ui-btn ui-btn-outline" onClick={copy}>
            {copied ? 'Copied' : 'Copy codes'}
          </button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => setStep('done')}>
            I saved them
          </button>
        </div>
        <p className="ui-sr-only" role="status">
          {copied ? 'Backup codes copied.' : ''}
        </p>
      </div>
    );
  return (
    <form className="ui-form ui-form-wide" onSubmit={verify} noValidate>
      <h2>Turn on two-step sign-in</h2>
      <ol className="ui-mfa-steps">
        <li>Open an authenticator app, like 1Password, Google Authenticator or Authy.</li>
        <li>
          Add a new account and type this key: <code className="ui-mfa-key">{SECRET}</code>
        </li>
        <li>Enter the 6-digit code it shows.</li>
      </ol>
      <div className="ui-field">
        <label htmlFor={`${id}-code`}>Code from your app</label>
        <input id={`${id}-code`} className="ui-input ui-code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
        {error ? (
          <p id={`${id}-error`} className="ui-field-error">
            {error}
          </p>
        ) : null}
      </div>
      <button type="submit" className="ui-btn ui-btn-primary">
        Check the code
      </button>
    </form>
  );
}
