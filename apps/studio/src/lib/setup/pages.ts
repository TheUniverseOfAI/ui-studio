/**
 * Page types: a starting set of blocks, a route and a page file. Adding one
 * writes src/pages/<Name>, adds its path to src/routes and a line to the
 * router's page list. Every page is a normal Canvas page afterwards.
 */
export type PageGroup = 'Marketing' | 'Content' | 'App' | 'Shop' | 'Account' | 'System';

export interface PageType {
  id: string;
  title: string;
  group: PageGroup;
  /** Page component and file name. */
  page: string;
  route: string;
  path: string;
  sections: string[];
  /** Pages that need a signed-in user when the auth guard is on. */
  signedIn?: boolean;
  description: string;
}

const chrome = (middle: string[]) => ['TopBar', ...middle, 'Footer'];

export const PAGE_TYPES: PageType[] = [
  { id: 'landing', title: 'Landing page', group: 'Marketing', page: 'Landing', route: 'landing', path: '/welcome', sections: chrome(['Hero', 'LogoCloud', 'FeatureCards', 'Testimonials', 'CtaBanner']), description: 'Hero, logos, features, quotes and a closing call to action' },
  { id: 'pricing', title: 'Pricing', group: 'Marketing', page: 'Pricing', route: 'pricing', path: '/pricing', sections: chrome(['PricingTable', 'Faq', 'CtaBanner']), description: 'Plans, questions and a call to action' },
  { id: 'features', title: 'Features', group: 'Marketing', page: 'Features', route: 'features', path: '/features', sections: chrome(['PageHeader', 'FeatureCards', 'StatsBand', 'CtaBanner']), description: 'What the product does, in cards and numbers' },
  { id: 'faq', title: 'FAQ', group: 'Marketing', page: 'FaqPage', route: 'faq', path: '/faq', sections: chrome(['Faq', 'CtaBanner']), description: 'Common questions' },
  { id: 'about', title: 'About', group: 'Marketing', page: 'About', route: 'about', path: '/about', sections: chrome(['StorySection', 'StatsBand', 'TeamGrid']), description: 'The story, the numbers and the team' },
  { id: 'contact', title: 'Contact', group: 'Marketing', page: 'Contact', route: 'contact', path: '/contact', sections: chrome(['ContactForm']), description: 'A contact form that sends to your API' },
  { id: 'blog', title: 'Blog', group: 'Content', page: 'Blog', route: 'blog', path: '/blog', sections: chrome(['BlogList']), description: 'Latest posts, loaded from the API' },
  { id: 'blog-post', title: 'Blog post', group: 'Content', page: 'BlogArticle', route: 'blogPost', path: '/blog/post', sections: chrome(['BlogPost', 'CtaBanner']), description: 'One article' },
  { id: 'changelog', title: 'Changelog', group: 'Content', page: 'ChangelogPage', route: 'changelog', path: '/changelog', sections: chrome(['Changelog']), description: 'Release notes, newest first' },
  { id: 'docs', title: 'Docs', group: 'Content', page: 'Docs', route: 'docs', path: '/docs', sections: chrome(['DocsArticle']), description: 'Section list and article' },
  { id: 'dashboard', title: 'Dashboard', group: 'App', page: 'Dashboard', route: 'dashboard', path: '/dashboard', signedIn: true, sections: ['TopBar', 'PageHeader', 'StatsCards', 'DataTable'], description: 'Numbers and recent orders' },
  { id: 'list', title: 'List (CRUD)', group: 'App', page: 'Orders', route: 'orders', path: '/orders', signedIn: true, sections: ['TopBar', 'PageHeader', 'DataTable'], description: 'A table with filter, sort and paging' },
  { id: 'detail', title: 'Detail (CRUD)', group: 'App', page: 'OrderDetail', route: 'orderDetail', path: '/orders/detail', signedIn: true, sections: ['TopBar', 'PageHeader', 'DetailCard'], description: 'One record from the list' },
  { id: 'edit-form', title: 'Create or edit (CRUD)', group: 'App', page: 'RecordEdit', route: 'recordEdit', path: '/orders/edit', signedIn: true, sections: ['TopBar', 'PageHeader', 'RecordForm'], description: 'A form that saves one record' },
  { id: 'notifications', title: 'Notifications', group: 'App', page: 'Notifications', route: 'notifications', path: '/notifications', signedIn: true, sections: ['TopBar', 'NotificationList'], description: 'Recent notices' },
  { id: 'invite', title: 'Invite team', group: 'App', page: 'InviteTeamPage', route: 'invite', path: '/team/invite', signedIn: true, sections: ['TopBar', 'InviteTeam'], description: 'Invite people by email' },
  { id: 'search', title: 'Search', group: 'App', page: 'Search', route: 'search', path: '/search', sections: chrome(['SearchResults']), description: 'Search with results as you type' },
  { id: 'settings', title: 'Settings', group: 'Account', page: 'Settings', route: 'settings', path: '/settings', signedIn: true, sections: ['TopBar', 'PageHeader', 'AccountSettings'], description: 'Account settings form' },
  { id: 'profile', title: 'Profile', group: 'Account', page: 'Profile', route: 'profile', path: '/profile', signedIn: true, sections: ['TopBar', 'ProfileCard'], description: 'Name, email, role and bio' },
  { id: 'onboarding', title: 'Onboarding', group: 'Account', page: 'Onboarding', route: 'onboarding', path: '/welcome/setup', sections: ['TopBar', 'OnboardingSteps'], description: 'Setup steps with progress' },
  { id: 'sign-in', title: 'Sign in', group: 'Account', page: 'SignInPage', route: 'signIn', path: '/sign-in', sections: ['TopBar', 'SignIn'], description: 'Email and password' },
  { id: 'sign-up', title: 'Sign up', group: 'Account', page: 'SignUpPage', route: 'signUp', path: '/sign-up', sections: ['TopBar', 'SignUp'], description: 'Create an account' },
  { id: 'forgot-password', title: 'Forgot password', group: 'Account', page: 'ForgotPasswordPage', route: 'forgotPassword', path: '/forgot-password', sections: ['TopBar', 'ForgotPassword'], description: 'Email a reset link' },
  { id: 'reset-password', title: 'Reset password', group: 'Account', page: 'ResetPasswordPage', route: 'resetPassword', path: '/reset-password', sections: ['TopBar', 'ResetPassword'], description: 'Code and a new password' },
  { id: 'magic-link', title: 'Magic link', group: 'Account', page: 'MagicLinkPage', route: 'magicLink', path: '/magic-link', sections: ['TopBar', 'MagicLink'], description: 'Sign in with an emailed link' },
  { id: 'passkey', title: 'Passkey', group: 'Account', page: 'PasskeyPage', route: 'passkey', path: '/passkey', sections: ['TopBar', 'PasskeySignIn'], description: 'Sign in with a passkey (your server checks it)' },
  { id: 'verify-email', title: 'Verify email', group: 'Account', page: 'VerifyEmail', route: 'verifyEmail', path: '/verify-email', sections: ['TopBar', 'CheckEmail'], description: 'Check your email after sign up' },
  { id: 'verify', title: 'Two-step code', group: 'Account', page: 'VerifyPage', route: 'verify', path: '/verify', sections: ['TopBar', 'VerifyCode'], description: 'One-time 6-digit code' },
  { id: 'account', title: 'Account', group: 'Account', page: 'Account', route: 'account', path: '/account', signedIn: true, sections: ['TopBar', 'AccountCard'], description: 'Who is signed in' },
  { id: 'team', title: 'Team', group: 'Account', page: 'Team', route: 'team', path: '/team', signedIn: true, sections: ['TopBar', 'PageHeader', 'MemberList', 'RolesMatrix'], description: 'Members, roles and what each role may do' },
  { id: 'security', title: 'Security', group: 'Account', page: 'Security', route: 'security', path: '/settings/security', signedIn: true, sections: ['TopBar', 'SecuritySettings', 'DeleteAccount'], description: 'Password, two-step sign-in, devices and closing the account' },
  { id: 'two-step', title: 'Two-step setup', group: 'Account', page: 'TwoStep', route: 'twoStep', path: '/settings/two-step', signedIn: true, sections: ['TopBar', 'MfaSetup'], description: 'Turn on two-step sign-in with backup codes' },
  { id: 'preferences', title: 'Preferences', group: 'Account', page: 'PreferencesPage', route: 'preferences', path: '/settings/preferences', signedIn: true, sections: ['TopBar', 'Preferences', 'ThemePicker', 'LanguageSwitcher'], description: 'Time zone, formats, display and language' },
  { id: 'signed-out-page', title: 'Signed out', group: 'Account', page: 'SignedOutPage', route: 'signedOutPage', path: '/signed-out', sections: ['TopBar', 'SignOut'], description: 'Sign out and a way back in' },
  { id: 'audit', title: 'Audit log', group: 'App', page: 'Audit', route: 'audit', path: '/admin/audit', signedIn: true, sections: ['TopBar', 'PageHeader', 'AuditLog'], description: 'Who did what and when' },
  { id: 'files', title: 'Files', group: 'App', page: 'Files', route: 'files', path: '/files', signedIn: true, sections: ['TopBar', 'FileManager'], description: 'Upload and manage files' },
  { id: 'approvals', title: 'Approvals', group: 'App', page: 'Approvals', route: 'approvals', path: '/approvals', signedIn: true, sections: ['TopBar', 'ApprovalFlow', 'Timeline'], description: 'A request moving through approval steps' },
  { id: 'inbox', title: 'Notification center', group: 'App', page: 'Inbox', route: 'inbox', path: '/inbox', signedIn: true, sections: ['TopBar', 'NotificationCenter'], description: 'Unread notices, filters and email choices' },
  { id: 'setup-wizard', title: 'Setup in steps', group: 'App', page: 'SetupWizard', route: 'setupWizard', path: '/setup', sections: ['TopBar', 'Wizard'], description: 'A multi-step form with a review step' },
  { id: 'help', title: 'Help center', group: 'Content', page: 'Help', route: 'help', path: '/help', sections: ['TopBar', 'HelpCenter', 'Footer'], description: 'Search answers and contact support' },
  { id: 'privacy', title: 'Privacy policy', group: 'Content', page: 'Privacy', route: 'privacy', path: '/privacy', sections: ['TopBar', 'LegalPage', 'Footer'], description: 'A policy page with contents (placeholder wording)' },
  { id: 'terms', title: 'Terms of service', group: 'Content', page: 'Terms', route: 'terms', path: '/terms', sections: ['TopBar', 'LegalPage', 'Footer'], description: 'Terms with contents (placeholder wording)' },
  { id: 'support', title: 'Support', group: 'Account', page: 'SupportPage', route: 'support', path: '/support', signedIn: true, sections: ['TopBar', 'SupportTickets'], description: 'Open and follow support requests' },
  { id: 'billing', title: 'Billing', group: 'Account', page: 'BillingPage', route: 'billing', path: '/settings/billing', signedIn: true, sections: ['TopBar', 'BillingOverview'], description: 'Plan, usage, card and invoices' },
  { id: 'admin', title: 'Admin', group: 'App', page: 'Admin', route: 'admin', path: '/admin', signedIn: true, sections: ['TopBar', 'AdminOverview'], description: 'Service health, admin links and feature switches' },
  { id: 'analytics', title: 'Analytics', group: 'App', page: 'AnalyticsPage', route: 'analytics', path: '/analytics', signedIn: true, sections: ['TopBar', 'AnalyticsPanel', 'ReportBuilder'], description: 'Traffic, trends and reports' },
  { id: 'integrations', title: 'Integrations', group: 'App', page: 'IntegrationsPage', route: 'integrations', path: '/settings/integrations', signedIn: true, sections: ['TopBar', 'IntegrationList'], description: 'Connect other services' },
  { id: 'import', title: 'Import', group: 'App', page: 'ImportPage', route: 'importData', path: '/import', signedIn: true, sections: ['TopBar', 'CsvImport'], description: 'Import a CSV file with checks' },
  { id: 'tasks', title: 'Tasks', group: 'App', page: 'TasksPage', route: 'tasks', path: '/tasks', signedIn: true, sections: ['TopBar', 'TaskList', 'KanbanBoard'], description: 'A task list and a board' },
  { id: 'messages', title: 'Messages', group: 'App', page: 'MessagesPage', route: 'messages', path: '/messages', signedIn: true, sections: ['TopBar', 'ChatThread'], description: 'Conversations' },
  { id: 'calendar', title: 'Calendar', group: 'App', page: 'CalendarPage', route: 'calendar', path: '/calendar', signedIn: true, sections: ['TopBar', 'CalendarView'], description: 'A month of events' },
  { id: 'shop', title: 'Shop', group: 'Shop', page: 'Shop', route: 'shop', path: '/shop', sections: chrome(['ProductGrid']), description: 'Products from the API' },
  { id: 'product', title: 'Product', group: 'Shop', page: 'Product', route: 'product', path: '/product', sections: chrome(['ProductDetail']), description: 'One product' },
  { id: 'cart', title: 'Cart', group: 'Shop', page: 'Cart', route: 'cart', path: '/cart', sections: chrome(['CartSummary']), description: 'Items and total' },
  { id: 'checkout', title: 'Checkout', group: 'Shop', page: 'Checkout', route: 'checkout', path: '/checkout', sections: ['TopBar', 'CartSummary', 'BuyButton'], description: 'Cart and a Stripe Checkout button (needs the payments connector)' },
  { id: 'order-done', title: 'Order done', group: 'Shop', page: 'OrderDone', route: 'orderDone', path: '/order/done', sections: ['TopBar', 'OrderConfirmation'], description: 'Thanks and the order number' },
  { id: 'not-found', title: '404 page', group: 'System', page: 'Missing', route: 'missing', path: '/404', sections: ['ErrorMessage'], description: 'Page not found' },
  { id: 'server-error', title: '500 page', group: 'System', page: 'ServerError', route: 'serverError', path: '/500', sections: ['ErrorMessage'], description: 'Something went wrong on our side' },
  { id: 'maintenance', title: 'Maintenance', group: 'System', page: 'Maintenance', route: 'maintenance', path: '/maintenance', sections: ['ErrorMessage'], description: 'Down for maintenance' },
  { id: 'bad-request', title: '400 page', group: 'System', page: 'BadRequest', route: 'badRequest', path: '/400', sections: ['ErrorMessage'], description: 'The link or form was not right' },
  { id: 'signed-out', title: '401 page', group: 'System', page: 'SignedOut', route: 'signedOut', path: '/401', sections: ['ErrorMessage'], description: 'Sign in to see this page' },
  { id: 'forbidden', title: '403 page', group: 'System', page: 'Forbidden', route: 'forbidden', path: '/403', sections: ['ErrorMessage'], description: 'No access to this page' },
  { id: 'unavailable', title: '503 page', group: 'System', page: 'Unavailable', route: 'unavailable', path: '/503', sections: ['ErrorMessage', 'RequestStatus'], description: 'The service is busy; try again' },
];

/** Props a page type sets on its blocks, where the block defaults do not fit the page. */
export const PAGE_PROPS: Record<string, Record<string, Record<string, string>>> = {
  'server-error': { ErrorMessage: { code: '500', heading: 'Something went wrong', text: 'It is on our side, not yours. Try again in a minute.', linkLabel: 'Go to the home page' } },
  maintenance: { ErrorMessage: { code: 'Maintenance', heading: 'Back soon', text: 'We are updating the store. It takes about 15 minutes.', linkLabel: 'Check again' } },
  'bad-request': { ErrorMessage: { code: '400', heading: 'That link did not work', text: 'Part of the address or the form was not right. Go back and try again.', linkLabel: 'Go to the home page' } },
  'signed-out': { ErrorMessage: { code: '401', heading: 'Sign in to see this', text: 'Your session ended or you have not signed in yet.', linkLabel: 'Go to the home page' } },
  forbidden: { ErrorMessage: { code: '403', heading: 'You do not have access', text: 'Ask an admin on your team to give you access to this page.', linkLabel: 'Go to the home page' } },
  unavailable: { ErrorMessage: { code: '503', heading: 'We are busy right now', text: 'Too many people at once. It usually clears in a minute.', linkLabel: 'Go to the home page' }, RequestStatus: { label: 'Try again', failFirst: 'no' } },
  list: { PageHeader: { trail: 'Home, Orders', heading: 'Orders', text: 'Every order, newest first.', buttonLabel: 'New order' } },
  detail: { PageHeader: { trail: 'Home, Orders, 1042', heading: 'Order 1042', text: 'Placed on 2026-12-20.', buttonLabel: 'Refund' } },
  terms: { LegalPage: { title: 'Terms of service' } },
  team: { PageHeader: { trail: 'Home, Team', heading: 'Team', text: 'Who is in this workspace and what they can do.', buttonLabel: 'Invite people' } },
  audit: { PageHeader: { trail: 'Home, Admin, Audit log', heading: 'Audit log', text: 'Every change, who made it and when.', buttonLabel: 'Download CSV' } },
  settings: { PageHeader: { trail: 'Home, Settings', heading: 'Settings', text: 'Your account and how we reach you.', buttonLabel: 'Sign out' } },
};

export const pageType = (id: string) => PAGE_TYPES.find((t) => t.id === id);
export const PAGE_GROUPS: PageGroup[] = ['Marketing', 'Content', 'App', 'Shop', 'Account', 'System'];
