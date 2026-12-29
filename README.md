# Kit

Kit is a pnpm workspace with a CLI, a Vite + React scaffold, five independent headless React packages and a Storybook 11 workbench.

## Packages

| Package      | Name             | Role                                                   |
| ------------ | ---------------- | ------------------------------------------------------ |
| CLI          | `@kit/cli`       | `kit` binary: `list`, `create`                         |
| Scaffold     | `@kit/create`    | `kit create` — new Vite + React + TypeScript app       |
| Image        | `@kit/image`     | Image transforms and pan gestures                      |
| PDF          | `@kit/pdf`       | PDF rendering, thumbnails, search and outlines         |
| Word         | `@kit/docx`      | DOCX rendering, heading navigation and search          |
| Spreadsheet  | `@kit/excel`     | XLSX and CSV grids, sheets, selection and copy         |
| Presentation | `@kit/pptx`      | Slides, editing, streaming and PPTX export             |
| Workbench    | `@kit/storybook` | Host UI and interactive examples for all five packages |

Each package lives in `packages/<name>` and exposes its public API through `src/index.ts`. The host owns the controlled state, toolbars, sidebars, search inputs, feedback and theme. Consumers can install just the format they need.

## Prerequisites

- Node ≥ 18 for the CLI. Use Node 22.12+ for Storybook 11 and full workspace builds. If your version manager reads the root `.node-version`, switch to Node 22.12+ before running Storybook.
- pnpm ≥ 8 (`packageManager` pinned in root `package.json`)

## Setup

```bash
pnpm install
```

Build CLI and scaffold before using local `pnpm kit`:

```bash
pnpm --filter @kit/create build
pnpm --filter @kit/cli build
```

## Storybook 11

```bash
pnpm storybook
pnpm --filter @kit/storybook typecheck
pnpm build-storybook
```

Open [Storybook](http://localhost:6006) and select a story under **Packages**. Vite resolves the five package names to their source entry points. No library build is required. The shared host controls are in `packages/storybook/src/components` and format examples are in `packages/storybook/src/stories/<format>`.

- Start with the PDF event log to see controlled callbacks, then open the full workbench to explore thumbnails and the outline.
- In the PPTX editor, double-click a text box for inline formatting, Shift-click to select multiple elements and select an image to edit opacity.
- In the stream demo, start generation and edit the first slide before the others arrive. Retry page 3, regenerate any ready page and undo to restore its previous contents. The simulation and serialized JSON preview run locally in memory. Marking a version saved only updates the editor's dirty state.

Serve `packages/storybook/storybook-static` at the site root over HTTP after building. Both dev and build expose `packages/storybook/public/samples` at `/samples/`, including [the PDF sample](http://localhost:6006/samples/pdf/tracemonkey-paper.pdf).

## CLI

```bash
pnpm kit list
pnpm kit create <project-name>
```

Aliases in root `package.json`: `pnpm kit`, `pnpm create`.

## Development

```bash
pnpm dev              # all packages that define dev
pnpm build            # all packages
pnpm typecheck        # TypeScript check across all packages
pnpm test             # all packages
pnpm lint             # ESLint + Stylelint (fix)
pnpm lint:check       # check only
pnpm format           # Prettier
pnpm format:check     # Prettier check
pnpm clean            # clean packages + root node_modules
```

## Releases

Run `pnpm release:local` from the repository root to build the CLI and scaffold and link `kit` into your pnpm global bin. Then run `kit create my-app` from the directory where you want to create the project.

Changesets: `pnpm changeset`, `pnpm version`, `pnpm release` (see root scripts).

## License

ISC
