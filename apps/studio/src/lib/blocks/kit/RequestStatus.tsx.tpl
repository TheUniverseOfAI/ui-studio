import { useEffect, useRef, useState } from 'react';

type RequestStatusProps = { label?: string; timeout?: string; failFirst?: string };
type Phase = 'idle' | 'pending' | 'retrying' | 'done' | 'error' | 'cancelled';

/** Waits ms, or stops early when the request is cancelled. */
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Cancelled', 'AbortError'));
    });
  });

/** Stand-in for your API call: pass the signal to fetch(url, { signal }) so Cancel stops it. */
async function loadReport(attempt: number, failFirst: boolean, signal: AbortSignal): Promise<string> {
  await pause(1200, signal);
  if (failFirst && attempt === 1) throw new Error('The server did not answer.');
  return 'Report for December is ready: 214 orders, $12,480.';
}

/**
 * A request done properly: it shows that it is working, can be cancelled,
 * gives up after a time limit, retries twice with a growing wait, and says
 * plainly what happened.
 */
export function RequestStatus({ label = 'Load the report', timeout = '8', failFirst = 'yes' }: RequestStatusProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);

  const run = async () => {
    const ctrl = new AbortController();
    control.current = ctrl;
    const limit = setTimeout(() => ctrl.abort('timeout'), (Number(timeout) || 8) * 1000);
    setPhase('pending');
    setMessage('');
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const result = await loadReport(attempt, failFirst === 'yes', ctrl.signal);
        clearTimeout(limit);
        setPhase('done');
        setMessage(result);
        return;
      } catch (err) {
        if (ctrl.signal.aborted) {
          clearTimeout(limit);
          setPhase('cancelled');
          setMessage(ctrl.signal.reason === 'timeout' ? 'It took too long, so it was stopped.' : 'Cancelled.');
          return;
        }
        if (attempt === 3) {
          clearTimeout(limit);
          setPhase('error');
          setMessage(`${(err as Error).message} Tried 3 times.`);
          return;
        }
        setPhase('retrying');
        setMessage(`${(err as Error).message} Trying again (${attempt + 1} of 3)…`);
        try {
          await pause(500 * 2 ** (attempt - 1), ctrl.signal);
        } catch {
          clearTimeout(limit);
          setPhase('cancelled');
          setMessage('Cancelled.');
          return;
        }
      }
    }
  };

  const busy = phase === 'pending' || phase === 'retrying';
  return (
    <div className="ui-request">
      <div className="ui-request-actions">
        <button type="button" className="ui-btn ui-btn-primary" disabled={busy} aria-busy={busy} onClick={run}>
          {busy ? 'Loading…' : phase === 'error' || phase === 'cancelled' ? 'Try again' : label}
        </button>
        {busy ? (
          <button type="button" className="ui-btn ui-btn-outline" onClick={() => control.current?.abort()}>
            Cancel
          </button>
        ) : null}
      </div>
      <p className={phase === 'error' ? 'ui-alert' : phase === 'done' ? 'ui-success' : 'ui-muted'} role={phase === 'error' ? 'alert' : 'status'}>
        {message}
      </p>
    </div>
  );
}
