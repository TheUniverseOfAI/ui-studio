import { h, uid } from '../lib/dom.js';

/** A text box that suggests matches as you type. Arrow keys move through them, Enter picks one, Escape closes the list. */
export function Autocomplete({ label = 'City', options = 'Amsterdam, Athens, Austin, Barcelona, Berlin, Boston, Cairo, Chicago, Dubai, Lisbon, London, Madrid, Paris, Toronto', hint = 'Start typing a city.' } = {}) {
  const id = uid('auto');
  const all = options.split(',').map((o) => o.trim()).filter(Boolean);
  let open = false;
  let active = -1;
  const list = h('ul', { id: `${id}-list`, role: 'listbox', class: 'ui-listbox', 'aria-label': label, hidden: true });
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const input = h('input', { id, class: 'ui-input', role: 'combobox', 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list', 'aria-describedby': hint ? `${id}-hint` : null, autocomplete: 'off' });
  const matches = () => (input.value ? all.filter((o) => o.toLowerCase().startsWith(input.value.toLowerCase())).slice(0, 8) : []);
  function render() {
    const m = matches();
    const show = open && m.length > 0;
    list.hidden = !show;
    input.setAttribute('aria-expanded', String(show));
    if (show && active >= 0) input.setAttribute('aria-activedescendant', `${id}-opt-${active}`);
    else input.removeAttribute('aria-activedescendant');
    list.replaceChildren(...m.map((o, i) => h('li', { id: `${id}-opt-${i}`, role: 'option', 'aria-selected': String(i === active), onmousedown: (e) => { e.preventDefault(); pick(o); } }, o)));
    status.textContent = open && input.value ? `${m.length} ${m.length === 1 ? 'match' : 'matches'}` : '';
  }
  function pick(o) {
    input.value = o;
    open = false;
    active = -1;
    render();
  }
  input.addEventListener('input', () => { open = true; active = -1; render(); });
  input.addEventListener('blur', () => { open = false; render(); });
  input.addEventListener('keydown', (e) => {
    const m = matches();
    if (e.key === 'ArrowDown') { e.preventDefault(); open = true; active = Math.min(active + 1, m.length - 1); render(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
    else if (e.key === 'Enter' && open && active >= 0 && m[active]) { e.preventDefault(); pick(m[active]); }
    else if (e.key === 'Escape') { open = false; render(); }
  });
  return h('div', { class: 'ui-field ui-multi' }, h('label', { for: id }, label), hint ? h('p', { id: `${id}-hint`, class: 'ui-hint' }, hint) : null, input, list, status);
}
