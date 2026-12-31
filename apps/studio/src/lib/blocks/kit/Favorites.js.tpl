import { h } from '../lib/dom.js';

const KEY = 'favorites';
/** Some browsers (and sandboxed previews) refuse storage; then favorites last for the visit. */
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]');
  } catch {
    return [];
  }
};

/** A heart on each item that saves it, and a Saved list of what you picked, kept on this device. Items are comma separated. */
export function Favorites({ heading = 'Products', items = 'Stoneware mug, Linen napkins, Oak serving board, Glass carafe, Wool throw' } = {}) {
  const list = items.split(',').map((i) => i.trim()).filter(Boolean);
  let saved = load();
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const grid = h('ul', { class: 'ui-collection-grid' });
  const head = h('h3', { class: 'ui-detail-sub' });
  const box = h('div', {});
  const toggle = (item) => {
    const on = saved.includes(item);
    saved = on ? saved.filter((s) => s !== item) : [...saved, item];
    status.textContent = on ? `${item} removed from Saved.` : `${item} saved.`;
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // Storage refused: keep them for this visit.
    }
    render();
  };
  function render() {
    grid.replaceChildren(...list.map((item) => h('li', { class: 'ui-card ui-fav-card' }, h('h3', {}, item), h('button', { type: 'button', class: 'ui-fav', 'aria-pressed': String(saved.includes(item)), 'aria-label': `Save ${item}`, onclick: () => toggle(item) }, h('span', { class: `ui-ico ui-ico-${saved.includes(item) ? 'heart' : 'heart-outline'}`, 'aria-hidden': 'true' })))));
    head.textContent = `Saved (${saved.length})`;
    box.replaceChildren(saved.length ? h('ul', { class: 'ui-rows' }, saved.map((s) => h('li', { class: 'ui-row' }, h('span', {}, s), h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => toggle(s) }, 'Remove', h('span', { class: 'ui-sr-only' }, ` ${s}`))))) : h('p', { class: 'ui-muted' }, 'Tap the heart on anything you want to find again.'));
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('h2', { class: 'ui-section-title' }, heading), status, grid, head, box));
}
