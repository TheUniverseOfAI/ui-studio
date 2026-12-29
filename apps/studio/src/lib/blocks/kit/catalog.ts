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
];
