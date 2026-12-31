import { h, uid } from '../lib/dom.js';

/** A request moving through stages: approve to move it on, or send it back with a reason. Each step is kept in the history. Stages are comma separated. */
export function ApprovalFlow({ item = 'Refund of $36 for order 1040', stages = 'Requested, Team lead review, Finance review, Approved' } = {}) {
  const id = uid('approve');
  const list = stages.split(',').map((s) => s.trim()).filter(Boolean);
  let at = 1;
  let declined = false;
  const history = [{ stage: list[0], who: 'Ana Lopez', note: 'Customer says the vase arrived broken.' }];
  const steps = h('ol', { class: 'ui-wizard-steps', 'aria-label': 'Stages' });
  const status = h('p', { role: 'status' });
  const reason = h('textarea', { id: `${id}-reason`, class: 'ui-input' });
  const back = h('button', { type: 'button', class: 'ui-btn ui-btn-outline', disabled: true }, 'Send back');
  const ok = h('button', { type: 'button', class: 'ui-btn ui-btn-primary' }, 'Approve');
  const card = h('div', { class: 'ui-card ui-approve' }, h('div', { class: 'ui-field' }, h('label', { for: `${id}-reason` }, 'Reason, if you send it back'), reason), h('div', { class: 'ui-form-actions' }, back, ok));
  const log = h('ol', { class: 'ui-history' });
  function render() {
    const done = at >= list.length - 1;
    steps.replaceChildren(...list.map((s, i) => { const tick = i < at || (done && i === at); return h('li', { class: tick ? 'ui-wizard-done' : null, 'aria-current': i === at && !done ? 'step' : null }, tick ? h('span', { class: 'ui-ico ui-ico-check', 'aria-hidden': 'true' }) : h('span', { 'aria-hidden': 'true' }, String(i + 1)), ` ${s}`); }));
    status.className = declined ? 'ui-alert' : done ? 'ui-success' : 'ui-muted';
    status.textContent = declined ? 'Sent back to the person who asked.' : done ? 'Approved. The person who asked has been told.' : `Waiting for ${list[at]}.`;
    card.hidden = done || declined;
    log.replaceChildren(...history.map((e) => h('li', {}, h('strong', {}, e.stage), ` by ${e.who}: ${e.note}`)));
  }
  reason.addEventListener('input', () => (back.disabled = !reason.value.trim()));
  ok.addEventListener('click', () => { history.push({ stage: list[at], who: 'You', note: 'Approved' }); at += 1; render(); });
  back.addEventListener('click', () => { if (!reason.value.trim()) return; history.push({ stage: list[at], who: 'You', note: `Sent back: ${reason.value}` }); declined = true; render(); });
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, item), steps, status, card, h('h3', { class: 'ui-detail-sub' }, 'History'), log));
}
