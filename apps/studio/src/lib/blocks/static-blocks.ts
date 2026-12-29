/**
 * Presentational blocks for the page types: pricing, about, blog, docs, shop,
 * dashboard headers, error and onboarding screens. Each is one description in
 * the block language (dsl.ts) and is written as TSX or pure JS from it.
 */
import type { StaticBlock } from './dsl';
import type { PropDef } from './registry';

const text = (name: string, label: string, def: string): PropDef => ({ name, label, kind: 'text', default: def });

export const STATIC_BLOCKS: StaticBlock[] = [
  {
    component: 'PricingTable',
    title: 'Pricing plans',
    doc: 'Plans side by side. Each plan is "name|price|period|features|button" and features are comma separated.',
    props: [
      text('heading', 'Heading', 'Simple pricing'),
      text('plans', 'Plans (name|price|period|features|button; …)', 'Starter|$0|forever|1 project, Community support, Basic analytics|Start free; Pro|$24|per month|10 projects, Email support, Full analytics|Start trial; Team|$79|per month|Unlimited projects, Single sign-on, Audit log|Contact sales'),
    ],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['h2', { class: 'ui-section-title ui-center' }, '$heading'], ['div', { class: 'ui-plans' }, { each: '$plans', fields: ['name', 'price', 'period', 'features', 'cta'], node: ['article', { class: 'ui-card ui-plan' }, ['h3', {}, '@name'], ['p', { class: 'ui-plan-price' }, ['strong', {}, '@price'], ' ', '@period'], ['ul', { class: 'ui-checklist' }, { each: '@features', as: 'feature', node: ['li', {}, '@feature'] }], ['a', { class: 'ui-btn ui-btn-primary ui-btn-block', href: 'link:sign-up' }, '@cta']] }]]],
  },
  {
    component: 'Faq',
    title: 'Questions and answers',
    doc: 'Questions that open to show the answer. Each item is "question|answer".',
    props: [text('heading', 'Heading', 'Questions'), text('items', 'Items (question|answer; …)', 'Can I cancel at any time?|Yes. Your plan stays active until the end of the period.; Do you offer a free trial?|Pro has a 14 day trial, no card needed.; Where is my data stored?|In the region you pick when you sign up.')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['h2', { class: 'ui-section-title' }, '$heading'], ['div', { class: 'ui-faq' }, { each: '$items', fields: ['question', 'answer'], node: ['details', { class: 'ui-faq-item' }, ['summary', {}, '@question'], ['p', {}, '@answer']] }]]],
  },
  {
    component: 'Testimonials',
    title: 'Testimonials',
    doc: 'Quotes from customers. Each item is "quote|name|role".',
    props: [text('heading', 'Heading', 'Teams ship faster'), text('quotes', 'Quotes (quote|name|role; …)', 'We moved our store in a weekend.|Maya Chen|Founder, Fernway; Checks on every change caught issues before our users did.|Omar Haddad|Lead engineer, Kestrel')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['h2', { class: 'ui-section-title' }, '$heading'], ['div', { class: 'ui-features' }, { each: '$quotes', fields: ['quote', 'name', 'role'], node: ['figure', { class: 'ui-card ui-quote' }, ['blockquote', {}, '@quote'], ['figcaption', {}, ['strong', {}, '@name'], ['span', {}, '@role']]] }]]],
  },
  {
    component: 'CtaBanner',
    title: 'Call to action',
    doc: 'A closing banner with one heading, one line and one button.',
    props: [text('heading', 'Heading', 'Ready to start?'), text('text', 'Text', 'Set up your store in minutes. No card needed.'), text('buttonLabel', 'Button', 'Create your account')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['div', { class: 'ui-cta' }, ['h2', {}, '$heading'], ['p', {}, '$text'], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:sign-up' }, '$buttonLabel']]]],
  },
  {
    component: 'StatsBand',
    title: 'Numbers band',
    doc: 'A row of headline numbers. Each item is "value|label".',
    props: [text('items', 'Items (value|label; …)', '12k|stores launched; 99.9%|uptime last year; 1.1s|median page load')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['dl', { class: 'ui-stats' }, { each: '$items', fields: ['value', 'label'], node: ['div', { class: 'ui-stat' }, ['dt', {}, '@label'], ['dd', {}, '@value']] }]]],
  },
  {
    component: 'TeamGrid',
    title: 'Team',
    doc: 'People and their roles. Each item is "name|role".',
    props: [text('heading', 'Heading', 'The team'), text('people', 'People (name|role; …)', 'Ana Lopez|Chief executive; Ben Okafor|Head of design; Chen Wei|Engineering; Dana Park|Customer success')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['h2', { class: 'ui-section-title' }, '$heading'], ['ul', { class: 'ui-team' }, { each: '$people', fields: ['name', 'role'], node: ['li', { class: 'ui-card' }, ['span', { class: 'ui-avatar', 'aria-hidden': 'true' }, '@name'], ['h3', {}, '@name'], ['p', {}, '@role']] }]]],
  },
  {
    component: 'StorySection',
    title: 'Text section',
    doc: 'A heading and two paragraphs, for about and content pages.',
    props: [text('eyebrow', 'Eyebrow', 'Our story'), text('heading', 'Heading', 'Built by people who run stores'), text('body', 'First paragraph', 'We started Acme after years of fighting our own tools. Every feature here began as a problem we had.'), text('body2', 'Second paragraph', 'Today thousands of small teams use it to sell online, and we still answer support ourselves.')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow ui-prose' }, ['p', { class: 'ui-eyebrow' }, '$eyebrow'], ['h2', {}, '$heading'], ['p', {}, '$body'], ['p', {}, '$body2']]],
  },
  {
    component: 'LogoCloud',
    title: 'Logo strip',
    doc: 'Names of customers or partners, comma separated.',
    props: [text('heading', 'Heading', 'Trusted by teams at'), text('names', 'Names (comma separated)', 'Fernway, Kestrel, Northwind, Halcyon, Bluepeak')],
    root: ['section', { class: 'ui-section ui-section-tight' }, ['div', { class: 'ui-container' }, ['p', { class: 'ui-eyebrow ui-center' }, '$heading'], ['ul', { class: 'ui-logos' }, { each: '$names', as: 'name', node: ['li', {}, '@name'] }]]],
  },
  {
    component: 'DocsArticle',
    title: 'Docs page',
    doc: 'A docs page: a list of sections on the side and the article. Sections are comma separated.',
    props: [text('sections', 'Sections (comma separated)', 'Getting started, Install, Configuration, Deploy'), text('title', 'Title', 'Getting started'), text('body', 'Text', 'Install the package, add your keys to .env.local, and run the dev server. Each step below takes a minute.')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-docs' }, ['nav', { 'aria-label': 'Docs sections', class: 'ui-docs-nav' }, ['ul', {}, { each: '$sections', as: 'section', node: ['li', {}, ['a', { href: 'link:docs' }, '@section']] }]], ['article', { class: 'ui-prose' }, ['h1', {}, '$title'], ['p', {}, '$body'], ['pre', { class: 'ui-code' }, ['code', {}, 'npm install && npm run dev']]]]],
  },
  {
    component: 'BlogPost',
    title: 'Blog post',
    doc: 'One article with its title, author and date.',
    props: [text('title', 'Title', 'How we cut page loads in half'), text('author', 'Author', 'Chen Wei'), text('date', 'Date', '2026-12-01'), text('body', 'Text', 'Most of the time went to work the page did not need. We moved it after the first paint, and the median load dropped from 2.2 to 1.1 seconds.')],
    root: ['article', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow ui-prose' }, ['p', { class: 'ui-eyebrow' }, ['time', { datetime: '$date' }, '$date'], ' · ', '$author'], ['h1', {}, '$title'], ['p', {}, '$body']]],
  },
  {
    component: 'ErrorMessage',
    title: 'Error or status screen',
    doc: 'A full screen message for 404, 500, maintenance or access denied, with one way out.',
    props: [text('code', 'Code', '404'), text('heading', 'Heading', 'Page not found'), text('text', 'Text', 'The page you asked for is not here. It may have moved.'), text('linkLabel', 'Link', 'Go to the home page')],
    root: ['main', { class: 'ui-error-screen' }, ['p', { class: 'ui-eyebrow' }, '$code'], ['h1', {}, '$heading'], ['p', {}, '$text'], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:' }, '$linkLabel']],
  },
  {
    component: 'OnboardingSteps',
    title: 'Onboarding steps',
    doc: 'Setup steps with the ones done ticked. Each item is "step|done or todo".',
    props: [text('heading', 'Heading', 'Set up your store'), text('steps', 'Steps (step|done or todo; …)', 'Create your account|done; Add your first product|done; Connect payments|todo; Invite your team|todo')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['h2', { class: 'ui-section-title' }, '$heading'], ['ol', { class: 'ui-steps' }, { each: '$steps', fields: ['step', 'state'], node: ['li', { class: 'ui-step ui-step-$state' }, ['span', { class: 'ui-step-mark', 'aria-hidden': 'true' }], ['span', {}, '@step'], ['span', { class: 'ui-badge' }, '@state']] }]]],
  },
  {
    component: 'ProfileCard',
    title: 'Profile',
    doc: 'A person’s name, email, role and a short bio.',
    props: [text('name', 'Name', 'Sam Rivera'), text('email', 'Email', 'sam@example.com'), text('role', 'Role', 'Store owner'), text('bio', 'Bio', 'Runs a small shop for hand-made ceramics.')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['div', { class: 'ui-card ui-profile' }, ['span', { class: 'ui-avatar ui-avatar-lg', 'aria-hidden': 'true' }, '$name'], ['div', {}, ['h2', {}, '$name'], ['p', {}, '$email'], ['p', { class: 'ui-badge' }, '$role'], ['p', {}, '$bio']]]]],
  },
  {
    component: 'ProductDetail',
    title: 'Product details',
    doc: 'One product: name, price, description and what is included (comma separated).',
    props: [text('name', 'Name', 'Stoneware mug'), text('price', 'Price', '$28'), text('description', 'Description', 'Hand-thrown, glazed in matte sand. Holds 350 ml and goes in the dishwasher.'), text('features', 'Included (comma separated)', 'Free shipping over $50, 30 day returns, Made in Portugal'), text('buttonLabel', 'Button', 'Add to cart')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-product' }, ['div', { class: 'ui-product-image', role: 'img', 'aria-label': '$name' }], ['div', { class: 'ui-prose' }, ['h1', {}, '$name'], ['p', { class: 'ui-plan-price' }, ['strong', {}, '$price']], ['p', {}, '$description'], ['ul', { class: 'ui-checklist' }, { each: '$features', as: 'feature', node: ['li', {}, '@feature'] }], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:cart' }, '$buttonLabel']]]],
  },
  {
    component: 'CartSummary',
    title: 'Cart',
    doc: 'Items in the cart with their prices and the total. Each item is "name|quantity|price".',
    props: [text('heading', 'Heading', 'Your cart'), text('items', 'Items (name|quantity|price; …)', 'Stoneware mug|2|$56; Linen napkins|1|$18'), text('total', 'Total', '$74'), text('buttonLabel', 'Button', 'Go to checkout')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['h2', { class: 'ui-section-title' }, '$heading'], ['table', { class: 'ui-table' }, ['thead', {}, ['tr', {}, ['th', { scope: 'col' }, 'Item'], ['th', { scope: 'col' }, 'Quantity'], ['th', { scope: 'col' }, 'Price']]], ['tbody', {}, { each: '$items', fields: ['name', 'qty', 'price'], node: ['tr', {}, ['td', {}, '@name'], ['td', {}, '@qty'], ['td', {}, '@price']] }]], ['p', { class: 'ui-total' }, 'Total ', ['strong', {}, '$total']], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:checkout' }, '$buttonLabel']]],
  },
  {
    component: 'Changelog',
    title: 'Changelog',
    doc: 'Release notes, newest first. Each entry is "date|title|text".',
    props: [text('heading', 'Heading', 'What is new'), text('entries', 'Entries (date|title|text; …)', 'Dec 18, 2026|Faster checkout|Checkout now loads in half the time on phones.; Dec 2, 2026|Team roles|Give people view, edit or admin access.; Nov 20, 2026|Dark theme|Every page follows the system theme, or your choice.')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['h1', { class: 'ui-section-title' }, '$heading'], ['ol', { class: 'ui-timeline' }, { each: '$entries', fields: ['date', 'title', 'text'], node: ['li', { class: 'ui-card' }, ['p', { class: 'ui-eyebrow' }, '@date'], ['h2', {}, '@title'], ['p', {}, '@text']] }]]],
  },
  {
    component: 'NotificationList',
    title: 'Notifications',
    doc: 'Recent notices for the signed-in person. Each item is "title|text|when".',
    props: [text('heading', 'Heading', 'Notifications'), text('items', 'Items (title|text|when; …)', 'New order|Maya Chen bought two items.|5 minutes ago; Payout sent|$1,240 is on its way to your bank.|Yesterday; Invite accepted|Omar joined your team.|2 days ago')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['h1', { class: 'ui-section-title' }, '$heading'], ['ul', { class: 'ui-notices' }, { each: '$items', fields: ['title', 'text', 'when'], node: ['li', { class: 'ui-card' }, ['h2', {}, '@title'], ['p', {}, '@text'], ['p', { class: 'ui-eyebrow' }, '@when']] }]]],
  },
  {
    component: 'OrderConfirmation',
    title: 'Order confirmation',
    doc: 'Shown after checkout: thanks, the order number and what happens next.',
    props: [text('heading', 'Heading', 'Thanks, your order is in'), text('text', 'Text', 'We emailed your receipt. You will get another email when it ships.'), text('orderNumber', 'Order number', 'A-10482'), text('buttonLabel', 'Button', 'Keep shopping')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['div', { class: 'ui-card ui-done' }, ['h1', {}, '$heading'], ['p', {}, '$text'], ['dl', { class: 'ui-stats' }, ['div', { class: 'ui-stat' }, ['dt', {}, 'Order number'], ['dd', {}, '$orderNumber']]], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:shop' }, '$buttonLabel']]]],
  },
  {
    component: 'CheckEmail',
    title: 'Check your email',
    doc: 'After sign up: ask the person to open the link in their email, with a way back.',
    props: [text('heading', 'Heading', 'Check your email'), text('text', 'Text', 'We sent you a link to confirm your address. It works for 24 hours.'), text('linkLabel', 'Link', 'Send it again')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['div', { class: 'ui-card ui-done' }, ['h1', {}, '$heading'], ['p', {}, '$text'], ['a', { class: 'ui-btn ui-btn-outline', href: 'link:sign-up' }, '$linkLabel']]]],
  },
  {
    component: 'EmptyState',
    title: 'Empty state',
    doc: 'What to show when a list has nothing in it yet, with one action.',
    props: [text('heading', 'Heading', 'No orders yet'), text('text', 'Text', 'Orders show up here as soon as someone buys.'), text('buttonLabel', 'Button', 'Share your store')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container' }, ['div', { class: 'ui-empty' }, ['h2', {}, '$heading'], ['p', {}, '$text'], ['a', { class: 'ui-btn ui-btn-outline', href: 'link:' }, '$buttonLabel']]]],
  },
  {
    component: 'PageHeader',
    title: 'Page header',
    doc: 'A page title with a line of help and one action, for app pages like the dashboard.',
    props: [text('trail', 'Breadcrumbs (comma separated)', 'Home, Dashboard'), text('heading', 'Heading', 'Dashboard'), text('text', 'Text', 'How your store is doing this week.'), text('buttonLabel', 'Button', 'New order')],
    root: ['header', { class: 'ui-page-header' }, ['div', { class: 'ui-container' }, ['nav', { 'aria-label': 'Breadcrumb' }, ['ol', { class: 'ui-crumbs' }, { each: '$trail', as: 'crumb', node: ['li', {}, '@crumb'] }]], ['div', { class: 'ui-page-header-row' }, ['div', {}, ['h1', {}, '$heading'], ['p', {}, '$text']], ['a', { class: 'ui-btn ui-btn-primary', href: 'link:new' }, '$buttonLabel']]]],
  },
  {
    component: 'DetailCard',
    title: 'Record details',
    doc: 'One record’s fields as a list, for the detail page of a list. Each item is "label|value".',
    props: [text('heading', 'Heading', 'Order 1042'), text('fields', 'Fields (label|value; …)', 'Customer|Maya Chen; Status|Paid; Total|$74.00; Placed|2026-12-20')],
    root: ['section', { class: 'ui-section' }, ['div', { class: 'ui-container ui-narrow' }, ['div', { class: 'ui-card' }, ['h2', {}, '$heading'], ['dl', { class: 'ui-fields' }, { each: '$fields', fields: ['label', 'value'], node: ['div', {}, ['dt', {}, '@label'], ['dd', {}, '@value']] }]]]],
  },
];
