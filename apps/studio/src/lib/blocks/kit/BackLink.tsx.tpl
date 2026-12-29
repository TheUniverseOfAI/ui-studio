type BackLinkProps = { label?: string; to?: string };

const ROUTER = __ROUTER__;

/** A link back to the page above this one, like the list a record came from. */
export function BackLink({ label = 'Back to orders', to = '/orders' }: BackLinkProps) {
  const path = to.replace(/^\//, '');
  return (
    <a className="ui-back" href={ROUTER ? `#/${path}` : `#${path || 'top'}`}>
      <span aria-hidden="true">←</span> {label}
    </a>
  );
}
