import { useId, useState } from 'react';

type RatingProps = { label?: string; value?: string };

const WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** A one to five star rating, made of radio buttons so arrow keys work and each star is read out. */
export function Rating({ label = 'Rate your order', value = '4' }: RatingProps) {
  const id = useId();
  const [v, setV] = useState(Number(value) || 0);
  return (
    <fieldset className="ui-rating">
      <legend>{label}</legend>
      <div className="ui-rating-stars">
        {WORDS.map((word, i) => (
          <label key={word} className={i < v ? 'ui-star ui-star-on' : 'ui-star'}>
            <input className="ui-sr-only" type="radio" name={id} value={i + 1} checked={v === i + 1} onChange={() => setV(i + 1)} />
            <span className="ui-ico ui-ico-star" aria-hidden="true" />
            <span className="ui-sr-only">
              {i + 1} of 5, {word}
            </span>
          </label>
        ))}
      </div>
      <p className="ui-hint">{v ? WORDS[v - 1] : 'Not rated'}</p>
    </fieldset>
  );
}
