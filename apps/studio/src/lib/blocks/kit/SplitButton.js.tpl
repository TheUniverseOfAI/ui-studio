import { h } from '../lib/dom.js';

let next = 0;


/** The main action, with a second button that opens related actions. Arrow keys move through the menu, Escape closes it. Items are comma separated. */
export function SplitButton({ label = 'Save', items = 'Save as draft, Save and close, Save a copy' } = {}) {
  const id = `split-${(next += 1)}`;
  const options = items.split(',').map((item) => item.trim()).filter(Boolean);
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  let active = 0;
  const buttons = options.map((item, i) =>
    h('button', { type: 'button', role: 'menuitem', tabindex: i === 0 ? '0' : '-1', onclick: () => { status.textContent = `${item}: done`; close(); } }, item),
  );
  const menu = h('ul', { id, class: 'ui-menu', role: 'menu', 'aria-label': `More ${label.toLowerCase()} options`, hidden: true }, buttons.map((b) => h('li', { role: 'none' }, b)));
  const main = h('button', { type: 'button', class: 'ui-btn ui-btn-primary', onclick: () => { status.textContent = `${label}: done`; } }, label);
  const button = h('button', { type: 'button', class: 'ui-btn ui-btn-primary ui-split-toggle', 'aria-label': `More ${label.toLowerCase()} options`, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-controls': id }, h('span', { class: 'ui-ico ui-ico-chevron-down', 'aria-hidden': 'true' }));

  function focusItem(i) {
    active = (i + options.length) % options.length;
    buttons.forEach((b, j) => b.setAttribute('tabindex', j === active ? '0' : '-1'));
    buttons[active].focus();
  }
  function open(i) {
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    focusItem(i);
    document.addEventListener('mousedown', outside);
  }
  function close(focus = true) {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('mousedown', outside);
    if (focus) button.focus();
  }
  function outside(e) {
    if (!menu.contains(e.target) && !button.contains(e.target)) close(false);
  }
  button.addEventListener('click', () => (menu.hidden ? open(0) : close()));
  button.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      open(e.key === 'ArrowDown' ? 0 : options.length - 1);
    }
  });
  menu.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') focusItem(active + 1);
    else if (e.key === 'ArrowUp') focusItem(active - 1);
    else if (e.key === 'Home') focusItem(0);
    else if (e.key === 'End') focusItem(options.length - 1);
    else if (e.key === 'Escape') close();
    else if (e.key === 'Tab') return close(false);
    else return;
    e.preventDefault();
  });
  return h('div', { class: 'ui-menu-wrap' }, h('div', { class: 'ui-split', role: 'group', 'aria-label': label }, main, button), menu, status);
}
