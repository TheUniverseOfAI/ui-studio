import { h, uid } from '../lib/dom.js';

const KEY = 'display-prefs';
/** Some browsers (and sandboxed previews) refuse storage; then the choice lasts for the visit. */
const hasSaved = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
};
const load = () => {
  try {
    return { theme: 'system', contrast: false, text: 'normal', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { theme: 'system', contrast: false, text: 'normal' };
  }
};
const apply = (p) => {
  const dark = p.theme === 'dark' || (p.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const root = document.documentElement;
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  if (p.contrast) root.setAttribute('data-contrast', 'more');
  else root.removeAttribute('data-contrast');
  root.style.fontSize = p.text === 'large' ? '112.5%' : p.text === 'larger' ? '125%' : '';
};

/** How the app looks: light, dark or the system setting, more contrast, and larger text. Saved on this device. */
export function ThemePicker({ label = 'Display' } = {}) {
  const id = uid('prefs');
  const prefs = load();
  const themes = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Match system']];
  const buttons = themes.map(([v, l]) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { prefs.theme = v; update(); } }, l));
  const contrast = h('input', { id: `${id}-contrast`, type: 'checkbox', checked: prefs.contrast, onchange: (e) => { prefs.contrast = e.target.checked; update(); } });
  const text = h('select', { id: `${id}-text`, class: 'ui-input', onchange: (e) => { prefs.text = e.target.value; update(); } }, [['normal', 'Normal'], ['large', 'Large'], ['larger', 'Larger']].map(([v, l]) => h('option', { value: v, selected: prefs.text === v }, l)));
  function update(first = false) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(prefs.theme === themes[i][0])));
    // Until you pick something, the page keeps the theme it already has.
    if (first && !hasSaved()) return;
    apply(prefs);
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // Storage refused: keep it for this visit.
    }
  }
  update(true);
  return h('fieldset', { class: 'ui-prefs' }, h('legend', {}, label), h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Theme' }, buttons), h('div', { class: 'ui-check' }, contrast, h('label', { for: `${id}-contrast` }, 'More contrast')), h('div', { class: 'ui-field' }, h('label', { for: `${id}-text` }, 'Text size'), text));
}
