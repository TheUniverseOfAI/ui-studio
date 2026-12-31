import { h } from '../lib/dom.js';

/** "Docs > Guides > Setup" lines into a flat list with depth, parent and children. */
const parse = (items) => {
  const nodes = [];
  const seen = new Map();
  for (const line of items.split(';').map((l) => l.trim()).filter(Boolean)) {
    const parts = line.split('>').map((p) => p.trim());
    parts.forEach((name, depth) => {
      const path = parts.slice(0, depth + 1).join('>');
      if (seen.has(path)) return;
      const parent = depth ? seen.get(parts.slice(0, depth).join('>')) : -1;
      if (parent >= 0) nodes[parent].hasKids = true;
      seen.set(path, nodes.length);
      nodes.push({ name, depth, parent, hasKids: false });
    });
  }
  return nodes;
};

/** Folders and items that open and close. Up and Down move, Right opens or goes in, Left closes or goes up, Enter picks. Each path is "Folder > Sub folder > Item", separated by semicolons. */
export function TreeView({ label = 'Files', items = 'Projects > Website > Home page; Projects > Website > Pricing; Projects > Mobile app > Sign in; Projects > Mobile app > Settings; Shared > Brand guide; Shared > Price list' } = {}) {
  const nodes = parse(items);
  const open = new Set(nodes.map((n, i) => (n.depth === 0 ? i : -1)).filter((i) => i >= 0));
  let active = 0;
  let picked = null;
  const tree = h('ul', { class: 'ui-tree', role: 'tree', 'aria-label': label });
  const status = h('p', { class: 'ui-hint', role: 'status' }, 'Pick an item to open it.');
  const visible = () =>
    nodes.map((_, i) => i).filter((i) => {
      for (let p = nodes[i].parent; p >= 0; p = nodes[p].parent) if (!open.has(p)) return false;
      return true;
    });
  const pick = (i) => {
    picked = i;
    status.textContent = `Opened ${nodes[i].name}`;
  };
  const toggle = (i, to) => {
    if (to ?? !open.has(i)) open.add(i);
    else open.delete(i);
  };
  function render(focus = false) {
    tree.replaceChildren(
      ...visible().map((i) => {
        const n = nodes[i];
        const li = h('li', { role: 'treeitem', 'data-node': i, 'aria-level': n.depth + 1, 'aria-expanded': n.hasKids ? String(open.has(i)) : null, 'aria-selected': String(picked === i), tabindex: i === active ? '0' : '-1' }, h('span', { 'aria-hidden': 'true', class: 'ui-tree-mark' }, h('span', { class: `ui-ico ui-ico-${n.hasKids ? (open.has(i) ? 'chevron-down' : 'chevron-right') : 'dot'}` })), n.name);
        li.style.paddingLeft = `${n.depth * 20 + 8}px`;
        li.addEventListener('click', () => {
          active = i;
          if (n.hasKids) toggle(i);
          else pick(i);
          render(true);
        });
        return li;
      }),
    );
    if (focus) tree.querySelector(`[data-node="${active}"]`)?.focus();
  }
  tree.addEventListener('keydown', (e) => {
    const vis = visible();
    const at = vis.indexOf(active);
    const n = nodes[active];
    if (e.key === 'ArrowDown') active = vis[Math.min(at + 1, vis.length - 1)];
    else if (e.key === 'ArrowUp') active = vis[Math.max(at - 1, 0)];
    else if (e.key === 'ArrowRight') {
      if (n.hasKids && !open.has(active)) toggle(active, true);
      else if (n.hasKids) active += 1;
    } else if (e.key === 'ArrowLeft') {
      if (n.hasKids && open.has(active)) toggle(active, false);
      else if (n.parent >= 0) active = n.parent;
    } else if (e.key === 'Home') active = vis[0];
    else if (e.key === 'End') active = vis[vis.length - 1];
    else if (e.key === 'Enter' || e.key === ' ') {
      if (n.hasKids) toggle(active);
      else pick(active);
    } else return;
    e.preventDefault();
    render(true);
  });
  render();
  return h('div', { class: 'ui-tree-wrap' }, tree, status);
}
