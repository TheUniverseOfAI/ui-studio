import { h } from '../lib/dom.js';

const COLORS = ['--gc-bg', '--gc-surface', '--gc-surface-2', '--gc-border', '--gc-text', '--gc-muted', '--gc-primary', '--gc-accent', '--gc-ok', '--gc-warn', '--gc-bad'];
const SPACE = ['--sp-1', '--sp-2', '--sp-3', '--sp-4', '--sp-6', '--sp-8', '--sp-12'];
const RADIUS = ['--r-sm', '--r-md', '--r-lg', '--r-xl'];
const SHADOW = ['--sh-sm', '--sh-md', '--sh-lg'];
const TYPE = ['--text-xs', '--text-sm', '--text-base', '--text-lg', '--text-xl', '--text-2xl', '--text-3xl'];

/** The design tokens this app uses, with their current values in this style and theme. Change them in src/styles. */
export function TokenSheet({ heading = 'Design tokens' } = {}) {
  const values = new Map();
  const token = (t, sample) => {
    const value = h('span', { class: 'ui-muted' });
    values.set(t, value);
    return h('li', { class: 'ui-token' }, sample, h('code', {}, t), value);
  };
  const swatch = (style) => {
    const el = h('span', { class: 'ui-swatch', 'aria-hidden': 'true' });
    Object.assign(el.style, style);
    return el;
  };
  const sized = (style, text) => {
    const el = h('span', style.width ? { class: 'ui-space-bar', 'aria-hidden': 'true' } : {}, text);
    Object.assign(el.style, style);
    return el;
  };
  const shape = (style) => {
    const el = swatch(style);
    el.classList.add('ui-swatch-shape');
    return el;
  };
  const root = h(
    'section',
    { class: 'ui-section ui-tokens' },
    h(
      'div',
      { class: 'ui-container' },
      h('h2', { class: 'ui-section-title' }, heading),
      h('h3', { class: 'ui-tokens-title' }, 'Color'),
      h('ul', { class: 'ui-token-grid' }, COLORS.map((t) => token(t, swatch({ background: `var(${t})` })))),
      h('h3', { class: 'ui-tokens-title' }, 'Spacing'),
      h('ul', { class: 'ui-token-list' }, SPACE.map((t) => token(t, sized({ width: `var(${t})` })))),
      h('h3', { class: 'ui-tokens-title' }, 'Radius and shadow'),
      h('ul', { class: 'ui-token-grid' }, RADIUS.map((t) => token(t, shape({ borderRadius: `var(${t})` }))), SHADOW.map((t) => token(t, shape({ boxShadow: `var(${t})` })))),
      h('h3', { class: 'ui-tokens-title' }, 'Type scale'),
      h('ul', { class: 'ui-token-list' }, TYPE.map((t) => token(t, sized({ fontSize: `var(${t})` }, 'Aa')))),
    ),
  );
  const read = () => {
    const style = getComputedStyle(root.isConnected ? root : document.documentElement);
    for (const [t, el] of values) el.textContent = style.getPropertyValue(t).trim();
  };
  requestAnimationFrame(read);
  new MutationObserver(read).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-style', 'class'] });
  return root;
}
