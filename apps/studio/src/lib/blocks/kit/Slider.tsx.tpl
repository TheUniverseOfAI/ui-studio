import { useId, useState } from 'react';

type SliderProps = { label?: string; min?: string; max?: string; step?: string; value?: string; unit?: string };

/** A range slider with its value shown and read out. Arrow keys, Page Up and Page Down, Home and End move it. */
export function Slider({ label = 'Budget', min = '0', max = '500', step = '10', value = '120', unit = '$' }: SliderProps) {
  const id = useId();
  const [v, setV] = useState(Number(value) || 0);
  const text = unit === '$' ? `$${v}` : `${v}${unit ? ` ${unit}` : ''}`;
  return (
    <div className="ui-field ui-slider">
      <div className="ui-progress-row">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{text}</output>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={v} aria-valuetext={text} onChange={(e) => setV(Number(e.target.value))} />
      <div className="ui-slider-ends ui-hint" aria-hidden="true">
        <span>{unit === '$' ? `$${min}` : min}</span>
        <span>{unit === '$' ? `$${max}` : max}</span>
      </div>
    </div>
  );
}
