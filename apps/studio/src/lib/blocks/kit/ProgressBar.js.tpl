import { h, uid } from '../lib/dom.js';

/** How far along something is, as a bar with the number beside it. Use "Still working" when you cannot tell how long it takes. */
export function ProgressBar({ label = 'Uploading photos', value = '64', max = '100', mode = 'known' } = {}) {
  const id = uid('progress');
  const top = Math.max(1, Number(max) || 100);
  const now = Math.min(top, Math.max(0, Number(value) || 0));
  const known = mode !== 'unknown';
  return h(
    'div',
    { class: 'ui-progress' },
    h('div', { class: 'ui-progress-row' }, h('label', { for: id }, label), h('span', { class: 'ui-muted' }, known ? `${Math.round((now / top) * 100)}%` : 'Still working…')),
    known ? h('progress', { id, max: top, value: now }) : h('progress', { id }),
  );
}
