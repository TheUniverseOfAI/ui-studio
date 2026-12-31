import { useId, useState } from 'react';

type NumberStepperProps = { label?: string; min?: string; max?: string; value?: string };

/** A number with minus and plus buttons, kept between the lowest and highest values. */
export function NumberStepper({ label = 'Guests', min = '1', max = '12', value = '2' }: NumberStepperProps) {
  const id = useId();
  const lo = Number(min) || 0;
  const hi = Number(max) || 99;
  const [v, setV] = useState(Number(value) || lo);
  const set = (n: number) => setV(Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo)));
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <div className="ui-stepper">
        <button type="button" className="ui-btn ui-btn-outline" aria-label={`Fewer ${label.toLowerCase()}`} disabled={v <= lo} onClick={() => set(v - 1)}>
          <span className="ui-ico ui-ico-minus" aria-hidden="true" />
        </button>
        <input id={id} className="ui-input" type="number" inputMode="numeric" min={lo} max={hi} value={v} onChange={(e) => set(Number(e.target.value))} />
        <button type="button" className="ui-btn ui-btn-outline" aria-label={`More ${label.toLowerCase()}`} disabled={v >= hi} onClick={() => set(v + 1)}>
          <span className="ui-ico ui-ico-plus" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
