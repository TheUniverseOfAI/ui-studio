import { useState } from 'react';

type SignOutProps = { label?: string; keys?: string };

/** Signs out: clears what this app keeps in the browser (the keys you list, comma separated), then shows a signed-out page with a way back in. Tell your server too. */
export function SignOut({ label = 'Sign out', keys = 'session, token' }: SignOutProps) {
  const [done, setDone] = useState(false);
  const signOut = () => {
    for (const k of keys.split(',').map((s) => s.trim()).filter(Boolean)) {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch {
        // Storage refused: nothing was kept there.
      }
    }
    setDone(true);
  };
  if (done)
    return (
      <div className="ui-form ui-center" role="status">
        <h2>You are signed out</h2>
        <p className="ui-muted">You can close this tab, or sign in again.</p>
        <a className="ui-btn ui-btn-primary" href="__HREF:sign-in__">
          Sign in again
        </a>
      </div>
    );
  return (
    <button type="button" className="ui-btn ui-btn-outline" onClick={signOut}>
      {label}
    </button>
  );
}
