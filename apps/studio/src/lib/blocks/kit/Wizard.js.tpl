import { h, uid } from '../lib/dom.js';

const STEPS = ['You', 'Your team', 'Check and send'];
const EMPTY = { name: '', email: '', company: '', size: '1-10', plan: 'Starter' };
const KEY = 'wizard-progress';

/** Some browsers (and sandboxed previews) refuse storage; then progress lasts for the visit. */
const saved = () => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};
const save = (data) => {
  try {
    if (data) sessionStorage.setItem(KEY, JSON.stringify(data));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Storage refused.
  }
};

/** A form in steps: each step is checked before the next, you can go back without losing anything, and progress survives a reload in this tab. */
export function Wizard({ title = 'Set up your workspace', submitLabel = 'Create workspace' } = {}) {
  const id = uid('wizard');
  const start = saved();
  let step = start?.step ?? 0;
  const values = { ...EMPTY, ...(start?.values ?? {}) };
  let errors = {};
  const heading = h('h2', { tabindex: '-1' }, title);
  const live = h('p', { class: 'ui-sr-only', 'aria-live': 'polite' });
  const steps = h('ol', { class: 'ui-wizard-steps', 'aria-label': 'Steps' });
  const body = h('div', { class: 'ui-wizard-body' });
  const actions = h('div', { class: 'ui-form-actions' });
  const form = h('form', { class: 'ui-form ui-form-wide ui-wizard', novalidate: true }, heading, steps, live, body, actions);

  const field = (k, label, type = 'text') => {
    const input = h('input', { id: `${id}-${k}`, class: 'ui-input', type, value: values[k], 'aria-invalid': errors[k] ? 'true' : null, 'aria-describedby': errors[k] ? `${id}-${k}-error` : null, oninput: (e) => { values[k] = e.target.value; save({ step, values }); } });
    return h('div', { class: 'ui-field' }, h('label', { for: `${id}-${k}` }, label), input, errors[k] ? h('p', { id: `${id}-${k}-error`, class: 'ui-field-error' }, errors[k]) : null);
  };
  function render() {
    steps.replaceChildren(...STEPS.map((s, i) => h('li', { class: i < step ? 'ui-wizard-done' : null, 'aria-current': i === step ? 'step' : null }, i < step ? h('span', { class: 'ui-ico ui-ico-check', 'aria-hidden': 'true' }) : h('span', { 'aria-hidden': 'true' }, String(i + 1)), ` ${s}`)));
    live.textContent = `Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`;
    if (step === 0) body.replaceChildren(field('name', 'Your name'), field('email', 'Work email', 'email'));
    else if (step === 1)
      body.replaceChildren(
        field('company', 'Team or company'),
        h('div', { class: 'ui-field' }, h('label', { for: `${id}-size` }, 'Team size'), h('select', { id: `${id}-size`, class: 'ui-input', onchange: (e) => { values.size = e.target.value; save({ step, values }); } }, ['1-10', '11-50', '51-200', '200+'].map((o) => h('option', { selected: o === values.size }, o)))),
        h('fieldset', { class: 'ui-choice-group' }, h('legend', {}, 'Plan'), ['Starter', 'Pro', 'Team'].map((p) => h('div', { class: 'ui-check' }, h('input', { id: `${id}-plan-${p}`, type: 'radio', name: `${id}-plan`, checked: values.plan === p, onchange: () => { values.plan = p; save({ step, values }); } }), h('label', { for: `${id}-plan-${p}` }, p)))),
      );
    else body.replaceChildren(h('dl', { class: 'ui-fields-list' }, [['Name', values.name], ['Email', values.email], ['Team', values.company], ['Size', values.size], ['Plan', values.plan]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))));
    actions.replaceChildren(...(step > 0 ? [h('button', { type: 'button', class: 'ui-btn ui-btn-outline', onclick: () => move(step - 1) }, 'Back')] : []), h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, step < STEPS.length - 1 ? 'Next' : submitLabel));
  }
  function move(to) {
    step = to;
    errors = {};
    save({ step, values });
    render();
    heading.focus();
  }
  function check() {
    errors = {};
    if (step === 0) {
      if (!values.name.trim()) errors.name = 'Enter your name.';
      if (!/^\S+@\S+\.\S+$/.test(values.email)) errors.email = 'Enter an email address like name@example.com.';
    }
    if (step === 1 && !values.company.trim()) errors.company = 'Enter your team or company name.';
    render();
    return Object.keys(errors).length === 0;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      if (check()) move(step + 1);
      return;
    }
    save(null);
    form.replaceWith(h('div', { class: 'ui-form ui-form-wide', role: 'status' }, h('h2', {}, 'Your workspace is ready'), h('p', { class: 'ui-muted' }, `${values.company} is set up on the ${values.plan} plan. We sent a welcome email to ${values.email}.`)));
  });
  render();
  return form;
}
