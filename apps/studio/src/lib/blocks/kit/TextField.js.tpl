import { h, uid } from '../lib/dom.js';

/** (555) 123-4567 as you type: digits only, at most ten. */
function formatPhone(raw) {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  if (d.length < 4) return d;
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
}

/** A labelled text input that explains what is wrong when you leave it: required, email, number range or phone mask. */
export function TextField({ label = 'Email', type = 'email', hint = 'We only use it to send receipts.', placeholder = '', required = 'yes', min = '', max = '', mask = 'none' } = {}) {
  const id = uid('field');
  const phone = mask === 'phone';
  let touched = false;
  const error = h('p', { id: `${id}-error`, class: 'ui-field-error', hidden: true });
  const input = h('input', {
    id,
    class: 'ui-input',
    type: phone ? 'tel' : type,
    placeholder: placeholder || null,
    required: required === 'yes',
    min: type === 'number' && min ? min : null,
    max: type === 'number' && max ? max : null,
    inputmode: phone ? 'numeric' : null,
    pattern: phone ? '\\(\\d{3}\\) \\d{3}-\\d{4}' : null,
    'aria-describedby': hint ? `${id}-hint` : null,
  });
  function check() {
    const v = input.validity;
    const message = v.valid ? '' : v.valueMissing ? `Enter ${label.toLowerCase()}.` : v.typeMismatch ? 'Enter an email address like name@example.com.' : v.badInput ? 'Enter a number.' : v.rangeUnderflow || v.rangeOverflow ? (min && max ? `Enter a number from ${min} to ${max}.` : v.rangeUnderflow ? `Enter ${min} or more.` : `Enter ${max} or less.`) : v.patternMismatch ? 'Enter a 10-digit phone number.' : input.validationMessage;
    error.textContent = message;
    error.hidden = !message;
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    input.setAttribute('aria-describedby', [hint ? `${id}-hint` : '', message ? `${id}-error` : ''].filter(Boolean).join(' '));
  }
  input.addEventListener('input', () => {
    if (phone) input.value = formatPhone(input.value);
    if (touched) check();
  });
  input.addEventListener('blur', () => {
    touched = true;
    check();
  });
  return h('div', { class: 'ui-field' }, h('label', { for: id }, label, required === 'yes' ? h('span', { 'aria-hidden': 'true' }, ' *') : null), hint ? h('p', { id: `${id}-hint`, class: 'ui-hint' }, hint) : null, input, error);
}
