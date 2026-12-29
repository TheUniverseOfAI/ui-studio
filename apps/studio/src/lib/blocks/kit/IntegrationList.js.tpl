import { h } from '../lib/dom.js';

const START = [
  { id: 'slack', name: 'Slack', text: 'Post new orders to a channel.', connected: true },
  { id: 'stripe', name: 'Stripe', text: 'Take card payments and send receipts.', connected: true },
  { id: 'mailchimp', name: 'Mailchimp', text: 'Add customers to your newsletter.', connected: false },
  { id: 'sheets', name: 'Google Sheets', text: 'Copy each order to a spreadsheet.', connected: false },
];

/** The services this app talks to: connect or disconnect each one, with a confirm before disconnecting. Connecting opens the service's own sign-in in your real app; here it is a stand-in. */
export function IntegrationList({ heading = 'Integrations' } = {}) {
  const apps = START.map((a) => ({ ...a }));
  let confirm = null;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const grid = h('ul', { class: 'ui-collection-grid' });
  const set = (a, connected) => {
    a.connected = connected;
    confirm = null;
    status.textContent = `${a.name} ${connected ? 'connected' : 'disconnected'}.`;
    render();
  };
  function render() {
    grid.replaceChildren(
      ...apps.map((a) =>
        h(
          'li',
          { class: 'ui-card ui-integration' },
          h('div', { class: 'ui-integration-head' }, h('span', { class: 'ui-shell-initial', 'aria-hidden': 'true' }, a.name[0]), h('h3', {}, a.name), a.connected ? h('span', { class: 'ui-badge' }, 'Connected') : null),
          h('p', {}, a.text),
          confirm === a.id
            ? h('div', { class: 'ui-integration-confirm', role: 'group', 'aria-label': `Disconnect ${a.name}?` }, h('span', {}, `Stop syncing with ${a.name}?`), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { confirm = null; render(); } }, 'Keep'), h('button', { type: 'button', class: 'ui-btn ui-btn-danger-solid ui-btn-sm', onclick: () => set(a, false) }, 'Disconnect'))
            : a.connected
              ? h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { confirm = a.id; render(); } }, 'Disconnect', h('span', { class: 'ui-sr-only' }, ` ${a.name}`))
              : h('button', { type: 'button', class: 'ui-btn ui-btn-primary ui-btn-sm', onclick: () => set(a, true) }, 'Connect', h('span', { class: 'ui-sr-only' }, ` ${a.name}`)),
        ),
      ),
    );
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('h2', { class: 'ui-section-title' }, heading), status, grid));
}
