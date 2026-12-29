import { Children, type KeyboardEvent, type ReactNode, useId, useRef, useState } from 'react';

type TabsProps = { labels?: string; children?: ReactNode };

/** Tabs over panels. Each block dropped inside is one panel, in the order of the labels. Arrow keys move between tabs. */
export function Tabs({ labels = 'Overview, Activity, Settings', children }: TabsProps) {
  const id = useId();
  const names = labels.split(',').map((l) => l.trim()).filter(Boolean);
  const panels = Children.toArray(children);
  const [current, setCurrent] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (i: number) => {
    const next = (i + names.length) % names.length;
    setCurrent(next);
    tabs.current[next]?.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(current + 1);
    else if (e.key === 'ArrowLeft') go(current - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(names.length - 1);
    else return;
    e.preventDefault();
  };
  return (
    <div className="ui-tabs">
      <div className="ui-tablist" role="tablist" onKeyDown={onKey}>
        {names.map((name, i) => (
          <button
            key={name}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={`${id}-tab-${i}`}
            type="button"
            role="tab"
            aria-selected={i === current}
            aria-controls={`${id}-panel-${i}`}
            tabIndex={i === current ? 0 : -1}
            onClick={() => setCurrent(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {names.map((name, i) => (
        <div key={name} id={`${id}-panel-${i}`} className="ui-tabpanel" role="tabpanel" aria-labelledby={`${id}-tab-${i}`} tabIndex={0} hidden={i !== current}>
          {panels[i] ?? <p className="ui-muted">Nothing in {name} yet.</p>}
        </div>
      ))}
    </div>
  );
}
