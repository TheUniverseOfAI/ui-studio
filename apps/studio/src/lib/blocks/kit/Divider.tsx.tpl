type DividerProps = { label?: string; spacing?: string };

/** A line between parts of the page, with an optional label in the middle. */
export function Divider({ label = '', spacing = 'normal' }: DividerProps) {
  if (!label) return <hr className={`ui-divider ui-divider-${spacing}`} />;
  return (
    <div className={`ui-divider-label ui-divider-${spacing}`} role="separator" aria-label={label}>
      <span aria-hidden="true">{label}</span>
    </div>
  );
}
