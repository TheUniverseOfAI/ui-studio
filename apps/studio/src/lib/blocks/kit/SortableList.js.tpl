import { h } from '../lib/dom.js';

/** A list you put in order: drag an item by its handle, or use Move up and Move down, which work from the keyboard and are read out. Items are comma separated. */
export function SortableList({ heading = 'Menu order', items = 'Home, Shop, Pricing, Blog, About, Contact' } = {}) {
  const list = items.split(',').map((i) => i.trim()).filter(Boolean);
  let drag = null;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const ol = h('ol', { class: 'ui-rows ui-sortable' });
  const move = (from, to, focus) => {
    if (to < 0 || to >= list.length || from === to) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    status.textContent = `${item} moved to position ${to + 1} of ${list.length}.`;
    render();
    if (focus) ol.querySelector(`[aria-label="Move ${item} ${focus}"]`)?.focus();
  };
  function render() {
    ol.replaceChildren(
      ...list.map((item, i) => {
        const li = h('li', { class: 'ui-row', draggable: 'true' }, h('span', {}, h('span', { class: 'ui-handle ui-ico ui-ico-grip', 'aria-hidden': 'true' }), ` ${item}`), h('span', { class: 'ui-board-moves' }, h('button', { type: 'button', class: 'ui-icon-btn', disabled: i === 0, 'aria-label': `Move ${item} up`, onclick: () => move(i, i - 1, 'up') }, h('span', { class: 'ui-ico ui-ico-arrow-up', 'aria-hidden': 'true' })), h('button', { type: 'button', class: 'ui-icon-btn', disabled: i === list.length - 1, 'aria-label': `Move ${item} down`, onclick: () => move(i, i + 1, 'down') }, h('span', { class: 'ui-ico ui-ico-arrow-down', 'aria-hidden': 'true' }))));
        li.addEventListener('dragstart', () => { drag = i; li.classList.add('ui-row-dragging'); });
        li.addEventListener('dragend', () => { drag = null; li.classList.remove('ui-row-dragging'); });
        li.addEventListener('dragover', (e) => e.preventDefault());
        li.addEventListener('drop', (e) => { e.preventDefault(); if (drag !== null) move(drag, i); drag = null; });
        return li;
      }),
    );
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), status, ol));
}
