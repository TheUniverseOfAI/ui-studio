import { h, uid } from '../lib/dom.js';

const START = [
  { id: '#2041', subject: 'Refund for a broken vase', status: 'Waiting on you', updated: 'Today' },
  { id: '#2017', subject: 'Change the store name', status: 'Solved', updated: 'Dec 12' },
];

/** Support requests: open a new one with a topic and details, and follow the ones you sent with their status. Sending goes to your help desk; here it stays on the page. */
export function SupportTickets({ heading = 'Support' } = {}) {
  const id = uid('support');
  const tickets = START.map((t) => ({ ...t }));
  const list = h('ul', { class: 'ui-rows' });
  const status = h('p', { class: 'ui-success', role: 'status' });
  const form = h(
    'form',
    { class: 'ui-form ui-form-wide' },
    h('h3', {}, 'New request'),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-topic` }, 'Topic'), h('select', { id: `${id}-topic`, name: 'topic', class: 'ui-input' }, ['Orders and refunds', 'Billing', 'Something is broken', 'Other'].map((o) => h('option', {}, o)))),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-subject` }, 'Subject'), h('input', { id: `${id}-subject`, name: 'subject', class: 'ui-input', required: true })),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-details` }, 'What happened?'), h('textarea', { id: `${id}-details`, name: 'details', class: 'ui-input', required: true })),
    h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Send request'),
    status,
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.checkValidity()) return form.reportValidity();
    const f = new FormData(form);
    const ticket = { id: `#${2042 + tickets.length}`, subject: String(f.get('subject')).trim(), status: 'Open', updated: 'Just now' };
    tickets.unshift(ticket);
    status.textContent = `Request ${ticket.id} sent. We reply within one working day.`;
    form.reset();
    render();
  });
  function render() {
    list.replaceChildren(...tickets.map((t) => h('li', { class: 'ui-row' }, h('span', {}, h('strong', {}, t.subject), h('br'), h('span', { class: 'ui-muted' }, `${t.id} · updated ${t.updated}`)), h('span', { class: t.status === 'Waiting on you' ? 'ui-badge ui-badge-warn' : 'ui-badge' }, t.status))));
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), form, h('h3', { class: 'ui-detail-sub' }, 'Your requests'), list));
}
