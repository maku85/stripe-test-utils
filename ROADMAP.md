# Roadmap

Focus: **unit-testing webhook handlers for the subscription and invoice lifecycle**. That is where Stripe payloads are hardest to reproduce by hand and where shapes change most between API versions.

Out of scope: HTTP/framework helpers (use supertest, Fastify `inject`, or a full emulator such as `@emulators/stripe` for integration tests), custom matchers, and API error/list helpers.

---

## Maintenance: Stripe SDK upgrades

Each release targets one Stripe API version, the one pinned by the `stripe` SDK version (stripe-node can move to a new API version in a minor release). To move to a new one:

1. Bump the `stripe` devDependency and the `stripe` peer range.
2. Run `pnpm typecheck`: every fixture field that was added, removed or retyped fails to compile. Fix the fixtures, then update `API_VERSION` in `src/factory/defaults/event-base.ts`.
3. Re-capture real sequences: `scripts/capture/capture.sh` (Stripe CLI logged in to a sandbox; about 3 minutes; it deletes what it creates). It uses the CLI's latest API version, which must match the SDK's: update the CLI if it doesn't.
4. Run `pnpm test`. `captured.test.ts` fails on any change in event sets, object states, or fields Stripe stopped sending.
5. Record the shape changes users will see in `CHANGELOG.md` as breaking.

## Maintenance: Node.js versions

Support exactly the Node.js release lines that are not end-of-life (schedule: https://github.com/nodejs/Release). Today: 22, 24, 26.

Check the schedule twice a year; do not assume a numbering pattern (from Node 27 on, one major per year and every major becomes LTS, so odd numbers are LTS too):

- **End of April** (a line reaches end-of-life, a new major is released): drop the old line from `engines` in `package.json` and from the CI matrix in `.github/workflows/ci.yml`; add the new major to the CI matrix. Then update the required status checks in the `main` ruleset (Settings → Rules) to the new `Test (Node N)` names: a required check that no longer runs blocks every PR. Next: **30 April 2027**: drop 22 (`engines` becomes `>=24`), add 27 (released 22 April 2027).
- **End of October** (the newest major becomes LTS): move the build job in `ci.yml` to it if it runs on an older line. Next: **20 October 2027**, Node 27.

Raising the minimum in `engines` is a breaking change: note it in `CHANGELOG.md`.

---

## TypeScript 7

Blocked: TypeScript 7 (native compiler) does not expose the JavaScript compiler API, which ts-jest and tsup's declaration build (rollup-plugin-dts) need. Dependabot ignores TypeScript major updates until then (`.github/dependabot.yml`). Revisit when ts-jest and tsup support TypeScript 7 directly, or move to the documented workaround (`@typescript/native` for type-checking, `@typescript/typescript6` aliased as `typescript` for the tools), then remove the ignore rule.

---

## Scenarios (priority)

Currently 5 scenarios. Next, in order (capture each one first: extend `scripts/capture/capture.sh`):

- **`subscription.renewal_recovered`** / **`subscription.renewal_exhausted`** — after `renewal_failed`: a retry succeeds (`past_due` → `active`), or retries run out (→ `unpaid` / `canceled`)
- **`subscription.canceled`** — active subscription → `cancel_at_period_end` → `customer.subscription.deleted`
- **`subscription.upgrade`** — plan change with prorated invoice
- **`payment.requires_action`** — 3DS flow: `payment_intent.created` → `payment_intent.requires_action` → `payment_intent.succeeded`

### Scenario overrides

Pass overrides applied consistently across all events in a scenario:

```ts
stripeScenario('subscription.created_and_active', {
  overrides: { customer: { email: 'alice@example.com', metadata: { userId: '42' } } },
})
```

---

## Event coverage

Currently 25 event types. Add only what the scenarios above need, starting with:

| Group | Events |
|---|---|
| Invoice | `invoice.payment_action_required` `invoice.upcoming` `invoice.voided` `invoice.marked_uncollectible` |
| Subscription | `customer.subscription.paused` `customer.subscription.resumed` |
| PaymentIntent | `payment_intent.requires_action` |

---

## DX improvements

### Deterministic IDs (snapshot testing)

```ts
stripeEvent('payment_intent.succeeded', { seed: 'order-42' })
// always produces the same IDs → snapshot-safe
```

### Fixed timestamps

```ts
stripeScenario('subscription.created_and_active', { timestamp: 1700000000 })
// all events in the scenario share the same created timestamp
```

### Raw payload shorthand

```ts
const json = stripeEvent.json('payment_intent.succeeded')
// returns JSON.stringify(event) directly
```

### Typed scenario events

Make `stripeScenario` return a typed tuple instead of `Stripe.Event[]`, so each position has the correct event type.
