/**
 * The 80 kinds of web app screens and parts, from the Orbit UI audit, and
 * what UI Studio offers for each. A row is "covered" when the blocks or page
 * types it names do the whole job, "partial" when they do part of it, and
 * "missing" when nothing does yet. The names in `refs` are library block ids
 * or page type ids (page:<id>); a test checks that each one exists.
 */
export type CoverageStatus = 'covered' | 'partial' | 'missing';
export type CoverageGroup = 'Entry and identity' | 'Workspace and records' | 'Workflows and collaboration' | 'Accounts and admin' | 'Operations and recovery' | 'UI building blocks' | 'Cross-cutting';

export interface CoverageRow {
  n: number;
  name: string;
  group: CoverageGroup;
  priority: 'P1' | 'P2' | 'P3' | 'Keep';
  status: CoverageStatus;
  refs: string[];
  note?: string;
}

type Row = [number, string, CoverageRow['priority'], CoverageStatus, string[], string?];

const GROUPS: [CoverageGroup, Row[]][] = [
  [
    'Entry and identity',
    [
      [1, 'Splash screen', 'P3', 'missing', []],
      [2, 'Landing page', 'P2', 'covered', ['page:landing', 'hero', 'cta']],
      [3, 'Home page', 'P2', 'covered', ['home-page']],
      [4, 'About page', 'Keep', 'covered', ['page:about']],
      [5, 'Contact page', 'P3', 'covered', ['page:contact', 'contact-form']],
      [6, 'Help center', 'P3', 'missing', []],
      [7, 'Login', 'P2', 'covered', ['sign-in', 'social-sign-in', 'passkey', 'magic-link']],
      [8, 'Registration', 'P2', 'covered', ['sign-up']],
      [9, 'Email verification', 'P2', 'covered', ['check-email', 'page:verify-email']],
      [10, 'Password recovery', 'P2', 'covered', ['forgot-password', 'reset-password']],
      [11, 'Multi-factor authentication', 'P2', 'partial', ['verify-code'], 'The code step is there; setting it up and backup codes are not yet.'],
      [12, 'Onboarding', 'P3', 'covered', ['onboarding']],
    ],
  ],
  [
    'Workspace and records',
    [
      [13, 'Application shell', 'P1', 'covered', ['app-shell', 'top-bar', 'footer']],
      [14, 'Navigation', 'P1', 'covered', ['breadcrumbs', 'nav-tabs', 'back-link', 'top-bar']],
      [15, 'Dashboard', 'P2', 'partial', ['page:dashboard', 'stats-cards'], 'Numbers and a table; charts come with the P2 work.'],
      [16, 'Global search', 'P2', 'partial', ['search'], 'Search within one list; search across the app is not yet.'],
      [17, 'Listing page', 'P1', 'covered', ['collection-view', 'product-grid']],
      [18, 'Data table', 'P1', 'covered', ['data-table', 'select-table']],
      [19, 'Advanced data grid', 'P3', 'missing', []],
      [20, 'Details page', 'P1', 'covered', ['detail-view', 'detail']],
      [21, 'Create page', 'Keep', 'covered', ['record-form']],
      [22, 'Edit page', 'P1', 'covered', ['edit-record']],
      [23, 'Delete flow', 'P1', 'covered', ['undo-list']],
    ],
  ],
  [
    'Workflows and collaboration',
    [
      [24, 'Dynamic forms', 'P2', 'missing', []],
      [25, 'Multi-step forms', 'P2', 'missing', []],
      [26, 'File management', 'P2', 'partial', ['file-upload'], 'Uploads through a connector; a file list is not yet.'],
      [27, 'Media management', 'P3', 'missing', []],
      [28, 'Calendar', 'P3', 'missing', []],
      [29, 'Kanban board', 'P3', 'missing', []],
      [30, 'Tree view', 'P3', 'missing', []],
      [31, 'Timeline', 'P2', 'missing', []],
      [32, 'Workflow management', 'P2', 'missing', []],
      [33, 'Task management', 'P3', 'missing', []],
      [34, 'Notifications', 'P2', 'partial', ['notifications'], 'A list of notices; read and unread and settings are not yet.'],
      [35, 'Messaging', 'P3', 'missing', []],
      [36, 'Comments', 'P3', 'missing', []],
      [37, 'Favorites', 'P3', 'missing', []],
    ],
  ],
  [
    'Accounts and admin',
    [
      [38, 'User profile', 'P2', 'covered', ['profile']],
      [39, 'Account settings', 'P2', 'partial', ['settings-form'], 'Name and email; more sections are not yet.'],
      [40, 'Preferences', 'P2', 'partial', ['theme-switch'], 'Theme only.'],
      [41, 'Security settings', 'P2', 'missing', []],
      [42, 'User management', 'P2', 'partial', ['invite-team'], 'Inviting; a member list with roles is not yet.'],
      [43, 'Roles and permissions', 'P2', 'missing', []],
      [44, 'Administration', 'P3', 'missing', []],
    ],
  ],
  [
    'Operations and recovery',
    [
      [45, 'Reports', 'P3', 'missing', []],
      [46, 'Analytics', 'P3', 'partial', ['stats-cards'], 'Key numbers; charts are not yet.'],
      [47, 'Import and export', 'P3', 'missing', []],
      [48, 'Audit logs', 'P2', 'missing', []],
      [49, 'Integrations', 'P3', 'missing', []],
      [50, 'Billing', 'P3', 'partial', ['pricing', 'buy-button'], 'Plans and checkout; invoices and payment methods are not yet.'],
      [51, 'Support', 'P3', 'partial', ['contact-form'], 'A contact form; tickets are not yet.'],
      [52, 'Legal pages', 'P3', 'missing', []],
      [53, 'Error pages', 'P1', 'covered', ['error-screen', 'page:not-found', 'page:server-error', 'page:bad-request', 'page:signed-out', 'page:forbidden', 'page:unavailable', 'page:maintenance']],
      [54, 'System states', 'P1', 'covered', ['status-state', 'offline-banner', 'empty']],
      [55, 'Session management', 'P2', 'missing', []],
      [56, 'Logout', 'P2', 'partial', ['account'], 'Sign out from the account card; a signed-out page is not yet.'],
      [57, 'Account deletion', 'P2', 'missing', []],
    ],
  ],
  [
    'UI building blocks',
    [
      [58, 'Design tokens', 'P1', 'covered', ['token-sheet']],
      [59, 'Layout primitives', 'P1', 'covered', ['section', 'columns', 'stack', 'card', 'divider', 'spacer']],
      [60, 'Typography', 'Keep', 'covered', ['heading', 'text']],
      [61, 'Buttons', 'P1', 'covered', ['button', 'button-group', 'split-button']],
      [62, 'Input controls', 'P1', 'covered', ['text-field', 'text-area']],
      [63, 'Selection controls', 'P1', 'covered', ['checkbox', 'radio-group', 'switch', 'select', 'multi-select']],
      [64, 'Advanced controls', 'P2', 'missing', []],
      [65, 'Date and time', 'P2', 'missing', []],
      [66, 'Data display', 'Keep', 'covered', ['stats-cards', 'profile', 'team']],
      [67, 'Overlays', 'P1', 'covered', ['modal', 'drawer', 'popover', 'tooltip', 'dropdown-menu']],
      [68, 'Feedback', 'P1', 'covered', ['alert', 'status-state']],
      [69, 'Progress', 'Keep', 'partial', ['onboarding', 'status-state'], 'Steps and a spinner; a progress bar is not yet.'],
      [70, 'Content organization', 'P1', 'covered', ['tabs', 'accordion', 'faq']],
      [71, 'Navigation controls', 'P2', 'partial', ['data-table', 'dropdown-menu'], 'Paging inside tables; a pager block is not yet.'],
      [72, 'Visualization', 'P3', 'missing', []],
      [73, 'Interaction', 'P3', 'missing', []],
    ],
  ],
  [
    'Cross-cutting',
    [
      [74, 'Responsive design', 'Keep', 'covered', [], 'Every block works at phone, tablet and desktop widths, and the Canvas previews all three.'],
      [75, 'Accessibility', 'P1', 'covered', ['skip-link'], 'Every change is checked with axe in the preview.'],
      [76, 'Internationalization', 'P2', 'missing', []],
      [77, 'Themes', 'P2', 'partial', ['theme-switch'], 'Three styles in light and dark; high contrast is not yet.'],
      [78, 'Form behavior', 'P1', 'covered', ['edit-record', 'text-field']],
      [79, 'API behavior', 'P1', 'covered', ['request-status']],
      [80, 'UI documentation', 'Keep', 'covered', ['token-sheet'], 'The Blocks screen shows every block with its code and wiring.'],
    ],
  ],
];

export const COVERAGE: CoverageRow[] = GROUPS.flatMap(([group, rows]) => rows.map(([n, name, priority, status, refs, note]) => ({ n, name, group, priority, status, refs, note })));
export const COVERAGE_GROUPS: CoverageGroup[] = GROUPS.map(([g]) => g);

export function coverageCounts(rows: CoverageRow[] = COVERAGE): Record<CoverageStatus, number> {
  const out: Record<CoverageStatus, number> = { covered: 0, partial: 0, missing: 0 };
  for (const r of rows) out[r.status]++;
  return out;
}
