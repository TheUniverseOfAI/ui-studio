type BreadcrumbsProps = { trail?: string };

const ROUTER = __ROUTER__;
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Where this page sits: each step links back up, and the last one is the page you are on. Steps are comma separated, starting with Home. */
export function Breadcrumbs({ trail = 'Home, Orders, Order 1042' }: BreadcrumbsProps) {
  const steps = trail.split(',').map((s) => s.trim()).filter(Boolean);
  const href = (i: number) => {
    const path = steps.slice(1, i + 1).map(slug).join('/');
    return ROUTER ? `#/${path}` : `#${path || 'top'}`;
  };
  return (
    <nav className="ui-breadcrumbs" aria-label="Breadcrumb">
      <ol>
        {steps.map((step, i) => (
          <li key={`${step}-${i}`}>
            {i === steps.length - 1 ? <span aria-current="page">{step}</span> : <a href={href(i)}>{step}</a>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
