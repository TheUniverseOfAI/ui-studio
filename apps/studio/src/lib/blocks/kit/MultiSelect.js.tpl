import { h, uid } from '../lib/dom.js';

const split = (s) => s.split(',').map((o) => o.trim()).filter(Boolean);

/** Pick several values: type to filter, Enter or a click adds, the × or Backspace removes. Options are comma separated. */
export function MultiSelect({ label = 'Skills', options = 'Design, Research, Writing, Engineering, Marketing, Sales', selected = 'Design, Research' } = {}) {
  const id = uid('multi');
  const all = split(options);
  let values = split(selected).filter((v) => all.includes(v));
  let open = false;
  let active = 0;
  const chips = h('ul', { class: 'ui-chips', 'aria-label': `Chosen ${label.toLowerCase()}` });
  const list = h('ul', { id: `${id}-list`, role: 'listbox', class: 'ui-listbox', 'aria-label': label, hidden: true });
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const input = h('input', { id, class: 'ui-multi-input', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list', placeholder: 'Type to add' });
  const choices = () => all.filter((o) => !values.includes(o) && o.toLowerCase().includes(input.value.toLowerCase()));

  function render() {
    chips.replaceChildren(...values.map((v) => h('li', { class: 'ui-chip' }, v, h('button', { type: 'button', 'aria-label': `Remove ${v}`, onclick: () => remove(v) }, h('span', { class: 'ui-ico ui-ico-close', 'aria-hidden': 'true' })))));
    const c = choices();
    const show = open && c.length > 0;
    active = Math.min(active, Math.max(c.length - 1, 0));
    list.hidden = !show;
    input.setAttribute('aria-expanded', String(show));
    if (show) input.setAttribute('aria-activedescendant', `${id}-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...c.map((o, i) => h('li', { id: `${id}-opt-${i}`, role: 'option', 'aria-selected': String(i === active), onmousedown: (e) => { e.preventDefault(); add(o); } }, o)));
  }
  function add(o) {
    values = [...values, o];
    input.value = '';
    active = 0;
    status.textContent = `${o} added`;
    render();
  }
  function remove(o) {
    values = values.filter((v) => v !== o);
    status.textContent = `${o} removed`;
    render();
  }
  input.addEventListener('input', () => { open = true; active = 0; render(); });
  input.addEventListener('focus', () => { open = true; render(); });
  input.addEventListener('blur', () => { open = false; render(); });
  input.addEventListener('keydown', (e) => {
    const c = choices();
    if (e.key === 'ArrowDown') { e.preventDefault(); open = true; active = Math.min(active + 1, Math.max(c.length - 1, 0)); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
    else if (e.key === 'Enter' && open && c[active]) { e.preventDefault(); add(c[active]); }
    else if (e.key === 'Escape') { open = false; render(); }
    else if (e.key === 'Backspace' && !input.value && values.length) remove(values[values.length - 1]);
  });
  render();
  return h('div', { class: 'ui-field ui-multi' }, h('label', { for: id }, label), h('div', { class: 'ui-multi-box' }, chips, input), list, status);
}
