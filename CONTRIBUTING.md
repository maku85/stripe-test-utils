# Contributing

## Setup

Requires Node.js 22 or later and pnpm.

```bash
git clone https://github.com/maku85/stripe-test-utils
cd stripe-test-utils
pnpm install
```

## Development workflow

```bash
pnpm test          # run tests
pnpm test:watch    # watch mode
pnpm typecheck     # TypeScript check (also validates every fixture against the stripe SDK types)
pnpm lint          # Biome lint
pnpm lint:fix      # auto-fix
pnpm build         # compile all outputs
```

## Scope

The library focuses on unit-testing webhook handlers for the subscription and invoice lifecycle. See [ROADMAP.md](ROADMAP.md) for what is planned and what is out of scope before proposing a feature.

## Adding a new event type

1. Add the fixture in [src/factory/defaults/](src/factory/defaults/). Type it as the SDK object (`Stripe.Invoice`, …) without `as` casts: `tsc` must be able to check every field.
2. Register the type in `EventTypeMap` in [src/factory/event-factory.ts](src/factory/event-factory.ts).
3. Add it to the "Supported event types" table in [README.md](README.md).
4. Add a test in [test/](test/).

Use field values from a real Stripe payload (`stripe listen --latest --format JSON` in a sandbox), not guesses.

## Adding a new scenario

Scenarios must match what Stripe really sends, so capture first:

1. Extend [scripts/capture/capture.sh](scripts/capture/capture.sh) with the flow (test clock, customer, actions) and [scripts/capture/extract.py](scripts/capture/extract.py) with the scenario's flow and phase. Run it with the Stripe CLI logged in to a **sandbox**: it creates test objects and deletes them at the end.
2. Implement the scenario in [src/scenarios/](src/scenarios/) from the captured events, and register it in [src/scenarios/index.ts](src/scenarios/index.ts).
3. Add it to the list in [test/scenarios/captured.test.ts](test/scenarios/captured.test.ts), which checks event types, object states and that no field is invented. Add behaviour tests (IDs, timing) like [test/scenarios/subscription.test.ts](test/scenarios/subscription.test.ts).
4. Document it in [README.md](README.md).

## Maintenance

Upgrading the `stripe` SDK and the supported Node.js versions follow the procedures in [ROADMAP.md](ROADMAP.md#maintenance-stripe-sdk-upgrades).

## Commits

Use [Conventional Commits](https://www.conventionalcommits.org/):
`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`

## Pull requests

Open a PR against `main`. Fill in the PR template. All CI checks must pass before merging.
