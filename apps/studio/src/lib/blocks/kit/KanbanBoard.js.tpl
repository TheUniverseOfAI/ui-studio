import { h } from '../lib/dom.js';

const START = [
  { id: 'c1', title: 'Write the launch email', col: 0 },
  { id: 'c2', title: 'Photograph new mugs', col: 0 },
  { id: 'c3', title: 'Fix the checkout total on phones', col: 1 },
  { id: 'c4', title: 'Update the return policy', col: 2 },
];

/** Cards in columns. Drag a card to another column, or use its arrow buttons, which work with a keyboard and a screen reader too. Columns are comma separated. */
export function KanbanBoard({ heading = 'Board', columns = 'To do, Doing, Done' } = {}) {
  const cols = columns.split(',').map((c) => c.trim()).filter(Boolean);
  const cards = START.map((c) => ({ ...c, col: Math.min(c.col, cols.length - 1) }));
  let dragging = null;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const board = h('div', { class: 'ui-board' });
  const move = (card, col) => {
    if (col < 0 || col >= cols.length || card.col === col) return;
    card.col = col;
    status.textContent = `${card.title} moved to ${cols[col]}.`;
    render();
  };
  function render() {
    board.replaceChildren(
      ...cols.map((name, ci) => {
        const add =
          ci === 0
            ? (() => {
                const input = h('input', { class: 'ui-input', 'aria-label': `New card in ${name}`, placeholder: 'Add a card' });
                const form = h('form', { class: 'ui-board-add' }, input);
                form.addEventListener('submit', (e) => {
                  e.preventDefault();
                  if (!input.value.trim()) return;
                  cards.push({ id: String(Date.now()), title: input.value.trim(), col: 0 });
                  status.textContent = `${input.value.trim()} added to ${cols[0]}.`;
                  render();
                });
                return form;
              })()
            : null;
        const col = h(
          'section',
          { class: 'ui-board-col', 'aria-label': name },
          h('h3', {}, `${name} `, h('span', { class: 'ui-badge' }, String(cards.filter((c) => c.col === ci).length))),
          h('ul', {}, cards.filter((c) => c.col === ci).map((c) => {
            const li = h('li', { class: 'ui-board-card', draggable: 'true' }, h('span', {}, c.title), h('span', { class: 'ui-board-moves' }, h('button', { type: 'button', class: 'ui-icon-btn', disabled: ci === 0, 'aria-label': `Move ${c.title} to ${cols[ci - 1] ?? ''}`, onclick: () => move(c, ci - 1) }, h('span', { class: 'ui-ico ui-ico-arrow-left', 'aria-hidden': 'true' })), h('button', { type: 'button', class: 'ui-icon-btn', disabled: ci === cols.length - 1, 'aria-label': `Move ${c.title} to ${cols[ci + 1] ?? ''}`, onclick: () => move(c, ci + 1) }, h('span', { class: 'ui-ico ui-ico-arrow-right', 'aria-hidden': 'true' }))));
            li.addEventListener('dragstart', () => (dragging = c));
            li.addEventListener('dragend', () => (dragging = null));
            return li;
          })),
          add,
        );
        col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('ui-board-over'); });
        col.addEventListener('dragleave', () => col.classList.remove('ui-board-over'));
        col.addEventListener('drop', (e) => { e.preventDefault(); col.classList.remove('ui-board-over'); if (dragging) move(dragging, ci); dragging = null; });
        return col;
      }),
    );
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container' }, h('h2', { class: 'ui-section-title' }, heading), status, board));
}
