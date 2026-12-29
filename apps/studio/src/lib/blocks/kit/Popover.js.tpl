import { h, uid } from '../lib/dom.js';

/** A small panel that opens next to its button and stays until you close it, click elsewhere or press Escape. */
export function Popover({ buttonLabel = 'What is this?', title = 'Shared projects', text = 'Everyone on your team can see and edit shared projects.' } = {}) {
  const id = uid('pop');
  const panel = h('div', { id: `${id}-pop`, class: 'ui-popover', role: 'dialog', 'aria-labelledby': `${id}-title`, hidden: true }, h('strong', { id: `${id}-title` }, title), h('p', {}, text));
  const set = (open) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  const button = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', 'aria-expanded': 'false', 'aria-controls': `${id}-pop`, onclick: () => set(panel.hidden) }, buttonLabel);
  const wrap = h('div', { class: 'ui-popover-wrap' }, button, panel);
  document.addEventListener('mousedown', (e) => {
    if (!panel.hidden && !wrap.contains(e.target)) set(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden) {
      set(false);
      button.focus();
    }
  });
  return wrap;
}
