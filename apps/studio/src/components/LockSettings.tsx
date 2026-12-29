import { type FormEvent, useState } from 'react';
import { MIN_PASSCODE } from '../lib/vault';
import { changeStudioPasscode, lockNow, setAutoLock, turnOffLock, turnOnLock, useLock } from '../store/lock';

const AUTO = [
  [0, 'Only when I reload or close the tab'],
  [5, 'After 5 minutes without use'],
  [15, 'After 15 minutes without use'],
  [30, 'After 30 minutes without use'],
  [60, 'After an hour without use'],
] as const;

type Mode = 'idle' | 'change' | 'off';

/** Settings for the passcode lock: turn it on, lock now, change the passcode, set the timer, turn it off. */
export function LockSettings() {
  const meta = useLock((s) => s.meta);
  const [mode, setMode] = useState<Mode>('idle');
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [auto, setAuto] = useState(15);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const reset = () => {
    setA('');
    setB('');
    setC('');
    setError('');
    setMode('idle');
  };
  const run = async (e: FormEvent, fn: () => Promise<void>, done: string) => {
    e.preventDefault();
    setError('');
    setNote('');
    setBusy(true);
    try {
      await fn();
      reset();
      setNote(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  const mismatch = (x: string, y: string) => (x.length < MIN_PASSCODE ? `Use at least ${MIN_PASSCODE} characters.` : x !== y ? 'The two passcodes are not the same.' : '');
  const err = error ? (
    <p id="lock-set-error" className="text-sm text-bad" role="alert">
      {error}
    </p>
  ) : null;
  const field = (id: string, label: string, value: string, set: (v: string) => void, complete: string) => (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" type="password" autoComplete={complete} value={value} onChange={(e) => set(e.target.value)} aria-describedby={error ? 'lock-set-error' : undefined} required />
    </div>
  );
  return (
    <section className="card p-5 grid gap-3" aria-labelledby="set-lock">
      <h2 id="set-lock" className="font-semibold">
        Passcode lock
      </h2>
      <p className="text-sm text-muted">
        {meta
          ? 'On. Your projects are encrypted in this browser, and UI Studio asks for the passcode each time it opens.'
          : 'Lock UI Studio on this device with a passcode. Your projects are then encrypted in this browser (AES-GCM, with a key that only the passcode opens), and the studio asks for the passcode each time it opens.'}{' '}
        A forgotten passcode cannot be recovered. Sign-in with an account, GitHub or Google, sync across devices and recovery need a server, which UI Studio does not have yet. JSON files you export are not encrypted.
      </p>
      {note ? (
        <p className="text-sm" role="status">
          {note}
        </p>
      ) : null}
      {!meta ? (
        <form className="lock-form" onSubmit={(e) => run(e, () => (mismatch(a, b) ? Promise.reject(new Error(mismatch(a, b))) : turnOnLock(a, auto)), 'The lock is on, and every project is encrypted.')}>
          {field('lock-new', `New passcode (at least ${MIN_PASSCODE} characters)`, a, setA, 'new-password')}
          {field('lock-again', 'The same passcode again', b, setB, 'new-password')}
          <div>
            <label className="label" htmlFor="lock-auto">
              Lock by itself
            </label>
            <select id="lock-auto" className="input" value={auto} onChange={(e) => setAuto(Number(e.target.value))}>
              {AUTO.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          {err}
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Encrypting…' : 'Turn on the lock'}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="flex wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void lockNow()}>
              Lock now
            </button>
            <button type="button" className="btn btn-outline" aria-expanded={mode === 'change'} onClick={() => (mode === 'change' ? reset() : (reset(), setMode('change')))}>
              Change passcode
            </button>
            <button type="button" className="btn btn-outline" aria-expanded={mode === 'off'} onClick={() => (mode === 'off' ? reset() : (reset(), setMode('off')))}>
              Turn off the lock
            </button>
          </div>
          <div className="lock-form">
            <div>
              <label className="label" htmlFor="lock-auto-on">
                Lock by itself
              </label>
              <select id="lock-auto-on" className="input" value={meta.autoLock} onChange={(e) => setAutoLock(Number(e.target.value))}>
                {AUTO.map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {mode === 'change' ? (
            <form className="lock-form" onSubmit={(e) => run(e, () => (mismatch(b, c) ? Promise.reject(new Error(mismatch(b, c))) : changeStudioPasscode(a, b)), 'The passcode is changed.')}>
              {field('lock-cur', 'Current passcode', a, setA, 'current-password')}
              {field('lock-next', 'New passcode', b, setB, 'new-password')}
              {field('lock-next2', 'The new passcode again', c, setC, 'new-password')}
              {err}
              <div>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  Change passcode
                </button>
              </div>
            </form>
          ) : null}
          {mode === 'off' ? (
            <form className="lock-form" onSubmit={(e) => run(e, () => turnOffLock(a), 'The lock is off. Projects are saved unencrypted again.')}>
              {field('lock-off', 'Current passcode', a, setA, 'current-password')}
              {err}
              <div>
                <button type="submit" className="btn btn-danger" disabled={busy}>
                  {busy ? 'Saving…' : 'Turn off and decrypt'}
                </button>
              </div>
            </form>
          ) : null}
        </>
      )}
    </section>
  );
}
