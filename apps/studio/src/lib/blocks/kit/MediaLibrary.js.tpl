import { h, uid } from '../lib/dom.js';

const START = [
  { id: 'm1', name: 'mug-sand.jpg', kind: 'Image', alt: 'A sand-coloured stoneware mug on oak', hue: 32 },
  { id: 'm2', name: 'napkins.jpg', kind: 'Image', alt: '', hue: 200 },
  { id: 'm3', name: 'studio-tour.mp4', kind: 'Video', alt: 'A walk through the studio', hue: 280 },
  { id: 'm4', name: 'carafe.jpg', kind: 'Image', alt: 'A glass carafe with water', hue: 170 },
  { id: 'm5', name: 'throw.jpg', kind: 'Image', alt: '', hue: 10 },
];

/** Images and videos in a grid: filter by kind, open one to see it larger, and write its description (alt text). Ones without a description are marked. */
export function MediaLibrary({ heading = 'Media' } = {}) {
  const id = uid('media');
  const items = START.map((m) => ({ ...m }));
  const grid = h('ul', { class: 'ui-media-grid' });
  const filter = h('select', { class: 'ui-input ui-media-filter', 'aria-label': 'Show', onchange: () => render() }, h('option', { value: '' }, 'Everything'), h('option', { value: 'Image' }, 'Images'), h('option', { value: 'Video' }, 'Videos'), h('option', { value: 'missing' }, 'No description yet'));
  const dialog = h('dialog', { class: 'ui-dialog', 'aria-labelledby': `${id}-name` });
  const close = () => {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  };
  const open = (m) => {
    const area = h('textarea', { id: `${id}-alt`, name: 'alt', class: 'ui-input' });
    area.value = m.alt;
    const big = h('div', { class: 'ui-media-large', role: 'img', 'aria-label': m.alt || m.name });
    big.style.background = `hsl(${m.hue} 45% 70%)`;
    const form = h('form', {}, h('div', { class: 'ui-dialog-head' }, h('h2', { id: `${id}-name` }, m.name), h('button', { type: 'button', class: 'ui-icon-btn', 'aria-label': 'Close', onclick: close }, h('span', { class: 'ui-ico ui-ico-close', 'aria-hidden': 'true' }))), big, h('div', { class: 'ui-field' }, h('label', { for: `${id}-alt` }, 'Description for screen readers'), area, h('p', { class: 'ui-hint' }, 'Say what the picture shows, in a sentence. Leave it empty only for decoration.')), h('div', { class: 'ui-dialog-actions' }, h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Save')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      m.alt = area.value.trim();
      close();
      render();
    });
    dialog.replaceChildren(form);
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  };
  function render() {
    const kind = filter.value;
    grid.replaceChildren(
      ...items
        .filter((m) => !kind || (kind === 'missing' ? !m.alt : m.kind === kind))
        .map((m) => {
          const thumb = h('span', { class: 'ui-media-thumb', 'aria-hidden': 'true' }, m.kind === 'Video' ? '▶' : '');
          thumb.style.background = `hsl(${m.hue} 45% 70%)`;
          return h('li', {}, h('button', { type: 'button', class: 'ui-media-item', onclick: () => open(m) }, thumb, h('span', { class: 'ui-media-name' }, m.name), !m.alt ? h('span', { class: 'ui-badge ui-badge-warn' }, 'No description') : null));
        }),
    );
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('div', { class: 'ui-table-head' }, h('h2', { class: 'ui-section-title' }, heading), filter), grid, dialog));
}
