import { useState } from 'react';

type StatusStateProps = { state?: string; what?: string };

const COPY: Record<string, { title: string; text: string; action: string }> = {
  empty: { title: 'Nothing here yet', text: 'When you add the first one, it shows up here.', action: 'Add the first one' },
  'no-results': { title: 'No matches', text: 'Try fewer words, or clear the filters.', action: 'Clear filters' },
  error: { title: 'Could not load this', text: 'It may be your connection or our side. Your work is safe.', action: 'Try again' },
  offline: { title: 'You are offline', text: 'This shows again when you are back online.', action: 'Try again' },
  forbidden: { title: 'You do not have access', text: 'Ask an admin on your team to give you access.', action: 'Request access' },
  success: { title: 'All done', text: 'Everything is up to date.', action: 'Back to the list' },
};

/** What a part of the page shows while it loads, has nothing, fails, is offline, is not allowed, or has finished. Pick the state in the inspector. */
export function StatusState({ state = 'empty', what = 'orders' }: StatusStateProps) {
  const [retrying, setRetrying] = useState(false);
  if (state === 'loading')
    return (
      <div className="ui-state" role="status" aria-live="polite">
        <span className="ui-spinner" aria-hidden="true" />
        <p>Loading {what}…</p>
        <div className="ui-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      </div>
    );
  const c = COPY[state] ?? COPY.empty;
  const urgent = state === 'error' || state === 'offline';
  const retry = () => {
    setRetrying(true);
    setTimeout(() => setRetrying(false), 900);
  };
  return (
    <div className={`ui-state ui-state-${state}`} role={urgent ? 'alert' : 'status'}>
      <span className="ui-state-mark" aria-hidden="true">
        <span className={`ui-ico ui-ico-${state === 'success' ? 'check' : state === 'error' || state === 'forbidden' ? 'alert' : 'circle'}`} />
      </span>
      <h3>{c.title.replace('this', what)}</h3>
      <p className="ui-muted">{c.text}</p>
      <button type="button" className="ui-btn ui-btn-outline" disabled={retrying} onClick={urgent ? retry : undefined}>
        {retrying ? 'Trying again…' : c.action}
      </button>
    </div>
  );
}
