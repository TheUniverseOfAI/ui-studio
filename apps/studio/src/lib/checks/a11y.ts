/**
 * The accessibility check runner. axe-core runs inside the sandboxed preview
 * (one run per theme shown); this module turns raw axe results into the rows
 * the bottom panel shows, merges light and dark, and drops stale runs.
 */
export type Theme = 'light' | 'dark';
export type Impact = 'critical' | 'serious' | 'moderate' | 'minor';

/** The parts of an axe-core result this app reads. */
export interface AxeNodeLike {
  target: unknown[];
  html: string;
  failureSummary?: string;
}
export interface AxeRuleLike {
  id: string;
  impact?: Impact | null;
  help: string;
  description?: string;
  helpUrl?: string;
  tags?: string[];
  nodes: AxeNodeLike[];
}
export interface AxeResultsLike {
  violations: AxeRuleLike[];
  incomplete: AxeRuleLike[];
  passes: AxeRuleLike[];
}

export interface CheckNode {
  target: string;
  html: string;
  summary: string;
  themes: Theme[];
}

export interface CheckItem {
  rule: string;
  status: 'fail' | 'review' | 'pass';
  impact: Impact | null;
  title: string;
  helpUrl?: string;
  wcag: string[];
  themes: Theme[];
  nodes: CheckNode[];
}

export interface CheckReport {
  items: CheckItem[];
  counts: { fail: number; review: number; pass: number };
  themes: Theme[];
  checkedAt: number;
}

/** axe rules that are about the whole document, which a block preview cannot control. */
const PAGE_LEVEL_RULES = new Set(['document-title', 'html-has-lang', 'landmark-one-main', 'page-has-heading-one', 'region', 'bypass', 'meta-viewport']);

const IMPACT_ORDER: Record<Impact, number> = { critical: 0, serious: 1, moderate: 2, minor: 3 };

const targetText = (t: unknown[]) => t.map((x) => (Array.isArray(x) ? x.join(' ') : String(x))).join(' > ');

function wcagTags(tags: string[] = []): string[] {
  return tags.filter((t) => /^wcag\d{3,4}$/.test(t)).map((t) => t.replace(/^wcag(\d)(\d)(\d+)$/, '$1.$2.$3'));
}

export function normalizeAxe(results: AxeResultsLike, theme: Theme, options: { ignorePageRules?: boolean } = {}): CheckItem[] {
  const ignore = options.ignorePageRules ?? true;
  const keep = (r: AxeRuleLike) => !(ignore && PAGE_LEVEL_RULES.has(r.id));
  const map = (r: AxeRuleLike, status: CheckItem['status']): CheckItem => ({
    rule: r.id,
    status,
    impact: r.impact ?? null,
    title: r.help,
    helpUrl: r.helpUrl,
    wcag: wcagTags(r.tags),
    themes: [theme],
    nodes: r.nodes.map((n) => ({ target: targetText(n.target), html: n.html.slice(0, 300), summary: (n.failureSummary ?? '').replace(/^Fix (any|all) of the following:\s*/i, '').trim(), themes: [theme] })),
  });
  return [...results.violations.filter(keep).map((r) => map(r, 'fail')), ...results.incomplete.filter(keep).map((r) => map(r, 'review')), ...results.passes.filter(keep).map((r) => map(r, 'pass'))];
}

/** Merges the runs for each theme: one row per rule and status, with the themes it showed up in. */
export function mergeThemes(runs: CheckItem[][]): CheckItem[] {
  const byKey = new Map<string, CheckItem>();
  for (const items of runs)
    for (const item of items) {
      const key = `${item.status}:${item.rule}`;
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, { ...item, themes: [...item.themes], nodes: item.nodes.map((n) => ({ ...n, themes: [...n.themes] })) });
        continue;
      }
      for (const t of item.themes) if (!prev.themes.includes(t)) prev.themes.push(t);
      for (const n of item.nodes) {
        const same = prev.nodes.find((p) => p.target === n.target);
        if (same) for (const t of n.themes) !same.themes.includes(t) && same.themes.push(t);
        else prev.nodes.push({ ...n });
      }
    }
  // A rule that fails in any theme is not also reported as passing.
  const failing = new Set([...byKey.values()].filter((i) => i.status !== 'pass').map((i) => i.rule));
  return [...byKey.values()].filter((i) => i.status !== 'pass' || !failing.has(i.rule)).sort(compareItems);
}

function compareItems(a: CheckItem, b: CheckItem): number {
  const s = { fail: 0, review: 1, pass: 2 };
  if (s[a.status] !== s[b.status]) return s[a.status] - s[b.status];
  const ia = a.impact ? IMPACT_ORDER[a.impact] : 9;
  const ib = b.impact ? IMPACT_ORDER[b.impact] : 9;
  return ia - ib || a.title.localeCompare(b.title);
}

export function buildReport(runs: Partial<Record<Theme, AxeResultsLike>>, now = Date.now()): CheckReport {
  const themes = (Object.keys(runs) as Theme[]).filter((t) => runs[t]);
  const items = mergeThemes(themes.map((t) => normalizeAxe(runs[t]!, t)));
  return {
    items,
    themes,
    checkedAt: now,
    counts: { fail: items.filter((i) => i.status === 'fail').length, review: items.filter((i) => i.status === 'review').length, pass: items.filter((i) => i.status === 'pass').length },
  };
}

/**
 * Collects per-theme results for one build. Results from an older build are
 * ignored, and the report is ready once every expected theme has answered.
 */
export class CheckRunner {
  private runId = 0;
  private expected: Theme[] = [];
  private results: Partial<Record<Theme, AxeResultsLike>> = {};

  constructor(private onReport: (report: CheckReport) => void) {}

  /** Call when a new build is sent to the preview. Returns the id the preview echoes back. */
  start(themes: Theme[]): number {
    this.runId += 1;
    this.expected = [...themes];
    this.results = {};
    return this.runId;
  }

  get currentRun(): number {
    return this.runId;
  }

  /** Call with each theme's raw axe results. Returns true when this completed the report. */
  receive(runId: number, theme: Theme, results: AxeResultsLike): boolean {
    if (runId !== this.runId || !this.expected.includes(theme)) return false;
    this.results[theme] = results;
    if (this.expected.every((t) => this.results[t])) {
      this.onReport(buildReport(this.results));
      return true;
    }
    return false;
  }
}

/** Options for axe.run inside the preview: WCAG 2.2 A and AA plus best practices. */
export const AXE_RUN_OPTIONS = {
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] },
  resultTypes: ['violations', 'incomplete', 'passes'],
  // No preloading of stylesheets: the preview cannot fetch other sites (fonts), and axe would only log a warning.
  preload: false,
} as const;
