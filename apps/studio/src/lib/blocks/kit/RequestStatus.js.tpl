import { h } from '../lib/dom.js';

/** Waits ms, or stops early when the request is cancelled. */
const pause = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new DOMException('Cancelled', 'AbortError'));
    });
  });

/** Stand-in for your API call: pass the signal to fetch(url, { signal }) so Cancel stops it. */
async function loadReport(attempt, failFirst, signal) {
  await pause(1200, signal);
  if (failFirst && attempt === 1) throw new Error('The server did not answer.');
  return 'Report for December is ready: 214 orders, $12,480.';
}

/**
 * A request done properly: it shows that it is working, can be cancelled,
 * gives up after a time limit, retries twice with a growing wait, and says
 * plainly what happened.
 */
export function RequestStatus({ label = 'Load the report', timeout = '8', failFirst = 'yes' } = {}) {
  let control = null;
  const go = h('button', { type: 'button', class: 'ui-btn ui-btn-primary' }, label);
  const cancel = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', hidden: true, onclick: () => control?.abort() }, 'Cancel');
  const out = h('p', { class: 'ui-muted', role: 'status' });
  const show = (phase, message) => {
    const busy = phase === 'pending' || phase === 'retrying';
    go.disabled = busy;
    go.setAttribute('aria-busy', String(busy));
    go.textContent = busy ? 'Loading…' : phase === 'error' || phase === 'cancelled' ? 'Try again' : label;
    cancel.hidden = !busy;
    out.className = phase === 'error' ? 'ui-alert' : phase === 'done' ? 'ui-success' : 'ui-muted';
    out.setAttribute('role', phase === 'error' ? 'alert' : 'status');
    out.textContent = message;
  };
  go.addEventListener('click', async () => {
    const ctrl = new AbortController();
    control = ctrl;
    const limit = setTimeout(() => ctrl.abort('timeout'), (Number(timeout) || 8) * 1000);
    show('pending', '');
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const result = await loadReport(attempt, failFirst === 'yes', ctrl.signal);
        clearTimeout(limit);
        show('done', result);
        return;
      } catch (err) {
        if (ctrl.signal.aborted) {
          clearTimeout(limit);
          show('cancelled', ctrl.signal.reason === 'timeout' ? 'It took too long, so it was stopped.' : 'Cancelled.');
          return;
        }
        if (attempt === 3) {
          clearTimeout(limit);
          show('error', `${err.message} Tried 3 times.`);
          return;
        }
        show('retrying', `${err.message} Trying again (${attempt + 1} of 3)…`);
        try {
          await pause(500 * 2 ** (attempt - 1), ctrl.signal);
        } catch {
          clearTimeout(limit);
          show('cancelled', 'Cancelled.');
          return;
        }
      }
    }
  });
  return h('div', { class: 'ui-request' }, h('div', { class: 'ui-request-actions' }, go, cancel), out);
}
