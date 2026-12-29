/**
 * Every UI kit block, in the order the library shows them. The templates in
 * this folder hold the code; this list holds what the inspector shows.
 */
import type { KitDef } from './index';

const yesNo = ['yes:Yes', 'no:No'];

export const KIT: KitDef[] = [
  // Layout primitives
  { component: 'Divider', title: 'Divider', category: 'Layout', description: 'A line between parts, with an optional label', props: [['label', 'Label'], ['spacing', 'Spacing', ['tight:Tight', 'normal:Normal', 'roomy:Roomy']]] },
  { component: 'Spacer', title: 'Spacer', category: 'Layout', description: 'Empty space of a set size', props: [['size', 'Size', ['small:Small', 'medium:Medium', 'large:Large']]] },
  { component: 'AppShell', title: 'App shell', category: 'Layout', description: 'Side menu that folds away, top bar and main area', container: true, props: [['brand', 'Brand'], ['items', 'Menu items (comma separated)'], ['user', 'Signed-in name']] },

  // Navigation
  { component: 'Breadcrumbs', title: 'Breadcrumbs', category: 'Navigation', description: 'Where this page sits, with links back up', props: [['trail', 'Trail (comma separated)']] },
  { component: 'NavTabs', title: 'Section links', category: 'Navigation', description: 'Links between sections, current one marked', props: [['label', 'Label'], ['items', 'Links (comma separated)']] },
  { component: 'BackLink', title: 'Back link', category: 'Navigation', description: 'A link back to the list or page above', props: [['label', 'Label'], ['to', 'Link']] },
  { component: 'SkipLink', title: 'Skip link', category: 'Navigation', description: 'Lets keyboard users jump to the main content', props: [['label', 'Label'], ['target', 'Target id']] },

  // Buttons and controls
  { component: 'ButtonGroup', title: 'Button group', category: 'Controls', description: 'Related buttons joined together', props: [['label', 'Label'], ['buttons', 'Buttons (comma separated)']] },
  { component: 'SplitButton', title: 'Split button', category: 'Controls', description: 'A main action and a menu of others', props: [['label', 'Label'], ['items', 'Menu items (comma separated)']] },
  { component: 'DropdownMenu', title: 'Dropdown menu', category: 'Controls', description: 'A button that opens a menu, with arrow keys', props: [['label', 'Label'], ['items', 'Items (comma separated)']] },
  { component: 'TextField', title: 'Text field', category: 'Controls', description: 'Label, hint and clear error messages', props: [['label', 'Label'], ['type', 'Type', ['text:Text', 'email:Email', 'password:Password', 'number:Number', 'url:Web address', 'search:Search']], ['hint', 'Hint'], ['placeholder', 'Placeholder'], ['required', 'Required', yesNo], ['min', 'Lowest number'], ['max', 'Highest number'], ['mask', 'Format', ['none:None', 'phone:Phone number']]] },
  { component: 'TextArea', title: 'Text area', category: 'Controls', description: 'Longer text with a character count', props: [['label', 'Label'], ['hint', 'Hint'], ['maxLength', 'Most characters']] },
  { component: 'Checkbox', title: 'Checkbox', category: 'Controls', description: 'One choice that is on or off', props: [['label', 'Label'], ['hint', 'Hint'], ['checked', 'Ticked', yesNo]] },
  { component: 'RadioGroup', title: 'Radio buttons', category: 'Controls', description: 'Pick one of a few choices', props: [['legend', 'Question'], ['options', 'Choices (comma separated)'], ['value', 'Picked']] },
  { component: 'Switch', title: 'Switch', category: 'Controls', description: 'A setting that turns on or off at once', props: [['label', 'Label'], ['on', 'On', yesNo]] },
  { component: 'Select', title: 'Select', category: 'Controls', description: 'Pick one from a list', props: [['label', 'Label'], ['options', 'Choices (comma separated)'], ['hint', 'Hint']] },
  { component: 'MultiSelect', title: 'Multi-select', category: 'Controls', description: 'Pick several, shown as removable chips', props: [['label', 'Label'], ['options', 'Choices (comma separated)'], ['selected', 'Picked (comma separated)']] },

  // Overlays
  { component: 'Modal', title: 'Dialog', category: 'Overlays', description: 'Opens over the page; blocks inside show in it', container: true, props: [['buttonLabel', 'Button'], ['title', 'Title'], ['text', 'Text'], ['confirmLabel', 'Confirm button']] },
  { component: 'Drawer', title: 'Side panel', category: 'Overlays', description: 'Slides in from the side; blocks inside show in it', container: true, props: [['buttonLabel', 'Button'], ['title', 'Title'], ['text', 'Text'], ['confirmLabel', 'Confirm button'], ['side', 'Side', ['right:Right', 'left:Left']]] },
  { component: 'Popover', title: 'Popover', category: 'Overlays', description: 'A small panel next to its button', props: [['buttonLabel', 'Button'], ['title', 'Title'], ['text', 'Text']] },
  { component: 'Tooltip', title: 'Tooltip', category: 'Overlays', description: 'A short hint on hover or focus', props: [['label', 'Button'], ['tip', 'Hint']] },

  // Feedback and states
  { component: 'Alert', title: 'Alert banner', category: 'Feedback', description: 'Information, success, warning or a problem', props: [['tone', 'Tone', ['info:Information', 'success:Success', 'warning:Warning', 'danger:Problem']], ['title', 'Title'], ['text', 'Text'], ['actionLabel', 'Button'], ['dismissible', 'Can be closed', yesNo]] },
  { component: 'StatusState', title: 'Loading, empty and error states', category: 'Feedback', description: 'Loading, empty, no results, error, offline, no access, done', props: [['state', 'State', ['loading:Loading', 'empty:Empty', 'no-results:No results', 'error:Error', 'offline:Offline', 'forbidden:No access', 'success:Done']], ['what', 'What it shows']] },
  { component: 'OfflineBanner', title: 'Offline banner', category: 'Feedback', description: 'Says when the connection drops and comes back', props: [['offlineText', 'Offline text'], ['backText', 'Back online text']] },
  { component: 'RequestStatus', title: 'Request with cancel and retry', category: 'Feedback', description: 'Pending, cancel, time limit and retries', props: [['label', 'Button'], ['timeout', 'Time limit in seconds'], ['failFirst', 'Fail the first try (to see retries)', yesNo]] },

  // Content organization
  { component: 'Tabs', title: 'Tabs', category: 'Content', description: 'Panels behind tabs; each block inside is a panel', container: true, props: [['labels', 'Tabs (comma separated)']] },
  { component: 'Accordion', title: 'Accordion', category: 'Content', description: 'Sections that open; each block inside is one', container: true, props: [['labels', 'Sections (comma separated)'], ['open', 'Open at start', ['first:First', 'all:All', 'none:None']]] },
  { component: 'TokenSheet', title: 'Design tokens', category: 'Content', description: 'Colors, spacing, radius, shadow and type in use', props: [['heading', 'Heading']] },

  // Records
  { component: 'CollectionView', title: 'Listing with grid, list and table', category: 'Records', description: 'Search, filter, sort and three views', data: ['products'], props: [['heading', 'Heading'], ['view', 'Start as', ['grid:Grid', 'list:List', 'table:Table']]] },
  { component: 'SelectTable', title: 'Table with selection', category: 'Records', description: 'Tick rows or all pages, then act on them', data: ['orders'], props: [['heading', 'Heading'], ['action', 'Action']] },
  { component: 'DetailView', title: 'Record page', category: 'Records', description: 'Fields, status, history, edit and remove', data: ['orders'], props: [['heading', 'Record name']] },
  { component: 'EditRecord', title: 'Edit with draft and unsaved warning', category: 'Records', description: 'Tracks changes, keeps a draft, warns before leaving', props: [['heading', 'Heading'], ['draftKey', 'Draft name']] },
  { component: 'UndoList', title: 'Remove with undo', category: 'Records', description: 'Confirm, undo for a few seconds, restore later', props: [['heading', 'Heading'], ['items', 'Items (comma separated)'], ['seconds', 'Seconds to undo']] },

  // P2: more controls, dates, progress and paging
  { component: 'Slider', title: 'Slider', category: 'Controls', description: 'Pick a number on a range, value shown', props: [['label', 'Label'], ['min', 'Lowest'], ['max', 'Highest'], ['step', 'Step'], ['value', 'Start at'], ['unit', 'Unit ($ goes before)']] },
  { component: 'Autocomplete', title: 'Autocomplete', category: 'Controls', description: 'Suggests matches as you type', props: [['label', 'Label'], ['options', 'Choices (comma separated)'], ['hint', 'Hint']] },
  { component: 'NumberStepper', title: 'Number stepper', category: 'Controls', description: 'A number with minus and plus', props: [['label', 'Label'], ['min', 'Lowest'], ['max', 'Highest'], ['value', 'Start at']] },
  { component: 'Rating', title: 'Star rating', category: 'Controls', description: 'One to five stars, keyboard friendly', props: [['label', 'Question'], ['value', 'Stars at start']] },
  { component: 'DatePicker', title: 'Date picker', category: 'Controls', description: 'A month calendar with keyboard moves', props: [['label', 'Label'], ['value', 'Date (YYYY-MM-DD)'], ['min', 'Earliest date (YYYY-MM-DD)']] },
  { component: 'DateRange', title: 'Date range', category: 'Controls', description: 'From and to, with quick ranges', props: [['label', 'Label'], ['presets', 'Quick ranges', yesNo]] },
  { component: 'ProgressBar', title: 'Progress bar', category: 'Feedback', description: 'How far along, or still working', props: [['label', 'Label'], ['value', 'Value'], ['max', 'Out of'], ['mode', 'Kind', ['known:Known amount', 'unknown:Still working']]] },
  { component: 'Pagination', title: 'Pager', category: 'Navigation', description: 'Page numbers and rows per page', props: [['total', 'Total rows'], ['perPage', 'Rows per page'], ['label', 'Label']] },
  { component: 'CommandSearch', title: 'Search everything', category: 'Navigation', description: 'Ctrl+K search across pages, records and actions', props: [['label', 'Button'], ['items', 'Entries (name:/path|group; …)']] },

  // P2: charts and activity
  { component: 'Chart', title: 'Chart', category: 'Charts', description: 'Bar, line or donut, with the numbers as a table', props: [['title', 'Title'], ['kind', 'Kind', ['bar:Bars', 'line:Line', 'donut:Donut']], ['data', 'Data (label:number, …)'], ['unit', 'Unit ($ goes before)']] },
  { component: 'Timeline', title: 'Timeline', category: 'Workflow', description: 'What happened and when, by day', props: [['heading', 'Heading'], ['events', 'Events (date|title|detail; …)']] },

  // P2: forms and workflow
  { component: 'Wizard', title: 'Multi-step form', category: 'Forms', description: 'Steps checked one by one, progress kept', props: [['title', 'Title'], ['submitLabel', 'Last button']] },
  { component: 'DynamicForm', title: 'Form that follows your answers', category: 'Forms', description: 'Fields appear when an answer needs them', props: [['title', 'Title']] },
  { component: 'ApprovalFlow', title: 'Approval steps', category: 'Workflow', description: 'Approve or send back, with history', props: [['item', 'What is asked'], ['stages', 'Stages (comma separated)']] },
  { component: 'FileManager', title: 'File manager', category: 'Workflow', description: 'Drop files, watch uploads, remove', props: [['heading', 'Heading'], ['accept', 'File types'], ['maxMb', 'Largest file in MB']] },
  { component: 'NotificationCenter', title: 'Notification center', category: 'Workflow', description: 'Unread, filters, mark read and email choices', props: [['heading', 'Heading']] },

  // P2: account and admin
  { component: 'MfaSetup', title: 'Two-step sign-in setup', category: 'Account', description: 'Authenticator key, code check, backup codes', props: [['app', 'App name']] },
  { component: 'SecuritySettings', title: 'Security settings', category: 'Account', description: 'Password, two-step and signed-in devices', props: [['heading', 'Heading']] },
  { component: 'Preferences', title: 'Preferences', category: 'Account', description: 'Time zone, date format, start page, emails', props: [['heading', 'Heading']] },
  { component: 'ThemePicker', title: 'Display settings', category: 'Account', description: 'Light, dark or system, more contrast, text size', props: [['label', 'Label']] },
  { component: 'LanguageSwitcher', title: 'Language switch', category: 'Account', description: 'Words, formats and right-to-left', props: [['languages', 'Languages (en, es, ar)']] },
  { component: 'SessionTimeout', title: 'Session timeout', category: 'Account', description: 'Warns, then signs out after a quiet spell', props: [['minutes', 'Minutes without activity'], ['warnSeconds', 'Warn this many seconds before']] },
  { component: 'SignOut', title: 'Sign out', category: 'Account', description: 'Clears the session and shows a signed-out page', props: [['label', 'Button'], ['keys', 'Saved keys to clear (comma separated)']] },
  { component: 'DeleteAccount', title: 'Close account', category: 'Account', description: 'Type the name to confirm, with a grace period', props: [['account', 'Account name'], ['days', 'Days to change your mind']] },
  { component: 'MemberList', title: 'Team members', category: 'Admin', description: 'Search, change roles, resend invites, remove', props: [['heading', 'Heading']] },
  { component: 'RolesMatrix', title: 'Roles and permissions', category: 'Admin', description: 'A grid of what each role may do', props: [['heading', 'Heading'], ['roles', 'Roles (comma separated)'], ['permissions', 'Permissions (comma separated)']] },
  { component: 'AuditLog', title: 'Audit log', category: 'Admin', description: 'Who did what and when, with CSV download', props: [['heading', 'Heading']] },

  // P3: entry, records, workflow, collaboration, operations and interaction
  { component: 'SplashScreen', title: 'Splash screen', category: 'Pages', description: 'Brand screen while the app gets ready', props: [['brand', 'Brand'], ['tagline', 'Line under it'], ['seconds', 'Seconds shown']] },
  { component: 'HelpCenter', title: 'Help center', category: 'Pages', description: 'Search, topics, answers and a way to reach a person', props: [['heading', 'Heading'], ['articles', 'Articles (topic|question|answer; …)']] },
  { component: 'LegalPage', title: 'Policy page', category: 'Pages', description: 'Privacy or terms with contents and a date', props: [['title', 'Title'], ['updated', 'Last updated (YYYY-MM-DD)'], ['company', 'Company']] },
  { component: 'CookieConsent', title: 'Cookie choices', category: 'Feedback', description: 'Accept, reject or choose before optional cookies', props: [['policy', 'Policy page path']] },
  { component: 'DataGrid', title: 'Editable grid', category: 'Records', description: 'Edit cells, arrow keys, hide and sort columns', props: [['heading', 'Heading']] },
  { component: 'MediaLibrary', title: 'Media library', category: 'Workflow', description: 'Images and videos with descriptions', props: [['heading', 'Heading']] },
  { component: 'CalendarView', title: 'Calendar', category: 'Workflow', description: 'A month of events, with a list below', props: [['heading', 'Heading'], ['events', 'Events (YYYY-MM-DD|title; …)'], ['month', 'Month shown (YYYY-MM)']] },
  { component: 'KanbanBoard', title: 'Board', category: 'Workflow', description: 'Cards in columns: drag or use the arrows', props: [['heading', 'Heading'], ['columns', 'Columns (comma separated)']] },
  { component: 'TreeView', title: 'Tree', category: 'Workflow', description: 'Folders that open, with arrow keys', props: [['label', 'Label'], ['items', 'Paths (Folder > Item; …)']] },
  { component: 'TaskList', title: 'Tasks', category: 'Workflow', description: 'Add, assign, tick off and filter tasks', props: [['heading', 'Heading'], ['people', 'People (comma separated)']] },
  { component: 'ChatThread', title: 'Messages', category: 'Workflow', description: 'Conversations and a message box', props: [['me', 'Your name in messages']] },
  { component: 'CommentThread', title: 'Comments', category: 'Workflow', description: 'Comments and replies, edit and remove your own', props: [['heading', 'Heading'], ['me', 'Your name in comments']] },
  { component: 'Favorites', title: 'Favorites', category: 'Workflow', description: 'Hearts that save items, and a Saved list', props: [['heading', 'Heading'], ['items', 'Items (comma separated)']] },
  { component: 'AdminOverview', title: 'Admin home', category: 'Admin', description: 'Service health, admin links and feature switches', props: [['heading', 'Heading']] },
  { component: 'ReportBuilder', title: 'Report builder', category: 'Charts', description: 'Pick a measure and period, see totals, download CSV', props: [['heading', 'Heading']] },
  { component: 'AnalyticsPanel', title: 'Analytics', category: 'Charts', description: 'Visits, sign-ups and a trend over a range', props: [['heading', 'Heading']] },
  { component: 'CsvImport', title: 'CSV import', category: 'Admin', description: 'Preview, match columns, check rows, import', props: [['heading', 'Heading'], ['fields', 'Fields (comma separated)']] },
  { component: 'IntegrationList', title: 'Integrations', category: 'Admin', description: 'Connect and disconnect other services', props: [['heading', 'Heading']] },
  { component: 'BillingOverview', title: 'Billing', category: 'Account', description: 'Plan, usage, card on file and invoices', props: [['plan', 'Plan'], ['price', 'Price'], ['renews', 'Renews on (YYYY-MM-DD)']] },
  { component: 'SupportTickets', title: 'Support requests', category: 'Account', description: 'Open a request and follow its status', props: [['heading', 'Heading']] },
  { component: 'ShortcutsHelp', title: 'Keyboard shortcuts', category: 'Overlays', description: 'Press ? for the list of shortcuts', props: [['shortcuts', 'Shortcuts (keys|action; …)']] },
  { component: 'SortableList', title: 'Sortable list', category: 'Controls', description: 'Put items in order by dragging or with the keyboard', props: [['heading', 'Heading'], ['items', 'Items (comma separated)']] },
];
