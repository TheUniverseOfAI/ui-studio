import { Children, type ReactNode, useId, useState } from 'react';

type AccordionProps = { labels?: string; open?: string; children?: ReactNode };

/** Sections that open and close. Each block dropped inside is one section, in the order of the labels. */
export function Accordion({ labels = 'Shipping, Returns, Warranty', open = 'first', children }: AccordionProps) {
  const id = useId();
  const names = labels.split(',').map((l) => l.trim()).filter(Boolean);
  const parts = Children.toArray(children);
  const [shown, setShown] = useState<boolean[]>(() => names.map((_, i) => open === 'all' || (open === 'first' && i === 0)));
  const toggle = (i: number) => setShown((s) => s.map((v, k) => (k === i ? !v : v)));
  return (
    <div className="ui-accordion">
      {names.map((name, i) => (
        <div key={name} className="ui-accordion-item">
          <h3>
            <button id={`${id}-head-${i}`} type="button" aria-expanded={!!shown[i]} aria-controls={`${id}-part-${i}`} onClick={() => toggle(i)}>
              {name}
              <span className={`ui-ico ui-ico-${shown[i] ? 'minus' : 'plus'}`} aria-hidden="true" />
            </button>
          </h3>
          <div id={`${id}-part-${i}`} role="region" aria-labelledby={`${id}-head-${i}`} className="ui-accordion-part" hidden={!shown[i]}>
            {parts[i] ?? <p className="ui-muted">Nothing in {name} yet.</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
