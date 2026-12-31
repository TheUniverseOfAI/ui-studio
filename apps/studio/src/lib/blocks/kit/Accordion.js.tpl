import { h, uid } from '../lib/dom.js';

/** Sections that open and close. The second argument is the list of blocks, one per section, in the order of the labels. */
export function Accordion({ labels = 'Shipping, Returns, Warranty', open = 'first' } = {}, children = []) {
  const id = uid('acc');
  const names = labels.split(',').map((l) => l.trim()).filter(Boolean);
  return h(
    'div',
    { class: 'ui-accordion' },
    names.map((name, i) => {
      const start = open === 'all' || (open === 'first' && i === 0);
      const mark = h('span', { class: `ui-ico ui-ico-${start ? 'minus' : 'plus'}`, 'aria-hidden': 'true' });
      const part = h('div', { id: `${id}-part-${i}`, role: 'region', 'aria-labelledby': `${id}-head-${i}`, class: 'ui-accordion-part', hidden: !start }, children[i] ?? h('p', { class: 'ui-muted' }, `Nothing in ${name} yet.`));
      const button = h(
        'button',
        {
          id: `${id}-head-${i}`,
          type: 'button',
          'aria-expanded': String(start),
          'aria-controls': `${id}-part-${i}`,
          onclick: () => {
            part.hidden = !part.hidden;
            button.setAttribute('aria-expanded', String(!part.hidden));
            mark.className = `ui-ico ui-ico-${part.hidden ? 'plus' : 'minus'}`;
          },
        },
        name,
        mark,
      );
      return h('div', { class: 'ui-accordion-item' }, h('h3', {}, button), part);
    }),
  );
}
