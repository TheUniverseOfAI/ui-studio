# UI Studio

Build pure JavaScript and React projects in the browser: drag blocks onto a live page, edit the code, and see the preview and accessibility results update in light and dark.

Milestone 5 puts the core building loop first: editing on the Canvas (nesting blocks in layout blocks, dragging on the page, editing text in place), the Canvas, graph and code kept in step, and projects saved safely in the browser and as JSON files. Earlier milestones added the Graph and Split views, the Pipeline editor, multi-page projects and connectors. Everything runs in the browser; there is no backend yet.

## What works

- **Projects:** create, open, rename, duplicate and delete projects. Each project is saved in this browser's IndexedDB as its own record (localStorage where IndexedDB is blocked, with a warning where neither works); projects from earlier versions move over once. A Saved badge in the workspace shows when changes are stored, and other open tabs pick up changes. A sample project shows the full flow.
- **Export:** the Export button offers the code as a zip (every file in one folder, the same code as in the code drawer, ready for `npm install` and `npm run dev`, with `build`, `preview` and `test` scripts) or the project as JSON.
- **Projects as JSON:** Save as JSON in the workspace (or the download button on a project card) writes the whole project, pages, blocks, code and settings, to one `.uistudio.json` file; Export all writes a backup of every project. Import checks the file, gives the project a new id so nothing here is replaced, and reads each page back from its code.
- **Layout blocks and nesting:** Section, Columns, Stack and Card hold other blocks, and Heading, Text and Button fill them in. Drop blocks into a layout block on the page, in Layers (a tree), or with Add inside; move them in and out; duplicate or delete a layout block with everything in it.
- **Editing on the Canvas:** click to select (the innermost block; Escape or the breadcrumb selects the layout block around it), drag a block on the page to move it, with a mark where it will land; double-click text (or press Enter, or Edit text) to change it in place; change choice props (columns, spacing, background) from the selection bar; Alt+Up and Alt+Down move a block among its neighbours.
- **New project:** pure JavaScript or React 19, 18 or 17; state (Zustand or Context for React; a small built-in store, Zustand vanilla or none for JS); data fetching (TanStack Query on fetch or Axios, fetch, Axios); forms (React Hook Form with Zod or controlled inputs; native validation or Zod for JS). Every package is pinned to an exact version per React version (React 17 gets Zustand 4.5 and TanStack Query 4).
- **Workspace, Canvas view:** layers, a blocks palette, a live page you drop blocks onto, an inspector for props, Light, Dark or Both themes, and select or try-it modes.
- **Graph view:** the project as nodes (page, components, form events, API calls, stores, routes and the HTTP client) on React Flow. Every node and wire is read from the code. Component and page nodes show a live preview, rendered inside the project's own App and providers. Drag from a node to another to wire it: component to store (reads it), component to API call (loads or calls it, as a TanStack query or mutation, a small hook, or a plain call, by stack), API call to store or route (runs after it succeeds), page to component (puts the block on the page). Add stores, API calls and routes from the palette; they are written as files. Wires the graph writes live between `graph:start` and `graph:end` at the top of the component, so removing a wire puts the file back exactly as it was; wires in your own code are shown and point to the line.
- **Split view:** the Canvas and the graph side by side. Selecting a block selects its node and scrolls to it, and selecting a component node selects its block on the page.
- **View as:** Canvas, Graph or Split, remembered per project; New project asks which to open with.
- **Code drawer:** Monaco with TypeScript checking (React's real types), one model per file, and two-way sync: Canvas changes rewrite only the `canvas:start`/`canvas:end` region of the page file (nested blocks are nested JSX, or nested calls in pure JS), and edits there flow back into the Canvas. Changes from the Canvas only replace the lines that changed, so the cursor stays put. While the region holds code the Canvas cannot read, Canvas edits wait instead of writing over it, and a bar offers to fix it in code or put the Canvas version back.
- **Live preview:** the project is bundled in the browser with esbuild-wasm (Sucrase fallback where WebAssembly is blocked) and runs in a sandboxed iframe on a prebuilt runtime with the project's exact React and library versions.
- **Blocks:** page sections (home page, pricing, sign-in and the other account forms, shop, content, data and status screens) and a UI kit: app shell, breadcrumbs and section links, buttons, button groups and split buttons, text fields, text areas, checkboxes, radio buttons, switches, selects and multi-selects, dialogs, side panels, popovers, tooltips and menus, alert banners, loading, empty, error and offline states, requests with cancel and retry, tabs and accordions (each block dropped inside is a panel), design tokens, and record screens (a listing with grid, list and table, a table with selection across pages, a record page, an edit form that keeps a draft and warns before leaving, and removing with undo), form controls (sliders, autocomplete, steppers, ratings, date and range pickers, progress, pagination, Ctrl+K search), charts, timelines, multi-step and dynamic forms, approvals, files, notifications, account and security settings, members, roles and audit logs, and workspace tools (an editable grid, a board, a tree, a calendar, tasks, messages, comments, favorites, media, admin, reports, analytics, CSV import, integrations, billing, support, help, policy pages, cookie choices, keyboard shortcuts and a sortable list). Each is written for React 19, 18 and 17 in TypeScript or JavaScript and for pure JavaScript, and is checked with axe in all three styles in light and dark. Kit blocks live as templates in `src/lib/blocks/kit/`.
- **Security in exported apps:** new projects get `security.config.js`, a Vite plugin with a Content Security Policy built from the project's connectors (Stripe, Supabase, analytics and the rest) plus the origins of its `VITE_` addresses. The build puts the policy in `index.html` and writes `dist/_headers` with the policy, `frame-ancestors 'none'`, nosniff, a referrer policy, a permissions policy, HSTS and COOP for Netlify and Cloudflare Pages. The dev server is left without a policy because Vite's hot reload runs inline scripts.
- **Passcode lock:** Settings can lock UI Studio on this device with a passcode. Projects are then encrypted in the browser's storage (a random AES-GCM key, itself encrypted with the passcode through PBKDF2-SHA-256 at 600,000 rounds), the studio opens to a passcode screen, and it can lock itself after a set time without use. It needs no server, so it works on GitHub Pages. A forgotten passcode cannot be recovered. Accounts, sign-in with GitHub or Google, sync across devices and recovery need a backend.
- **Offline use:** the built studio (on GitHub Pages too) registers a service worker. The first visit keeps the app's small files; the code editor, the preview bundler and the React runtimes are kept the first time you open a project. After that the studio opens and previews offline, and a note says when a new version is ready to load. Projects themselves stay in IndexedDB.
- **Coverage:** the Coverage screen lists the 80 kinds of screens and parts a web app needs, from the Orbit UI audit, and which blocks and page types build each one. All 80 are covered.
- **Pipeline editor:** each project's build and deploy pipeline as a graph (Pipelines in the side menu, or Pipeline in a project's header). Stages are GitHub Actions jobs and lines between them are `needs:`. Add stages from the palette (drag or Add), draw lines to set the order, delete a line with Delete, swap neighbouring stages, rename job ids, and switch stages on and off; a stage that is off is left out and the stages after it wait for what it waited for. The default follows the plan: install and cache, lint and types, unit tests, SonarQube (off), Playwright (off), build, preview deploy per pull request, staging, approval, and release to production.
- **Generated workflow:** `.github/workflows/ui-studio.yml` updates live from the graph and matches the project: ESLint and tsc for React (ESLint only for pure JavaScript), Vitest, Vite build, npm, pnpm or Yarn, Node 24, 22 or 20. SonarQube (Cloud or your own server, with the quality gate and coverage from the unit tests) and Playwright (browsers, screenshots in light and dark, axe scans) produce correct jobs when switched on. Deploys use S3 and CloudFront with GitHub's OIDC token (no AWS keys in GitHub); the approval is a GitHub environment with required reviewers; production keeps earlier releases, and a second workflow puts one back with one click. A third removes a pull request's preview when it closes. The editor also writes ESLint, Playwright and SonarQube config, Terraform for the AWS pieces in `infra/`, the scripts and pinned dev packages in `package.json`, and `docs/pipeline-setup.md` with the steps to do on GitHub. Generated workflows you edit by hand are kept until you replace them.
- **Checks:** axe-core runs in the preview after every change, per theme, with WCAG 2.2 AA rules; results, build errors, runtime errors and type errors show in the bottom panel.

## Layout

```
packages/tokens            Design tokens and component CSS for the mixed look (shared style package)
packages/preview-runtime   Builds one module registry per preview target (react17, react18, react19, js)
apps/studio                The UI Studio app (React 19, TypeScript, Vite)
  src/lib/stack.ts         Project types and stack choices
  src/lib/pinning.ts       Version pinning per React version
  src/lib/templates.ts     Starter files for a new project
  src/lib/blocks/          The blocks library and its code generators
  src/lib/blocks/kit/      UI kit blocks: one React and one pure JS template each, and the catalog
  src/lib/coverage.ts      The 80 kinds of screens and parts, and what covers each
  src/lib/page-model.ts    The Canvas page model and the page file sync
  src/lib/graph/           The project graph: read from code (analyze), wiring that writes code, layout, node previews
  src/workspace/graph/     The Graph and Split views (React Flow 13)
  src/lib/pipeline/        The pipeline model, validation, workflow writer and the files it adds
  src/pipeline/            The Pipeline editor's canvas, palette, inspector and code view
  src/lib/bundler/         esbuild-wasm and Sucrase bundlers over in-memory files
  src/lib/checks/a11y.ts   The accessibility check runner
  public/preview.html      The sandboxed preview harness
  tests/                   Vitest tests
```

## Live site

The `main` branch is built and published to GitHub Pages by `.github/workflows/pages.yml`: https://theuniverseofai.github.io/ui-studio/

The workflow builds with `VITE_BASE=/ui-studio/`; local builds keep the relative base `./`, so `dist` also works from any folder.

## Run it

```sh
npm install        # .npmrc sets legacy-peer-deps, needed for the side-by-side React aliases
npm run dev        # builds the preview runtimes, then starts Vite
npm test           # all tests
npm run build      # type-check and build apps/studio/dist
```

## Tests

- `pinning.test.ts`: exact versions per React version, and the preview runtime built from the same versions.
- `bundler.test.ts`: both bundlers; every block in all 60 stack variants bundles and renders in a DOM without errors; the done-when flow (React 18, Zustand, TanStack Query, sign-in inserted, code changed, validation, sign-in).
- `checks.test.ts`: axe-core finds real problems, the starter blocks pass in both themes, theme merging, stale results dropped.
- `page-model.test.ts`: Canvas and code stay in sync, and your own code outside the region is kept.
- `nesting.test.ts`: nested pages round-trip through code in React and pure JS, hand-written nesting is read, moves in and out of layout blocks, deep code edits keep block ids, the Canvas preview marks every nested block, and drop targets.
- `project-file.test.ts` and `storage.test.ts`: JSON export and import (checks, new ids, names, pages read from code) and saving only what changed.
- `typecheck.test.ts`: every React variant type-checks with the real packages, and is clean with the editor's declarations.
- `pipeline.test.ts`: graph operations (add, remove, connect, loops refused, swap, rename), validation, the workflow for every stack and package manager, SonarQube and Playwright slots, environments, approval, rollback and preview cleanup; every generated workflow is parsed and checked against GitHub's workflow schema (tests/fixtures), and with actionlint and hclfmt when they are installed.
- `graph.test.ts`: the graph read from code in all 60 stack variants; wiring round trips (the wired code builds, renders and type-checks, and removing the wires restores the file byte for byte); wired success steps really save to the store and navigate; code edits inside and outside the region update the graph; every component renders alone for node previews; layout.
