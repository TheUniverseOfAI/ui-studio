import { type FormEvent, useEffect, useRef, useState } from 'react';

type ChatThreadProps = { me?: string };
type Msg = { from: string; text: string; at: string };
type Conversation = { id: string; name: string; messages: Msg[] };

const START: Conversation[] = [
  { id: 'c1', name: 'Omar Haddad', messages: [{ from: 'Omar Haddad', text: 'Did the wholesale order go out?', at: '09:12' }, { from: 'You', text: 'Yes, this morning. Tracking is in the order.', at: '09:15' }] },
  { id: 'c2', name: 'Ana Lopez', messages: [{ from: 'Ana Lopez', text: 'The photos for the new mugs are ready.', at: 'Yesterday' }] },
  { id: 'c3', name: 'Team', messages: [{ from: 'Maya Chen', text: 'Office is closed on the 24th.', at: 'Monday' }] },
];

/** Conversations and messages: pick a conversation, read it, and send a message. New messages are read out. Sending goes to your realtime service; here it stays on the page. */
export function ChatThread({ me = 'You' }: ChatThreadProps) {
  const [convos, setConvos] = useState(START);
  const [open, setOpen] = useState('c1');
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const current = convos.find((c) => c.id === open) ?? convos[0];
  useEffect(() => {
    // Scroll the message list, not the page, to the newest message.
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [current.messages.length]);
  const send = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const at = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    setConvos(convos.map((c) => (c.id === current.id ? { ...c, messages: [...c.messages, { from: me, text: text.trim(), at }] } : c)));
    setText('');
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-chat">
        <nav className="ui-chat-list" aria-label="Conversations">
          <ul>
            {convos.map((c) => (
              <li key={c.id}>
                <button type="button" aria-current={c.id === current.id ? 'true' : undefined} onClick={() => setOpen(c.id)}>
                  <strong>{c.name}</strong>
                  <span className="ui-muted">{c.messages[c.messages.length - 1]?.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ui-chat-main">
          <h2 className="ui-chat-title">{current.name}</h2>
          <ol ref={list} className="ui-chat-messages" aria-live="polite" aria-label={`Messages with ${current.name}`}>
            {current.messages.map((m, i) => (
              <li key={i} className={m.from === me ? 'ui-msg ui-msg-mine' : 'ui-msg'}>
                <span className="ui-sr-only">{m.from} said: </span>
                <p>{m.text}</p>
                <span className="ui-msg-at">{m.at}</span>
              </li>
            ))}
          </ol>
          <form className="ui-chat-compose" onSubmit={send}>
            <input className="ui-input" aria-label={`Message ${current.name}`} placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="ui-btn ui-btn-primary" disabled={!text.trim()}>
              Send
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
