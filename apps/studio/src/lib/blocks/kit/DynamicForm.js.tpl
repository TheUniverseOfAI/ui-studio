import { h, uid } from '../lib/dom.js';

/** A form whose fields follow your answers: a business shows company fields, a different delivery address shows its own, and an "Other" reason asks for more. */
export function DynamicForm({ title = 'Request a quote' } = {}) {
  const id = uid('dyn');
  const reveal = (...children) => {
    const box = h('div', { class: 'ui-fields-reveal', hidden: true }, ...children);
    return box;
  };
  const show = (box, on) => {
    box.hidden = !on;
    box.querySelectorAll('[data-required]').forEach((el) => (el.required = on));
  };
  const input = (key, extra = {}) => h('input', { id: `${id}-${key}`, class: 'ui-input', ...extra });
  const company = reveal(h('div', { class: 'ui-field' }, h('label', { for: `${id}-company` }, 'Company'), input('company', { 'data-required': '' })), h('div', { class: 'ui-field' }, h('label', { for: `${id}-vat` }, 'Tax number (optional)'), input('vat')));
  const address = reveal(h('div', { class: 'ui-field' }, h('label', { for: `${id}-address` }, 'Delivery address'), h('textarea', { id: `${id}-address`, class: 'ui-input', 'data-required': '' })));
  const other = reveal(h('div', { class: 'ui-field' }, h('label', { for: `${id}-other` }, 'Tell us more'), input('other', { 'data-required': '' })));
  const kinds = [['person', 'Me'], ['business', 'A business']].map(([v, l]) => h('div', { class: 'ui-check' }, h('input', { id: `${id}-${v}`, type: 'radio', name: `${id}-kind`, checked: v === 'person', onchange: () => show(company, v === 'business') }), h('label', { for: `${id}-${v}` }, l)));
  const form = h(
    'form',
    { class: 'ui-form ui-form-wide' },
    h('h2', {}, title),
    h('fieldset', { class: 'ui-choice-group' }, h('legend', {}, 'Who is it for?'), kinds),
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-name` }, 'Your name'), input('name', { required: true })),
    company,
    h('div', { class: 'ui-check' }, h('input', { id: `${id}-ship`, type: 'checkbox', onchange: (e) => show(address, e.target.checked) }), h('label', { for: `${id}-ship` }, 'Deliver to a different address')),
    address,
    h('div', { class: 'ui-field' }, h('label', { for: `${id}-reason` }, 'What matters most?'), h('select', { id: `${id}-reason`, class: 'ui-input', onchange: (e) => show(other, e.target.value === 'Other') }, ['Price', 'Speed', 'Support', 'Other'].map((o) => h('option', {}, o)))),
    other,
    h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Send request'),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!form.checkValidity()) return form.reportValidity();
    form.replaceWith(h('div', { class: 'ui-form', role: 'status' }, h('h2', {}, 'Request sent'), h('p', { class: 'ui-muted' }, 'We reply within one working day.')));
  });
  return form;
}
