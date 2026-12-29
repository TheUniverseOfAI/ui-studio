import { useId, useState } from 'react';

type SwitchProps = { label?: string; on?: string };

/** An on and off switch that takes effect at once, like a setting. */
export function Switch({ label = 'Email notifications', on = 'yes' }: SwitchProps) {
  const id = useId();
  const [checked, setChecked] = useState(on === 'yes');
  return (
    <div className="ui-switch-row">
      <span id={`${id}-label`}>{label}</span>
      <button type="button" role="switch" className="ui-switch" aria-checked={checked} aria-labelledby={`${id}-label`} onClick={() => setChecked(!checked)}>
        <span className="ui-switch-thumb" aria-hidden="true" />
      </button>
      <span className="ui-hint" aria-hidden="true">
        {checked ? 'On' : 'Off'}
      </span>
    </div>
  );
}
