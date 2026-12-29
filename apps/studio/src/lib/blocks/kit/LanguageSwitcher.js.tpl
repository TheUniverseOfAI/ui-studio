import { h, uid } from '../lib/dom.js';

/** The words for each language. Add a language here and to the list of languages. */
const TEXT = {
  en: { name: 'English', title: 'Your orders this month', total: 'Total', date: 'Last order' },
  es: { name: 'Español', title: 'Tus pedidos de este mes', total: 'Total', date: 'Último pedido' },
  ar: { name: 'العربية', title: 'طلباتك هذا الشهر', total: 'المجموع', date: 'آخر طلب' },
};
const LOCALE = { en: 'en-US', es: 'es-ES', ar: 'ar-EG' };
const RTL = new Set(['ar']);

/** Switches the page's language: words, number and date formats, and the reading direction (Arabic reads right to left). Sets lang and dir on the page. */
export function LanguageSwitcher({ languages = 'en, es, ar' } = {}) {
  const id = uid('lang');
  const list = languages.split(',').map((l) => l.trim()).filter((l) => l in TEXT);
  const card = h('div', { class: 'ui-card' });
  const select = h('select', { id: `${id}-lang`, class: 'ui-input', onchange: () => set(select.value) }, list.map((l) => h('option', { value: l, lang: l }, TEXT[l].name)));
  function set(lang) {
    const t = TEXT[lang];
    const dir = RTL.has(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    card.setAttribute('lang', lang);
    card.setAttribute('dir', dir);
    const money = new Intl.NumberFormat(LOCALE[lang], { style: 'currency', currency: 'USD' }).format(12480.5);
    const date = new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: 'long' }).format(new Date(2026, 11, 20));
    card.replaceChildren(h('h3', {}, t.title), h('dl', { class: 'ui-fields-list' }, h('div', {}, h('dt', {}, t.total), h('dd', {}, money)), h('div', {}, h('dt', {}, t.date), h('dd', {}, date))));
  }
  set(list[0] ?? 'en');
  return h('section', { class: 'ui-section ui-i18n' }, h('div', { class: 'ui-container ui-narrow' }, h('div', { class: 'ui-field ui-lang' }, h('label', { for: `${id}-lang` }, 'Language'), select), card));
}
