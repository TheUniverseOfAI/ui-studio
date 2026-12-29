/** A miniature of a page's blocks, drawn from the page model (no iframe needed). */
import type { BlockInstance } from '../lib/page-model';

function Mini({ b }: { b: BlockInstance }) {
  switch (b.component) {
    case 'TopBar':
      return (
        <div className="mini-topbar">
          <i style={{ width: 22 }} />
          <span>
            <i />
            <i />
            <i />
          </span>
          <b />
        </div>
      );
    case 'Hero':
      return (
        <div className={`mini-hero${b.props.layout === 'left' ? ' left' : ''}`}>
          <i className="h" />
          <i className="s" />
          <span>
            <b />
            <em />
          </span>
        </div>
      );
    case 'FeatureCards':
      return (
        <div className="mini-cards">
          <i />
          <i />
          <i />
        </div>
      );
    case 'Footer':
      return <div className="mini-footer" />;
    case 'SignIn':
    case 'ContactForm':
      return (
        <div className="mini-form">
          <div>
            <i className="h" />
            <i className="f" />
            <i className="f" />
            {b.component === 'ContactForm' && <i className="f tall" />}
            <b />
          </div>
        </div>
      );
    default:
      return <div className="mini-custom" />;
  }
}

export function PageThumb({ blocks }: { blocks: BlockInstance[] }) {
  if (!blocks.length) return <div className="mini-empty">Empty page</div>;
  return (
    <div className="mini-page" aria-hidden="true">
      {blocks.slice(0, 6).map((b) => (
        <Mini key={b.id} b={b} />
      ))}
    </div>
  );
}
