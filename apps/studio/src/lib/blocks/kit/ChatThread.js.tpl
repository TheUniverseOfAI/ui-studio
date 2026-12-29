import { h } from '../lib/dom.js';

const START = [
  { id: 'c1', name: 'Omar Haddad', messages: [{ from: 'Omar Haddad', text: 'Did the wholesale order go out?', at: '09:12' }, { from: 'You', text: 'Yes, this morning. Tracking is in the order.', at: '09:15' }] },
  { id: 'c2', name: 'Ana Lopez', messages: [{ from: 'Ana Lopez', text: 'The photos for the new mugs are ready.', at: 'Yesterday' }] },
  { id: 'c3', name: 'Team', messages: [{ from: 'Maya Chen', text: 'Office is closed on the 24th.', at: 'Monday' }] },
];

/** Conversations and messages: pick a conversation, read it, and send a message. New messages are read out. Sending goes to your realtime service; here it stays on the page. */
export function ChatThread({ me = 'You' } = {}) {
  const convos = START.map((c) => ({ ...c, messages: [...c.messages] }));
  let current = convos[0];
  const nav = h('ul', {});
  const title = h('h2', { class: 'ui-chat-title' });
  const messages = h('ol', { class: 'ui-chat-messages', 'aria-live': 'polite' });
  const input = h('input', { class: 'ui-input', placeholder: 'Write a message' });
  const send = h('button', { type: 'submit', class: 'ui-btn ui-btn-primary', disabled: true }, 'Send');
  const form = h('form', { class: 'ui-chat-compose' }, input, send);
  input.addEventListener('input', () => (send.disabled = !input.value.trim()));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) return;
    current.messages.push({ from: me, text: input.value.trim(), at: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) });
    input.value = '';
    send.disabled = true;
    render();
  });
  function render() {
    nav.replaceChildren(...convos.map((c) => h('li', {}, h('button', { type: 'button', 'aria-current': c === current ? 'true' : null, onclick: () => { current = c; render(); } }, h('strong', {}, c.name), h('span', { class: 'ui-muted' }, c.messages[c.messages.length - 1]?.text ?? '')))));
    title.textContent = current.name;
    messages.setAttribute('aria-label', `Messages with ${current.name}`);
    input.setAttribute('aria-label', `Message ${current.name}`);
    messages.replaceChildren(...current.messages.map((m) => h('li', { class: m.from === me ? 'ui-msg ui-msg-mine' : 'ui-msg' }, h('span', { class: 'ui-sr-only' }, `${m.from} said: `), h('p', {}, m.text), h('span', { class: 'ui-msg-at' }, m.at))));
    // Scroll the message list, not the page, to the newest message.
    messages.scrollTop = messages.scrollHeight;
  }
  render();
  return h('section', { class: 'ui-section' }, h('div', { class: 'ui-container ui-chat' }, h('nav', { class: 'ui-chat-list', 'aria-label': 'Conversations' }, nav), h('div', { class: 'ui-chat-main' }, title, messages, form)));
}
