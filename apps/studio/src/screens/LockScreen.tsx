import { type FormEvent, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { eraseAndStartOver, unlockStudio } from '../store/lock';

/** The passcode screen that shows first while the lock is on. */
export function LockScreen() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await unlockStudio(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setCode('');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="gc app lock-app">
      <main className="lock-screen" id="main">
        <form className="card p-5 grid gap-3 lock-card" onSubmit={submit} aria-labelledby="lock-title">
          <h1 id="lock-title" className="text-xl font-semibold">
            UI Studio is locked
          </h1>
          <p className="text-sm text-muted">Your projects in this browser are encrypted. Enter your passcode to open them.</p>
          <div>
            <label className="label" htmlFor="lock-code">
              Passcode
            </label>
            <input id="lock-code" className="input" type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'lock-error' : undefined} autoFocus required />
            {error ? (
              <p id="lock-error" className="text-sm text-bad mt-1" role="alert">
                {error}
              </p>
            ) : null}
          </div>
          <button type="submit" className="btn btn-primary" disabled={busy || !code}>
            {busy ? 'Opening…' : 'Unlock'}
          </button>
          <button type="button" className="link-btn text-sm" onClick={() => setForgot(true)}>
            Forgot your passcode?
          </button>
        </form>
      </main>
      <Dialog
        open={forgot}
        title="Start over without your projects?"
        onClose={() => setForgot(false)}
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setForgot(false)}>
              Keep trying
            </button>
            <button type="button" className="btn btn-danger" onClick={() => void eraseAndStartOver()}>
              Erase and start over
            </button>
          </>
        }
      >
        <p className="text-sm text-muted">Nobody can open the projects without the passcode, UI Studio included, because there is no account to recover them from. Erasing deletes every project saved in this browser and turns the lock off. Projects you exported as JSON files can be imported again afterwards.</p>
      </Dialog>
    </div>
  );
}
