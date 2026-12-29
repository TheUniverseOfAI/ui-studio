import { type FormEvent, useId, useState } from 'react';

type TaskListProps = { heading?: string; people?: string };
type Task = { id: string; title: string; who: string; due: string; done: boolean };

const START: Task[] = [
  { id: 't1', title: 'Order new mug boxes', who: 'Ana', due: '2026-12-23', done: false },
  { id: 't2', title: 'Reply to the wholesale enquiry', who: 'Omar', due: '2026-12-22', done: false },
  { id: 't3', title: 'Send the December newsletter', who: 'Maya', due: '2026-12-20', done: true },
];

/** A team task list: add a task with who does it and when, tick it off, and filter to what is open, done or late. People are comma separated. */
export function TaskList({ heading = 'Tasks', people = 'Maya, Omar, Ana' }: TaskListProps) {
  const id = useId();
  const who = people.split(',').map((p) => p.trim()).filter(Boolean);
  const [tasks, setTasks] = useState(START);
  const [filter, setFilter] = useState('open');
  const [msg, setMsg] = useState('');
  const today = new Date().toISOString().slice(0, 10);
  const shown = tasks.filter((t) => (filter === 'open' ? !t.done : filter === 'done' ? t.done : filter === 'late' ? !t.done && t.due < today : true));
  const add = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const title = String(f.get('title') ?? '').trim();
    if (!title) return;
    setTasks([{ id: String(Date.now()), title, who: String(f.get('who')), due: String(f.get('due') || today), done: false }, ...tasks]);
    setMsg(`${title} added.`);
    e.currentTarget.reset();
  };
  return (
    <section className="ui-section">
      <div className="ui-container ui-narrow">
        <h2 className="ui-section-title">{heading}</h2>
        <form className="ui-task-add" onSubmit={add}>
          <input name="title" className="ui-input" aria-label="New task" placeholder="Add a task" required />
          <select name="who" className="ui-input" aria-label="Who does it">
            {who.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <input name="due" className="ui-input" type="date" aria-label="Due date" />
          <button type="submit" className="ui-btn ui-btn-primary">
            Add
          </button>
        </form>
        <div className="ui-seg" role="group" aria-label="Show">
          {[
            ['open', 'Open'],
            ['late', 'Late'],
            ['done', 'Done'],
            ['all', 'All'],
          ].map(([v, l]) => (
            <button key={v} type="button" className="ui-seg-btn" aria-pressed={filter === v} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <p className="ui-sr-only" role="status">
          {msg}
        </p>
        <ul className="ui-rows ui-tasks">
          {shown.length === 0 ? <li className="ui-row ui-muted">Nothing here.</li> : null}
          {shown.map((t) => (
            <li key={t.id} className={`ui-row${t.done ? ' ui-task-done' : ''}`}>
              <span className="ui-check">
                <input
                  id={`${id}-${t.id}`}
                  type="checkbox"
                  checked={t.done}
                  onChange={() => {
                    setTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)));
                    setMsg(`${t.title} ${t.done ? 'opened again' : 'done'}.`);
                  }}
                />
                <label htmlFor={`${id}-${t.id}`}>{t.title}</label>
              </span>
              <span className="ui-muted">
                {t.who} · <time dateTime={t.due}>{t.due}</time> {!t.done && t.due < today ? <span className="ui-badge ui-badge-warn">Late</span> : null}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
