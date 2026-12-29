import { useId, useState } from 'react';

type CookieConsentProps = { policy?: string };
type Choice = { analytics: boolean; marketing: boolean };

const ROUTER = __ROUTER__;
const KEY = 'cookie-choice';
/** Some browsers (and sandboxed previews) refuse storage; then the banner asks again next visit. */
const saved = (): Choice | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

/** Asks before any optional cookies: accept all, reject all with the same weight, or choose. Load analytics or marketing scripts only when the saved choice allows them. */
export function CookieConsent({ policy = '/privacy' }: CookieConsentProps) {
  const id = useId();
  const [choice, setChoice] = useState<Choice | null>(saved);
  const [custom, setCustom] = useState(false);
  const [draft, setDraft] = useState<Choice>({ analytics: false, marketing: false });
  const save = (c: Choice) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(c));
    } catch {
      // Storage refused: ask again next visit.
    }
    setChoice(c);
  };
  if (choice) return null;
  return (
    <div className="ui-cookies" role="region" aria-labelledby={`${id}-t`}>
      <h2 id={`${id}-t`}>Cookies</h2>
      <p>
        We use cookies that keep the site working. With your OK we also use them to see how the site is used and to show relevant offers. <a href={`${ROUTER ? '#/' : '#'}${policy.replace(/^\//, '')}`}>Read the policy</a>
      </p>
      {custom ? (
        <fieldset className="ui-choice-group">
          <legend>Optional cookies</legend>
          <div className="ui-check">
            <input id={`${id}-a`} type="checkbox" checked={draft.analytics} onChange={(e) => setDraft({ ...draft, analytics: e.target.checked })} />
            <label htmlFor={`${id}-a`}>Analytics: how people use the site</label>
          </div>
          <div className="ui-check">
            <input id={`${id}-m`} type="checkbox" checked={draft.marketing} onChange={(e) => setDraft({ ...draft, marketing: e.target.checked })} />
            <label htmlFor={`${id}-m`}>Marketing: offers on other sites</label>
          </div>
        </fieldset>
      ) : null}
      <div className="ui-cookies-actions">
        <button type="button" className="ui-btn ui-btn-outline" onClick={() => save({ analytics: false, marketing: false })}>
          Reject all
        </button>
        {custom ? (
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => save(draft)}>
            Save choices
          </button>
        ) : (
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => setCustom(true)}>
            Choose
          </button>
        )}
        <button type="button" className="ui-btn ui-btn-outline" onClick={() => save({ analytics: true, marketing: true })}>
          Accept all
        </button>
      </div>
    </div>
  );
}
