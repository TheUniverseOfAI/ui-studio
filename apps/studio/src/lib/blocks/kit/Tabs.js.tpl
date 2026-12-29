import { h, uid } from '../lib/dom.js';

/** Tabs over panels. The second argument is the list of blocks, one per panel, in the order of the labels. Arrow keys move between tabs. */
export function Tabs({ labels = 'Overview, Activity, Settings' } = {}, children = []) {
  const id = uid('tabs');
  const names = labels.split(',').map((l) => l.trim()).filter(Boolean);
  let current = 0;
  const tabs = names.map((name, i) =>
    h('button', { id: `${id}-tab-${i}`, type: 'button', role: 'tab', 'aria-controls': `${id}-panel-${i}`, onclick: () => select(i) }, name),
  );
  const panels = names.map((name, i) =>
    h('div', { id: `${id}-panel-${i}`, class: 'ui-tabpanel', role: 'tabpanel', 'aria-labelledby': `${id}-tab-${i}`, tabindex: '0' }, children[i] ?? h('p', { class: 'ui-muted' }, `Nothing in ${name} yet.`)),
  );
  function select(i, focus = false) {
    current = (i + names.length) % names.length;
    tabs.forEach((t, k) => {
      t.setAttribute('aria-selected', String(k === current));
      t.tabIndex = k === current ? 0 : -1;
    });
    panels.forEach((p, k) => (p.hidden = k !== current));
    if (focus) tabs[current].focus();
  }
  const list = h('div', { class: 'ui-tablist', role: 'tablist' }, tabs);
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') select(current + 1, true);
    else if (e.key === 'ArrowLeft') select(current - 1, true);
    else if (e.key === 'Home') select(0, true);
    else if (e.key === 'End') select(names.length - 1, true);
    else return;
    e.preventDefault();
  });
  select(0);
  return h('div', { class: 'ui-tabs' }, list, panels);
}
