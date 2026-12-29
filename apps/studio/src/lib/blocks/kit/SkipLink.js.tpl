import { h } from '../lib/dom.js';

/** The first thing a keyboard reaches: jumps past the menus to the main content. Put it at the very top of the page. */
export function SkipLink({ label = 'Skip to main content', target = 'main' } = {}) {
  const jump = (e) => {
    const el = document.getElementById(target) ?? document.querySelector('main');
    if (!el) return;
    e.preventDefault();
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus();
    el.scrollIntoView();
  };
  return h('a', { class: 'ui-skip', href: `#${target}`, onclick: jump }, label);
}
