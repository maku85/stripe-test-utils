# Contributing

## Setup

```bash
git clone https://github.com/maku85/stripe-test-utils
cd stripe-test-utils
pnpm install
```

## Development workflow

```bash
pnpm test          # run tests
pnpm test:watch    # watch mode
pnpm typecheck     # TypeScript check
pnpm lint          # Biome lint
pnpm lint:fix      # auto-fix
pnpm build         # compile all outputs
```

## Adding a new event type

1. Add defaults in [src/factory/defaults/](src/factory/defaults/) — create a new file if the group doesn't exist.
2. Register the type in [src/factory/event-factory.ts](src/factory/event-factory.ts).
3. Export any new types from [src/index.ts](src/index.ts).
4. Add a test in [test/](test/).

## Adding a new scenario

1. Create a file in [src/scenarios/](src/scenarios/) following the existing pattern.
2. Export it from [src/scenarios/index.ts](src/scenarios/index.ts).
3. Add a test in [test/](test/).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):
`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`

## Pull requests

Open a PR against `main`. Fill in the PR template. All CI checks must pass before merging.
