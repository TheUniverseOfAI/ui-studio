import { useMemo, useState } from 'react';
import { IconSearch } from '../components/Icons';
import { LIBRARY } from '../lib/blocks/registry';
import { COVERAGE, COVERAGE_GROUPS, coverageCounts, type CoverageStatus } from '../lib/coverage';
import { pageType } from '../lib/setup/pages';

const LABEL: Record<CoverageStatus, string> = { covered: 'Covered', partial: 'Partial', missing: 'Not yet' };
const BADGE: Record<CoverageStatus, string> = { covered: 'badge-ok', partial: 'badge-warn', missing: 'badge-bad' };

/** A ref's name: the library block's title, or the page type's, ending in "page". */
const refName = (ref: string) => {
  if (!ref.startsWith('page:')) return LIBRARY.find((b) => b.id === ref)?.title ?? ref;
  const title = pageType(ref.slice(5))?.title ?? ref;
  return /page$/i.test(title) ? title : `${title} page`;
};

/** The 80 kinds of web app screens and parts, and which blocks and page types cover each one. */
export function Coverage() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CoverageStatus | ''>('');
  const counts = coverageCounts();
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => COVERAGE.filter((r) => (!status || r.status === status) && (!q || `${r.name} ${r.refs.map(refName).join(' ')} ${r.note ?? ''}`.toLowerCase().includes(q))), [q, status]);

  return (
    <div className="page coverage">
      <h1 className="text-2xl font-semibold">Coverage</h1>
      <p className="text-muted mt-2">The 80 kinds of screens and parts a web app needs, and the blocks and page types in UI Studio that build each one. Each works in React 19, 18 and 17, in TypeScript or JavaScript, in pure JavaScript, and in all three styles in light and dark.</p>
      <div className="coverage-counts" role="group" aria-label="Show">
        <button type="button" className="coverage-count" aria-pressed={status === ''} onClick={() => setStatus('')}>
          <strong>{COVERAGE.length}</strong> All
        </button>
        {(['covered', 'partial', 'missing'] as CoverageStatus[]).map((s) => (
          <button key={s} type="button" className="coverage-count" aria-pressed={status === s} onClick={() => setStatus(status === s ? '' : s)}>
            <strong>{counts[s]}</strong> {LABEL[s]}
          </button>
        ))}
      </div>
      <label className="search coverage-search">
        <IconSearch />
        <span className="sr-only">Search the list</span>
        <input type="search" placeholder="Search, like table or sign in" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p className="sr-only" role="status">
        {rows.length} shown
      </p>
      {COVERAGE_GROUPS.map((g) => {
        const inGroup = rows.filter((r) => r.group === g);
        if (!inGroup.length) return null;
        return (
          <section key={g} className="coverage-group" aria-labelledby={`cov-${g.replace(/\W+/g, '-')}`}>
            <h2 id={`cov-${g.replace(/\W+/g, '-')}`} className="coverage-group-title">
              {g}
            </h2>
            <table className="coverage-table">
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Status</th>
                  <th scope="col">Built with</th>
                </tr>
              </thead>
              <tbody>
                {inGroup.map((r) => (
                  <tr key={r.n}>
                    <td className="text-muted">{String(r.n).padStart(2, '0')}</td>
                    <th scope="row">
                      {r.name}
                      {r.priority !== 'Keep' ? <span className="coverage-priority">{r.priority}</span> : null}
                    </th>
                    <td>
                      <span className={`badge ${BADGE[r.status]}`}>{LABEL[r.status]}</span>
                    </td>
                    <td>
                      {r.refs.length ? (
                        <ul className="coverage-refs">
                          {r.refs.map((ref) => (
                            <li key={ref}>{refName(ref)}</li>
                          ))}
                        </ul>
                      ) : null}
                      {r.note ? <p className="text-sm text-muted">{r.note}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}
      {rows.length === 0 ? <p className="text-muted mt-2">Nothing matches.</p> : null}
    </div>
  );
}
