import { useEffect, useId, useState } from 'react';

type TooltipProps = { label?: string; tip?: string };

/** A short hint that shows on hover or keyboard focus, and hides with Escape. Keep it to a few words; it is read out with the button. */
export function Tooltip({ label = 'Export', tip = 'Download the table as CSV' }: TooltipProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!shown) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setShown(false);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [shown]);
  return (
    <span className="ui-tip-wrap" onMouseEnter={() => setShown(true)} onMouseLeave={() => setShown(false)}>
      <button type="button" className="ui-btn ui-btn-outline" aria-describedby={`${id}-tip`} onFocus={() => setShown(true)} onBlur={() => setShown(false)}>
        {label}
      </button>
      <span id={`${id}-tip`} role="tooltip" className={`ui-tip${shown ? ' ui-tip-shown' : ''}`}>
        {tip}
      </span>
    </span>
  );
}
