import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../src/lib/blocks/registry';
import { COVERAGE } from '../src/lib/coverage';
import { pageType } from '../src/lib/setup/pages';

describe('the coverage list', () => {
  it('has the 80 kinds, numbered 1 to 80', () => {
    expect(COVERAGE.map((r) => r.n)).toEqual(Array.from({ length: 80 }, (_, i) => i + 1));
  });

  it('names only blocks and page types that exist', () => {
    for (const r of COVERAGE)
      for (const ref of r.refs) {
        const ok = ref.startsWith('page:') ? !!pageType(ref.slice(5)) : LIBRARY.some((b) => b.id === ref);
        expect(ok, `${r.n} ${r.name}: ${ref}`).toBe(true);
      }
  });

  it('a covered or partial row says what covers it', () => {
    for (const r of COVERAGE) if (r.status !== 'missing') expect(r.refs.length + (r.note ? 1 : 0), r.name).toBeGreaterThan(0);
    for (const r of COVERAGE) if (r.status === 'partial') expect(r.note, r.name).toBeTruthy();
  });
});
