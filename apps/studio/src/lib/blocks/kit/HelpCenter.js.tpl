import { h } from '../lib/dom.js';

/** "Getting started|How do I invite my team?|Open Team, then Invite people." into topics and answers. */
const parse = (articles) =>
  articles
    .split(';')
    .map((a) => a.split('|').map((s) => s.trim()))
    .filter(([t, q, a]) => t && q && a)
    .map(([topic, question, answer]) => ({ topic, question, answer }));

/** Answers people can find on their own: search, topics, articles that open in place, and a way to reach a person. Each article is "topic|question|answer", separated by semicolons. */
export function HelpCenter({ heading = 'How can we help?', articles = 'Getting started|How do I invite my team?|Open Team, then Invite people, and enter their email.; Getting started|Can I import my products?|Yes. Go to Products, Import, and pick a CSV file.; Billing|How do I change my plan?|Open Settings, Billing, then Change plan. The new price starts next month.; Billing|Where are my invoices?|Settings, Billing lists every invoice with a download link.; Account|How do I turn on two-step sign-in?|Open Settings, Security, then Turn on, and follow the steps.' } = {}) {
  const all = parse(articles);
  let topic = '';
  const topics = ['', ...new Set(all.map((a) => a.topic))];
  const search = h('input', { class: 'ui-input ui-help-search', type: 'search', 'aria-label': 'Search help articles', placeholder: 'Search, like invoices or invite', oninput: () => render() });
  const buttons = topics.map((t) => h('button', { type: 'button', class: 'ui-seg-btn', onclick: () => { topic = t; render(); } }, t || 'All topics'));
  const list = h('div', { class: 'ui-faq' });
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const none = h('p', { class: 'ui-muted', hidden: true }, 'No articles match. Try another word.');
  function render() {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(topics[i] === topic)));
    const q = search.value.toLowerCase();
    const shown = all.filter((a) => (!topic || a.topic === topic) && `${a.question} ${a.answer}`.toLowerCase().includes(q));
    list.replaceChildren(...shown.map((a) => h('details', { class: 'ui-faq-item' }, h('summary', {}, a.question), h('p', {}, a.answer))));
    status.textContent = `${shown.length} articles`;
    none.hidden = shown.length > 0;
  }
  render();
  return h(
    'section',
    { class: 'ui-section ui-help' },
    h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title ui-center' }, heading), search, h('div', { class: 'ui-seg', role: 'group', 'aria-label': 'Topics' }, buttons), status, list, none, h('div', { class: 'ui-card ui-help-contact' }, h('h3', {}, 'Still stuck?'), h('p', {}, 'A person on our team answers within one working day.'), h('a', { class: 'ui-btn ui-btn-primary', href: '__HREF:support__' }, 'Contact support'))),
  );
}
