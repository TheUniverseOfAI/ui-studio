import { h } from '../lib/dom.js';

/** Related actions side by side. The first one is the main action. Buttons are comma separated. */
export function ButtonGroup({ label = 'Document actions', buttons = 'Save, Preview, Share' } = {}) {
  const items = buttons.split(',').map((b) => b.trim()).filter(Boolean);
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  return h(
    'div',
    { class: 'ui-btn-group-wrap' },
    h('div', { class: 'ui-btn-group', role: 'group', 'aria-label': label }, items.map((item, i) => h('button', { type: 'button', class: `ui-btn ${i === 0 ? 'ui-btn-primary' : 'ui-btn-outline'}`, onclick: () => { status.textContent = `${item} pressed`; } }, item))),
    status,
  );
}
