import { useEffect, useMemo, useState } from 'react';
import { getProducts, type Product } from '../api/products';

type CollectionViewProps = { heading?: string; view?: string };
type View = 'grid' | 'list' | 'table';

const VIEWS: [View, string][] = [['grid', 'Grid'], ['list', 'List'], ['table', 'Table']];

/** A listing page: search, a category filter, sort and a switch between grid, list and table. Loads products from src/api/products. */
export function CollectionView({ heading = 'Products', view = 'grid' }: CollectionViewProps) {
  const [items, setItems] = useState<Product[] | undefined>();
  const [error, setError] = useState<Error | null>(null);
  const [mode, setMode] = useState<View>(view === 'list' || view === 'table' ? view : 'grid');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('name');
  const load = () => {
    setError(null);
    setItems(undefined);
    getProducts().then(setItems, (err: Error) => setError(err));
  };
  useEffect(load, []);
  const categories = useMemo(() => [...new Set((items ?? []).map((p) => p.category))].sort(), [items]);
  const shown = useMemo(
    () =>
      (items ?? [])
        .filter((p) => (!category || p.category === category) && p.name.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => (sort === 'price' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : a.name.localeCompare(b.name))),
    [items, category, query, sort],
  );

  return (
    <section className="ui-section">
      <div className="ui-container">
        <div className="ui-table-head">
          <h2 className="ui-section-title">{heading}</h2>
          <div className="ui-seg" role="group" aria-label="Show as">
            {VIEWS.map(([v, label]) => (
              <button key={v} type="button" className="ui-seg-btn" aria-pressed={mode === v} onClick={() => setMode(v)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="ui-toolbar">
          <input className="ui-input" type="search" aria-label={`Search ${heading.toLowerCase()}`} placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className="ui-input" aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select className="ui-input" aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="name">Name</option>
            <option value="price">Price, low to high</option>
            <option value="price-desc">Price, high to low</option>
          </select>
        </div>
        {error ? (
          <div className="ui-alert" role="alert">
            Could not load {heading.toLowerCase()}.{' '}
            <button type="button" className="ui-link-btn" onClick={load}>
              Try again
            </button>
          </div>
        ) : !items ? (
          <p role="status">Loading {heading.toLowerCase()}…</p>
        ) : (
          <>
            <p className="ui-muted" role="status">
              {shown.length === items.length ? `${items.length} ${heading.toLowerCase()}` : `${shown.length} of ${items.length} ${heading.toLowerCase()}`}
            </p>
            {shown.length === 0 ? (
              <div className="ui-empty">
                <p>Nothing matches. Try another word or category.</p>
                <button
                  type="button"
                  className="ui-btn ui-btn-outline"
                  onClick={() => {
                    setQuery('');
                    setCategory('');
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : mode === 'table' ? (
              <div className="ui-scroll">
                <table className="ui-table">
                  <thead>
                    <tr>
                      <th scope="col">Name</th>
                      <th scope="col">Category</th>
                      <th scope="col">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <a href="__HREF:product__">{p.name}</a>
                        </td>
                        <td>{p.category}</td>
                        <td>${p.price}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <ul className={mode === 'grid' ? 'ui-collection-grid' : 'ui-collection-list'}>
                {shown.map((p) => (
                  <li key={p.id} className="ui-card">
                    <h3>
                      <a href="__HREF:product__">{p.name}</a>
                    </h3>
                    <p>
                      {p.category} · ${p.price}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
