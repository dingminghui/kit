# Kit

pnpm workspace monorepo: **CLI** (`kit`) and a **Vite + React** project scaffold (`@kit/create`).

## Packages

| Package  | Name          | Role                                             |
| -------- | ------------- | ------------------------------------------------ |
| CLI      | `@kit/cli`    | `kit` binary: `list`, `create`                   |
| Scaffold | `@kit/create` | `kit create` — new Vite + React + TypeScript app |

Workspace layout:

```
packages/
├── cli/     # @kit/cli — kit CLI entry
└── create/  # @kit/create — Vite + React scaffold
```

## Prerequisites

- Node ≥ 18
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
