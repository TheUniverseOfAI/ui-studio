import { useState } from 'react';

type ButtonGroupProps = { label?: string; buttons?: string };

/** Related actions side by side. The first one is the main action. Buttons are comma separated. */
export function ButtonGroup({ label = 'Document actions', buttons = 'Save, Preview, Share' }: ButtonGroupProps) {
  const items = buttons.split(',').map((b) => b.trim()).filter(Boolean);
  const [last, setLast] = useState('');
  return (
    <div className="ui-btn-group-wrap">
      <div className="ui-btn-group" role="group" aria-label={label}>
        {items.map((item, i) => (
          <button key={item} type="button" className={`ui-btn ${i === 0 ? 'ui-btn-primary' : 'ui-btn-outline'}`} onClick={() => setLast(item)}>
            {item}
          </button>
        ))}
      </div>
      <p className="ui-sr-only" role="status">
        {last ? `${last} pressed` : ''}
      </p>
    </div>
  );
}
