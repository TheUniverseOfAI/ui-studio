import { h } from '../lib/dom.js';

const SECTIONS = [
  ['what-we-collect', 'What we collect', 'Your name, email address and the orders you place. We do not collect more than we need to run the service.'],
  ['how-we-use-it', 'How we use it', 'To process orders, send receipts and answer your questions. We never sell your information.'],
  ['who-we-share-it-with', 'Who we share it with', 'Payment and delivery partners, only as far as they need it to do their part.'],
  ['your-rights', 'Your rights', 'You can ask for a copy of your data, correct it, or ask us to delete it at any time.'],
  ['contact', 'Contact', 'Write to us at the address on the Contact page with any question about this policy.'],
];

/** A policy page with a table of contents and a last-updated date. This is placeholder wording: have your own policy written for your business and the laws where you sell. */
export function LegalPage({ title = 'Privacy policy', updated = '2026-12-01', company = 'Acme' } = {}) {
  return h(
    'article',
    { class: 'ui-section ui-legal' },
    h(
      'div',
      { class: 'ui-container ui-narrow ui-prose' },
      h('h1', {}, title),
      h('p', { class: 'ui-muted' }, 'Last updated ', h('time', { datetime: updated }, new Date(`${updated}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'long' })), `. This page explains how ${company} handles your information.`),
      h('nav', { 'aria-label': 'On this page', class: 'ui-toc' }, h('h2', {}, 'On this page'), h('ol', {}, SECTIONS.map(([id, name]) => h('li', {}, h('a', { href: `#${id}`, onclick: (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView(); } }, name))))),
      SECTIONS.map(([id, name, text]) => h('section', { id, 'aria-labelledby': `${id}-h` }, h('h2', { id: `${id}-h` }, name), h('p', {}, text))),
    ),
  );
}
