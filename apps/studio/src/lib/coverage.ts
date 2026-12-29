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
      [1, 'Splash screen', 'P3', 'covered', ['splash-screen']],
      [2, 'Landing page', 'P2', 'covered', ['page:landing', 'hero', 'cta']],
      [3, 'Home page', 'P2', 'covered', ['home-page']],
      [4, 'About page', 'Keep', 'covered', ['page:about']],
      [5, 'Contact page', 'P3', 'covered', ['page:contact', 'contact-form']],
      [6, 'Help center', 'P3', 'covered', ['help-center', 'page:help']],
      [7, 'Login', 'P2', 'covered', ['sign-in', 'social-sign-in', 'passkey', 'magic-link']],
      [8, 'Registration', 'P2', 'covered', ['sign-up']],
      [9, 'Email verification', 'P2', 'covered', ['check-email', 'page:verify-email']],
      [10, 'Password recovery', 'P2', 'covered', ['forgot-password', 'reset-password']],
      [11, 'Multi-factor authentication', 'P2', 'covered', ['mfa-setup', 'verify-code']],
      [12, 'Onboarding', 'P3', 'covered', ['onboarding']],
    ],
  ],
  [
    'Workspace and records',
    [
      [13, 'Application shell', 'P1', 'covered', ['app-shell', 'top-bar', 'footer']],
      [14, 'Navigation', 'P1', 'covered', ['breadcrumbs', 'nav-tabs', 'back-link', 'top-bar']],
      [15, 'Dashboard', 'P2', 'covered', ['page:dashboard', 'stats-cards', 'chart']],
      [16, 'Global search', 'P2', 'covered', ['command-search', 'search']],
      [17, 'Listing page', 'P1', 'covered', ['collection-view', 'product-grid']],
      [18, 'Data table', 'P1', 'covered', ['data-table', 'select-table']],
      [19, 'Advanced data grid', 'P3', 'covered', ['data-grid']],
      [20, 'Details page', 'P1', 'covered', ['detail-view', 'detail']],
      [21, 'Create page', 'Keep', 'covered', ['record-form']],
      [22, 'Edit page', 'P1', 'covered', ['edit-record']],
      [23, 'Delete flow', 'P1', 'covered', ['undo-list']],
    ],
  ],
  [
    'Workflows and collaboration',
    [
      [24, 'Dynamic forms', 'P2', 'covered', ['dynamic-form']],
      [25, 'Multi-step forms', 'P2', 'covered', ['wizard']],
      [26, 'File management', 'P2', 'covered', ['file-manager', 'file-upload']],
      [27, 'Media management', 'P3', 'covered', ['media-library']],
      [28, 'Calendar', 'P3', 'covered', ['calendar-view']],
      [29, 'Kanban board', 'P3', 'covered', ['kanban-board']],
      [30, 'Tree view', 'P3', 'covered', ['tree-view']],
      [31, 'Timeline', 'P2', 'covered', ['timeline', 'changelog']],
      [32, 'Workflow management', 'P2', 'covered', ['approval-flow']],
      [33, 'Task management', 'P3', 'covered', ['task-list']],
      [34, 'Notifications', 'P2', 'covered', ['notification-center', 'notifications']],
      [35, 'Messaging', 'P3', 'covered', ['chat-thread'], 'Sending goes to your realtime connector.'],
      [36, 'Comments', 'P3', 'covered', ['comment-thread']],
      [37, 'Favorites', 'P3', 'covered', ['favorites']],
    ],
  ],
  [
    'Accounts and admin',
    [
      [38, 'User profile', 'P2', 'covered', ['profile']],
      [39, 'Account settings', 'P2', 'covered', ['settings-form', 'security-settings', 'preferences', 'delete-account']],
      [40, 'Preferences', 'P2', 'covered', ['preferences', 'theme-picker', 'language-switcher']],
      [41, 'Security settings', 'P2', 'covered', ['security-settings', 'mfa-setup']],
      [42, 'User management', 'P2', 'covered', ['member-list', 'invite-team']],
      [43, 'Roles and permissions', 'P2', 'covered', ['roles-matrix']],
      [44, 'Administration', 'P3', 'covered', ['admin-overview', 'member-list', 'audit-log']],
    ],
  ],
  [
    'Operations and recovery',
    [
      [45, 'Reports', 'P3', 'covered', ['report-builder']],
      [46, 'Analytics', 'P3', 'covered', ['analytics-panel', 'chart', 'stats-cards']],
      [47, 'Import and export', 'P3', 'covered', ['csv-import', 'report-builder', 'audit-log'], 'Import CSV with checks; reports and logs download as CSV.'],
      [48, 'Audit logs', 'P2', 'covered', ['audit-log']],
      [49, 'Integrations', 'P3', 'covered', ['integration-list']],
      [50, 'Billing', 'P3', 'covered', ['billing-overview', 'pricing', 'buy-button']],
      [51, 'Support', 'P3', 'covered', ['support-tickets', 'help-center']],
      [52, 'Legal pages', 'P3', 'covered', ['legal-page', 'cookie-consent', 'page:privacy', 'page:terms'], 'The wording is a placeholder to replace with your own policy.'],
      [53, 'Error pages', 'P1', 'covered', ['error-screen', 'page:not-found', 'page:server-error', 'page:bad-request', 'page:signed-out', 'page:forbidden', 'page:unavailable', 'page:maintenance']],
      [54, 'System states', 'P1', 'covered', ['status-state', 'offline-banner', 'empty']],
      [55, 'Session management', 'P2', 'covered', ['session-timeout', 'security-settings']],
      [56, 'Logout', 'P2', 'covered', ['sign-out', 'account']],
      [57, 'Account deletion', 'P2', 'covered', ['delete-account']],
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
      [64, 'Advanced controls', 'P2', 'covered', ['slider', 'autocomplete', 'number-stepper', 'rating']],
      [65, 'Date and time', 'P2', 'covered', ['date-picker', 'date-range']],
      [66, 'Data display', 'Keep', 'covered', ['stats-cards', 'profile', 'team']],
      [67, 'Overlays', 'P1', 'covered', ['modal', 'drawer', 'popover', 'tooltip', 'dropdown-menu']],
      [68, 'Feedback', 'P1', 'covered', ['alert', 'status-state']],
      [69, 'Progress', 'Keep', 'covered', ['progress-bar', 'onboarding', 'status-state']],
      [70, 'Content organization', 'P1', 'covered', ['tabs', 'accordion', 'faq']],
      [71, 'Navigation controls', 'P2', 'covered', ['pagination', 'data-table', 'dropdown-menu']],
      [72, 'Visualization', 'P3', 'covered', ['chart', 'stats-cards']],
      [73, 'Interaction', 'P3', 'covered', ['shortcuts-help', 'sortable-list', 'kanban-board', 'command-search']],
    ],
  ],
  [
    'Cross-cutting',
    [
      [74, 'Responsive design', 'Keep', 'covered', [], 'Every block works at phone, tablet and desktop widths, and the Canvas previews all three.'],
      [75, 'Accessibility', 'P1', 'covered', ['skip-link'], 'Every change is checked with axe in the preview.'],
      [76, 'Internationalization', 'P2', 'covered', ['language-switcher'], 'Words, number and date formats, and right-to-left reading.'],
      [77, 'Themes', 'P2', 'covered', ['theme-switch', 'theme-picker'], 'Three styles in light and dark, more contrast, and larger text.'],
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
