type SpacerProps = { size?: string };

/** Empty space between blocks: small, medium or large. */
export function Spacer({ size = 'medium' }: SpacerProps) {
  return <div className={`ui-spacer ui-spacer-${size}`} aria-hidden="true" />;
}
