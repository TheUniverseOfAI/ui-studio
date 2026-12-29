import { type FormEvent, useId, useState } from 'react';

type CommentThreadProps = { heading?: string; me?: string };
type Comment = { id: string; who: string; text: string; when: string; replies: Comment[] };

const START: Comment[] = [
  { id: 'k1', who: 'Omar Haddad', text: 'Should we offer gift wrap on the mugs?', when: '2 hours ago', replies: [{ id: 'k2', who: 'Ana Lopez', text: 'Yes, for $4. I can source the paper.', when: '1 hour ago', replies: [] }] },
  { id: 'k3', who: 'Maya Chen', text: 'The new photos look great.', when: 'Yesterday', replies: [] },
];

/** Comments with replies: write one, reply under another, and edit or remove your own. Saving goes to your API; here it stays on the page. */
export function CommentThread({ heading = 'Comments', me = 'You' }: CommentThreadProps) {
  const id = useId();
  const [items, setItems] = useState(START);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const update = (list: Comment[], target: string, fn: (c: Comment) => Comment | null): Comment[] =>
    list.flatMap((c) => {
      if (c.id === target) {
        const next = fn(c);
        return next ? [next] : [];
      }
      return [{ ...c, replies: update(c.replies, target, fn) }];
    });
  const post = (e: FormEvent<HTMLFormElement>, parent: string | null) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('text') ?? '').trim();
    if (!text) return;
    const c: Comment = { id: String(Date.now()), who: me, text, when: 'Just now', replies: [] };
    setItems(parent ? update(items, parent, (p) => ({ ...p, replies: [...p.replies, c] })) : [...items, c]);
    setReplyTo(null);
    setMsg(parent ? 'Reply posted.' : 'Comment posted.');
    e.currentTarget.reset();
  };
  const save = (e: FormEvent<HTMLFormElement>, target: string) => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('text') ?? '').trim();
    if (text) setItems(update(items, target, (c) => ({ ...c, text })));
    setEditing(null);
    setMsg('Comment updated.');
  };
  const render = (list: Comment[], depth: number) => (
    <ul className={depth ? 'ui-comments ui-replies' : 'ui-comments'}>
      {list.map((c) => (
        <li key={c.id} className="ui-comment">
          <div className="ui-comment-head">
            <strong>{c.who}</strong> <span className="ui-muted">{c.when}</span>
          </div>
          {editing === c.id ? (
            <form className="ui-comment-form" onSubmit={(e) => save(e, c.id)}>
              <textarea name="text" className="ui-input" aria-label="Edit your comment" defaultValue={c.text} />
              <div className="ui-form-actions">
                <button type="button" className="ui-btn ui-btn-outline ui-btn-sm" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">
                  Save
                </button>
              </div>
            </form>
          ) : (
            <p>{c.text}</p>
          )}
          <div className="ui-comment-actions">
            {depth < 2 ? (
              <button type="button" className="ui-link-btn" onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}>
                Reply<span className="ui-sr-only"> to {c.who}</span>
              </button>
            ) : null}
            {c.who === me ? (
              <>
                <button type="button" className="ui-link-btn" onClick={() => setEditing(c.id)}>
                  Edit
                </button>
                <button
                  type="button"
                  className="ui-link-btn"
                  onClick={() => {
                    setItems(update(items, c.id, () => null));
                    setMsg('Comment removed.');
                  }}
                >
                  Remove
                </button>
              </>
            ) : null}
          </div>
          {replyTo === c.id ? (
            <form className="ui-comment-form" onSubmit={(e) => post(e, c.id)}>
              <textarea name="text" className="ui-input" aria-label={`Reply to ${c.who}`} />
              <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">
                Post reply
              </button>
            </form>
          ) : null}
          {c.replies.length ? render(c.replies, depth + 1) : null}
        </li>
      ))}
    </ul>
  );
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        {render(items, 0)}
        <form className="ui-comment-form" onSubmit={(e) => post(e, null)}>
          <label htmlFor={`${id}-new`}>Add a comment</label>
          <textarea id={`${id}-new`} name="text" className="ui-input" />
          <button type="submit" className="ui-btn ui-btn-primary">
            Post comment
          </button>
        </form>
      </div>
    </section>
  );
}
