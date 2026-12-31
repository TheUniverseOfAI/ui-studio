import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

type TreeViewProps = { label?: string; items?: string };
type Node = { name: string; depth: number; parent: number; hasKids: boolean };

/** "Docs > Guides > Setup" lines into a flat list with depth, parent and children. */
const parse = (items: string): Node[] => {
  const nodes: Node[] = [];
  const seen = new Map<string, number>();
  for (const line of items.split(';').map((l) => l.trim()).filter(Boolean)) {
    const parts = line.split('>').map((p) => p.trim());
    parts.forEach((name, depth) => {
      const path = parts.slice(0, depth + 1).join('>');
      if (seen.has(path)) return;
      const parent = depth ? seen.get(parts.slice(0, depth).join('>'))! : -1;
      if (parent >= 0) nodes[parent].hasKids = true;
      seen.set(path, nodes.length);
      nodes.push({ name, depth, parent, hasKids: false });
    });
  }
  return nodes;
};

/** Folders and items that open and close. Up and Down move, Right opens or goes in, Left closes or goes up, Enter picks. Each path is "Folder > Sub folder > Item", separated by semicolons. */
export function TreeView({ label = 'Files', items = 'Projects > Website > Home page; Projects > Website > Pricing; Projects > Mobile app > Sign in; Projects > Mobile app > Settings; Shared > Brand guide; Shared > Price list' }: TreeViewProps) {
  const nodes = parse(items);
  const [open, setOpen] = useState<Set<number>>(() => new Set(nodes.map((n, i) => (n.depth === 0 ? i : -1)).filter((i) => i >= 0)));
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [engaged, setEngaged] = useState(false);
  const tree = useRef<HTMLUListElement>(null);
  const visible = nodes.map((_, i) => i).filter((i) => {
    for (let p = nodes[i].parent; p >= 0; p = nodes[p].parent) if (!open.has(p)) return false;
    return true;
  });
  useEffect(() => {
    if (engaged) tree.current?.querySelector<HTMLElement>(`[data-node="${active}"]`)?.focus();
  }, [active, engaged]);
  const toggle = (i: number, to?: boolean) => {
    const next = new Set(open);
    if (to ?? !next.has(i)) next.add(i);
    else next.delete(i);
    setOpen(next);
  };
  const onKey = (e: KeyboardEvent) => {
    setEngaged(true);
    const at = visible.indexOf(active);
    const n = nodes[active];
    if (e.key === 'ArrowDown') setActive(visible[Math.min(at + 1, visible.length - 1)]);
    else if (e.key === 'ArrowUp') setActive(visible[Math.max(at - 1, 0)]);
    else if (e.key === 'ArrowRight') {
      if (n.hasKids && !open.has(active)) toggle(active, true);
      else if (n.hasKids) setActive(active + 1);
    } else if (e.key === 'ArrowLeft') {
      if (n.hasKids && open.has(active)) toggle(active, false);
      else if (n.parent >= 0) setActive(n.parent);
    } else if (e.key === 'Home') setActive(visible[0]);
    else if (e.key === 'End') setActive(visible[visible.length - 1]);
    else if (e.key === 'Enter' || e.key === ' ') {
      if (n.hasKids) toggle(active);
      else setPicked(active);
    } else return;
    e.preventDefault();
  };
  return (
    <div className="ui-tree-wrap">
      <ul ref={tree} className="ui-tree" role="tree" aria-label={label} onKeyDown={onKey}>
        {visible.map((i) => {
          const n = nodes[i];
          return (
            <li
              key={i}
              role="treeitem"
              data-node={i}
              aria-level={n.depth + 1}
              aria-expanded={n.hasKids ? open.has(i) : undefined}
              aria-selected={picked === i}
              tabIndex={i === active ? 0 : -1}
              style={{ paddingLeft: `${n.depth * 20 + 8}px` }}
              onClick={() => {
                setEngaged(true);
                setActive(i);
                if (n.hasKids) toggle(i);
                else setPicked(i);
              }}
            >
              <span aria-hidden="true" className="ui-tree-mark">
                <span className={`ui-ico ui-ico-${n.hasKids ? (open.has(i) ? 'chevron-down' : 'chevron-right') : 'dot'}`} />
              </span>
              {n.name}
            </li>
          );
        })}
      </ul>
      <p className="ui-hint" role="status">
        {picked !== null ? `Opened ${nodes[picked].name}` : 'Pick an item to open it.'}
      </p>
    </div>
  );
}
