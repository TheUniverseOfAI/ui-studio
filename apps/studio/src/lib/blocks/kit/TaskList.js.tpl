import { h, uid } from '../lib/dom.js';

const START = [
  { id: 't1', title: 'Order new mug boxes', who: 'Ana', due: '2026-12-23', done: false },
  { id: 't2', title: 'Reply to the wholesale enquiry', who: 'Omar', due: '2026-12-22', done: false },
  { id: 't3', title: 'Send the December newsletter', who: 'Maya', due: '2026-12-20', done: true },
];
const FILTERS = [['open', 'Open'], ['late', 'Late'], ['done', 'Done'], ['all', 'All']];

/** A team task list: add a task with who does it and when, tick it off, and filter to what is open, done or late. People are comma separated. */
export function TaskList({ heading = 'Tasks', people = 'Maya, Omar, Ana' } = {}) {
  const id = uid('tasks');
  const who = people.split(',').map((p) => p.trim()).filter(Boolean);
  let tasks = START.map((t) => ({ ...t }));
  let filter = 'open';
  const today = new Date().toISOString().slice(0, 10);
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const list = h('ul', { class: 'ui-rows ui-tasks' });
  const buttons = FILTERS.map(([v, l]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { filter = v; render(); } }, l));
  const form = h('form', { class: 'ui-task-add' }, h('input', { name: 'title', class: 'ui-input', 'aria-label': 'New task', placeholder: 'Add a task', required: true }), h('select', { name: 'who', class: 'ui-input', 'aria-label': 'Who does it' }, who.map((p) => h('option', {}, p))), h('input', { name: 'due', class: 'ui-input', type: 'date', 'aria-label': 'Due date' }), h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Add'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = new FormData(form);
    const title = String(f.get('title') ?? '').trim();
    if (!title) return;
    tasks = [{ id: String(Date.now()), title, who: String(f.get('who')), due: String(f.get('due') || today), done: false }, ...tasks];
    status.textContent = `${title} added.`;
    form.reset();
    render();
  });
  function render() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(FILTERS[i][0] === filter)));
    const shown = tasks.filter((t) => (filter === 'open' ? !t.done : filter === 'done' ? t.done : filter === 'late' ? !t.done && t.due < today : true));
    list.replaceChildren(
      ...(shown.length ? [] : [h('li', { class: 'ui-row ui-muted' }, 'Nothing here.')]),
      ...shown.map((t) => h('li', { class: t.done ? 'ui-row ui-task-done' : 'ui-row' }, h('span', { class: 'ui-check' }, h('input', { id: `${id}-${t.id}`, type: 'checkbox', checked: t.done, onchange: () => { t.done = !t.done; status.textContent = `${t.title} ${t.done ? 'done' : 'opened again'}.`; render(); } }), h('label', { for: `${id}-${t.id}` }, t.title)), h('span', { class: 'ui-muted' }, `${t.who} · `, h('time', { datetime: t.due }, t.due), ' ', !t.done && t.due < today ? h('span', { class: 'ui-badge ui-badge-warn' }, 'Late') : null))),
    );
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), form, h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Show' }, buttons), status, list));
}
