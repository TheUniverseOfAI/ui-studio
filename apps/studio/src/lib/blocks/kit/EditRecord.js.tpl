import { h, uid } from '../lib/dom.js';

/** Some browsers (and sandboxed previews) refuse storage; then it lasts for the visit. */
const store = {
  get: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage refused: keep it for this visit.
    }
  },
  remove: (key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage refused.
    }
  },
};

const SAVED = { customer: 'Maya Chen', email: 'maya@fernway.com', status: 'Paid', notes: '' };
const same = (a, b) => Object.keys(a).every((k) => a[k] === b[k]);

/** Stand-in for your API: replace with a PUT to your server. */
async function saveRecord(values) {
  await new Promise((r) => setTimeout(r, 600));
  if (!values.email.includes('@')) throw new Error('The server could not save it: the email address is not valid.');
  return values;
}

/**
 * An edit form that keeps your work: it knows what changed, saves a draft on
 * this device as you type, offers that draft back after a reload, and warns
 * before you leave with unsaved changes.
 */
export function EditRecord({ heading = 'Edit order 1042', draftKey = 'draft-order-1042' } = {}) {
  const id = uid('edit');
  let saved = { ...SAVED };
  let timer = 0;
  const inputs = {
    customer: h('input', { id: `${id}-customer`, class: 'ui-input', required: true }),
    email: h('input', { id: `${id}-email`, class: 'ui-input', type: 'email', required: true }),
    status: h('select', { id: `${id}-status`, class: 'ui-input' }, h('option', {}, 'Paid'), h('option', {}, 'Shipped'), h('option', {}, 'Refunded')),
    notes: h('textarea', { id: `${id}-notes`, class: 'ui-input' }),
  };
  const values = () => Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value]));
  const fill = (v) => Object.entries(v).forEach(([k, value]) => (inputs[k].value = value));
  const badge = h('span', { class: 'ui-badge ui-badge-warn', hidden: true }, 'Unsaved changes');
  const status = h('p', { class: 'ui-success', role: 'status' });
  const discardBtn = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', disabled: true }, 'Discard changes');
  const saveBtn = h('button', { type: 'submit', class: 'ui-btn ui-btn-primary', disabled: true }, 'Save');
  const draftBox = h('div', {});
  const isDirty = () => !same(values(), saved);
  const warn = (e) => {
    e.preventDefault();
    e.returnValue = '';
  };
  const update = () => {
    const dirty = isDirty();
    badge.hidden = !dirty;
    discardBtn.disabled = !dirty;
    saveBtn.disabled = !dirty;
    if (dirty) window.addEventListener('beforeunload', warn);
    else window.removeEventListener('beforeunload', warn);
  };
  const changed = () => {
    status.textContent = '';
    update();
    clearTimeout(timer);
    if (isDirty()) timer = setTimeout(() => store.set(draftKey, JSON.stringify({ values: values(), at: new Date().toISOString() })), 400);
  };
  Object.values(inputs).forEach((el) => el.addEventListener('input', changed));
  inputs.status.addEventListener('change', changed);
  discardBtn.addEventListener('click', () => {
    fill(saved);
    store.remove(draftKey);
    update();
    inputs.customer.focus();
  });

  const raw = store.get(draftKey);
  if (raw) {
    try {
      const d = JSON.parse(raw);
      if (!same(d.values, SAVED))
        draftBox.replaceChildren(
          h(
            'div',
            { class: 'ui-banner-alert ui-tone-info', role: 'status' },
            h('div', { class: 'ui-banner-alert-body' }, h('strong', {}, `You have a draft from ${new Date(d.at).toLocaleString()}.`)),
            h(
              'div',
              { class: 'ui-banner-alert-actions' },
              h('button', { type: 'button', class: 'ui-btn ui-btn-primary ui-btn-sm', onclick: () => { fill(d.values); draftBox.replaceChildren(); update(); } }, 'Restore draft'),
              h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: () => { store.remove(draftKey); draftBox.replaceChildren(); } }, 'Discard'),
            ),
          ),
        );
    } catch {
      store.remove(draftKey);
    }
  }

  const field = (key, label) => h('div', { class: 'ui-field' }, h('label', { for: `${id}-${key}` }, label), inputs[key]);
  const form = h(
    'form',
    { class: 'ui-form ui-form-wide ui-edit', novalidate: true },
    h('div', { class: 'ui-edit-head' }, h('h2', {}, heading), badge),
    draftBox,
    field('customer', 'Customer'),
    field('email', 'Email'),
    field('status', 'Status'),
    field('notes', 'Notes'),
    status,
    h('div', { class: 'ui-form-actions' }, discardBtn, saveBtn),
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    discardBtn.disabled = true;
    saveBtn.textContent = 'Saving…';
    try {
      saved = await saveRecord(values());
      store.remove(draftKey);
      status.className = 'ui-success';
      status.setAttribute('role', 'status');
      status.textContent = 'Saved.';
    } catch (err) {
      status.className = 'ui-alert';
      status.setAttribute('role', 'alert');
      status.textContent = err.message;
    }
    saveBtn.textContent = 'Save';
    update();
  });
  fill(saved);
  return form;
}
