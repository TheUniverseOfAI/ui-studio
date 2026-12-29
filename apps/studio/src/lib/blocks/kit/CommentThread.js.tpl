import { h, uid } from '../lib/dom.js';

const START = [
  { id: 'k1', who: 'Omar Haddad', text: 'Should we offer gift wrap on the mugs?', when: '2 hours ago', replies: [{ id: 'k2', who: 'Ana Lopez', text: 'Yes, for $4. I can source the paper.', when: '1 hour ago', replies: [] }] },
  { id: 'k3', who: 'Maya Chen', text: 'The new photos look great.', when: 'Yesterday', replies: [] },
];

/** Comments with replies: write one, reply under another, and edit or remove your own. Saving goes to your API; here it stays on the page. */
export function CommentThread({ heading = 'Comments', me = 'You' } = {}) {
  const id = uid('comments');
  const items = JSON.parse(JSON.stringify(START));
  let replyTo = null;
  let editing = null;
  const status = h('p', { class: 'ui-sr-only', role: 'status' });
  const tree = h('div', {});
  const remove = (list, target) => {
    const i = list.findIndex((c) => c.id === target);
    if (i >= 0) list.splice(i, 1);
    else list.forEach((c) => remove(c.replies, target));
  };
  const textForm = (label, button, onsave, value = '', cancel = null) => {
    const area = h('textarea', { name: 'text', class: 'ui-input', 'aria-label': label });
    area.value = value;
    const form = h('form', { class: 'ui-comment-form' }, area, cancel ? h('div', { class: 'ui-form-actions' }, h('button', { type: 'button', class: 'ui-btn ui-btn-outline ui-btn-sm', onclick: cancel }, 'Cancel'), h('button', { type: 'submit', class: 'ui-btn ui-btn-primary ui-btn-sm' }, button)) : h('button', { type: 'submit', class: 'ui-btn ui-btn-primary ui-btn-sm' }, button));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (area.value.trim()) onsave(area.value.trim());
    });
    return form;
  };
  const list = (comments, depth) =>
    h(
      'ul',
      { class: depth ? 'ui-comments ui-replies' : 'ui-comments' },
      comments.map((c) =>
        h(
          'li',
          { class: 'ui-comment' },
          h('div', { class: 'ui-comment-head' }, h('strong', {}, c.who), ' ', h('span', { class: 'ui-muted' }, c.when)),
          editing === c.id ? textForm('Edit your comment', 'Save', (text) => { c.text = text; editing = null; status.textContent = 'Comment updated.'; render(); }, c.text, () => { editing = null; render(); }) : h('p', {}, c.text),
          h(
            'div',
            { class: 'ui-comment-actions' },
            depth < 2 ? h('button', { type: 'button', class: 'ui-link-btn', onclick: () => { replyTo = replyTo === c.id ? null : c.id; render(); } }, 'Reply', h('span', { class: 'ui-sr-only' }, ` to ${c.who}`)) : null,
            c.who === me ? h('button', { type: 'button', class: 'ui-link-btn', onclick: () => { editing = c.id; render(); } }, 'Edit') : null,
            c.who === me ? h('button', { type: 'button', class: 'ui-link-btn', onclick: () => { remove(items, c.id); status.textContent = 'Comment removed.'; render(); } }, 'Remove') : null,
          ),
          replyTo === c.id ? textForm(`Reply to ${c.who}`, 'Post reply', (text) => { c.replies.push({ id: String(Date.now()), who: me, text, when: 'Just now', replies: [] }); replyTo = null; status.textContent = 'Reply posted.'; render(); }) : null,
          c.replies.length ? list(c.replies, depth + 1) : null,
        ),
      ),
    );
  function render() {
    tree.replaceChildren(list(items, 0));
  }
  const area = h('textarea', { id: `${id}-new`, name: 'text', class: 'ui-input' });
  const form = h('form', { class: 'ui-comment-form' }, h('label', { for: `${id}-new` }, 'Add a comment'), area, h('button', { type: 'submit', class: 'ui-btn ui-btn-primary' }, 'Post comment'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!area.value.trim()) return;
    items.push({ id: String(Date.now()), who: me, text: area.value.trim(), when: 'Just now', replies: [] });
    area.value = '';
    status.textContent = 'Comment posted.';
    render();
  });
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-narrow' }, h('h2', { class: 'ui-section-title' }, heading), status, tree, form));
}
