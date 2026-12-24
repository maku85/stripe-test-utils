# stripe-test-utils

Type-checked Stripe webhook event fixtures and lifecycle scenarios for unit-testing your webhook handlers — no network, no Stripe CLI, no JSON copied from the dashboard.

Every fixture is compiled against the `stripe` SDK types, so payload shapes match the API version the SDK targets. The focus is the subscription and invoice lifecycle, where payload shapes change most between API versions.

## Example: when does your customer get paid access?

A common handler grants access when the subscription turns `active`:

```ts
if (event.type === 'customer.subscription.updated' && event.data.object.status === 'active') {
  grantAccessUntil(customer, periodEnd(event.data.object))
}
```

Run it against what Stripe really sends at the end of a trial, and it grants a paid month **an hour before the payment**, whether or not the card is then charged:

```ts
import { stripeScenario } from 'stripe-test-utils'

const events = stripeScenario('subscription.trial_to_paid')
const trialEnd = events.find((e) => e.type === 'customer.subscription.updated')!.created

for (const event of events.filter((e) => e.created <= trialEnd)) await handle(event)

expect(hasPaidAccess(customer)).toBe(false) // fails with the handler above
```

The fix follows [Stripe's guidance](https://docs.stripe.com/billing/subscriptions/webhooks): extend access on `invoice.paid`, after confirming that the subscription is `active`. The full example, with the failed-renewal case, the $0 trial invoice, and shuffled delivery order, is in [test/examples/provisioning.test.ts](https://github.com/maku85/stripe-test-utils/blob/main/test/examples/provisioning.test.ts).

## Installation

```bash
# npm
npm install --save-dev stripe-test-utils stripe

# pnpm
pnpm add -D stripe-test-utils stripe
```

### Compatibility

Each release targets **one** Stripe API version, the one pinned by the matching `stripe` SDK version (stripe-node can move to a new API version in a minor release):

| stripe-test-utils | `stripe` peer | Payload shapes (`api_version`) |
|---|---|---|
| 0.3.x | ^23.4 | `2026-12-16.endive` |
| 0.2.x | ^23.2 | `2026-11-18.endive` |

Requires Node.js 22 or later; tested on 22, 24 and 26.

Payload shapes change between API versions (e.g. since `2025-03-31.basil` an invoice links to its subscription via `parent.subscription_details.subscription`, and `current_period_*` lives on subscription items). Overriding `api_version` only changes the label, not the shape: if your account is pinned to an older API version, these fixtures will not match what Stripe sends you.

---

## `stripeEvent(type, overrides?)`

Generates a complete `Stripe.Event` with sensible defaults. Each call produces a fresh, independent set of IDs.

```ts
import { stripeEvent } from 'stripe-test-utils'

// complete event with all required fields
const event = stripeEvent('payment_intent.succeeded')

// partial override — deep merged, non-overridden fields preserved
const event = stripeEvent('payment_intent.succeeded', {
  data: { object: { amount: 9900, currency: 'eur' } },
})

// TypeScript infers the exact event type
// event: Stripe.PaymentIntentSucceededEvent
event.data.object.status // 'succeeded'
```

### Supported event types

| Group | Events |
|---|---|
| PaymentIntent | `payment_intent.created` `payment_intent.succeeded` `payment_intent.payment_failed` `payment_intent.canceled` |
| Subscription | `customer.subscription.created` `customer.subscription.updated` `customer.subscription.deleted` `customer.subscription.trial_will_end` |
| Invoice | `invoice.created` `invoice.finalized` `invoice.updated` `invoice.paid` `invoice.payment_succeeded` `invoice.payment_failed` `invoice_payment.paid` |
| Customer | `customer.created` `customer.updated` `customer.deleted` `payment_method.attached` |
| Checkout | `checkout.session.completed` `checkout.session.expired` |
| Charge | `charge.succeeded` `charge.failed` `charge.refunded` `charge.dispute.created` |

---

## `stripeEvent.signed(type, options)`

Generates a signed payload + `stripe-signature` header, ready for end-to-end webhook handler testing including signature verification.

```ts
import { stripeEvent } from 'stripe-test-utils'

const { payload, header } = stripeEvent.signed('payment_intent.succeeded', {
  secret: process.env.STRIPE_WEBHOOK_SECRET!,
  overrides: { data: { object: { amount: 9900 } } },
})
```

### With supertest (Express)

```ts
const res = await request(app)
  .post('/webhooks/stripe')
  .set('stripe-signature', header)
  .set('content-type', 'application/json')
  .send(payload)

expect(res.status).toBe(200)
```

### With Fastify inject

```ts
const res = await app.inject({
  method: 'POST',
  url: '/webhooks/stripe',
  headers: { 'stripe-signature': header, 'content-type': 'application/json' },
  payload,
})

expect(res.statusCode).toBe(200)
```

### Options

| Option | Type | Description |
|---|---|---|
| `secret` | `string` | Webhook signing secret (`whsec_…`) |
| `overrides` | `DeepPartial<Event>` | Optional event overrides |
| `timestamp` | `number` | Unix timestamp **in seconds** for the signature (default: now). `constructEvent` rejects signatures outside its tolerance (300 s by default) |

---

## `stripeScenario(name)`

Returns the `Stripe.Event`s Stripe sends for a real lifecycle. IDs and timestamps are consistent across events of the same scenario: same `customer.id`, `subscription.id`, invoice links, and `created` times that follow Stripe's billing timing.

The subscription scenarios are checked against event sequences recorded from Stripe test mode (`test/fixtures/captured/`): same event types, same object states and transitions, and no field Stripe doesn't send.

Events come in lifecycle order, but **Stripe does not guarantee delivery order**: events of one burst (e.g. `invoice.paid` and `customer.subscription.updated`) arrive in a different order from run to run. Shuffle the array in a test if your handler must cope with that.

```ts
import { stripeScenario } from 'stripe-test-utils'

const events = stripeScenario('subscription.created_and_active')

for (const event of events) {
  await handleWebhook(event)
}
```

### Available scenarios

**`subscription.created_and_active`** — 13 events, `payment_behavior: 'default_incomplete'`

```
customer.created
payment_method.attached
invoice.created                      ← open, billing_reason: subscription_create
invoice.finalized
customer.subscription.created        ← status: incomplete
payment_intent.created
payment_intent.succeeded             ← payment_details.order_reference: the invoice id
charge.succeeded
invoice_payment.paid
invoice.updated                      ← paid (previous: open)
invoice.paid
invoice.payment_succeeded
customer.subscription.updated        ← active (previous: incomplete)
```

**`subscription.trial_to_paid`** — 18 events, 14-day trial

```
customer.created
payment_method.attached
invoice.created / finalized / paid / payment_succeeded   ← $0 invoice, already paid, at trial start
customer.subscription.created        ← trialing
customer.subscription.trial_will_end ← 3 days before trial end
── trial end ──
invoice.created                      ← draft, subscription_cycle, covers the trial period
customer.subscription.updated        ← active (previous: trialing), BEFORE payment
── one hour later ──
invoice.finalized
payment_intent.created / succeeded
charge.succeeded
invoice_payment.paid
invoice.updated / paid / payment_succeeded
```

Two traps it exercises: a handler that grants access on any paid invoice fires for the $0 trial invoice, and one that grants access on `status: active` does so an hour before the money arrives (and even if payment then fails). Stripe recommends provisioning on `invoice.paid` with an `active` subscription.

**`subscription.renewal_failed`** — 15 events, starts at the renewal of an active subscription

```
invoice.created                      ← draft, subscription_cycle
customer.subscription.updated        ← new billing period
── one hour later ──
payment_intent.created
charge.failed
payment_intent.payment_failed
invoice.finalized
invoice.updated                      ← open, attempt_count: 1
customer.subscription.updated        ← past_due (previous: active)
invoice.updated                      ← next_payment_attempt scheduled
invoice.payment_failed
── retry ──
charge.failed                        ← new charge, same PaymentIntent
payment_intent.payment_failed
invoice.updated                      ← attempt_count: 2
invoice.updated                      ← next retry rescheduled
invoice.payment_failed
```

Retry delays follow your account's Smart Retries settings; the scenario uses typical values.

The two scenarios below are not yet verified against captured Stripe events.

**`payment.failed_then_succeeded`** — 4 events

```
payment_intent.created              ← first attempt (pi_A)
payment_intent.payment_failed       ← fails
payment_intent.created              ← retry (pi_B, same customer)
payment_intent.succeeded
```

**`checkout.completed_with_subscription`** — 3 events

```
customer.created
customer.subscription.created
checkout.session.completed          ← references same customer & subscription
```

---

## ID consistency

Every event has its own `evt_…` ID, so handlers that deduplicate on `event.id` process all events of a scenario.

Within a single `stripeEvent()` call or `stripeScenario()`, all cross-references use the same ID. For example:

- `payment_intent.data.object.customer` and `invoice.data.object.customer` share the same `cus_…` ID in a scenario
- `customer.subscription.data.object.id` matches `invoice.data.object.parent.subscription_details.subscription` in the same scenario

IDs follow Stripe's prefix conventions: `cus_`, `pi_`, `sub_`, `in_`, `inpay_`, `ch_`, `pm_`, `cs_`, `dp_`, `prod_`, `price_`, `evt_`.

---

## License

MIT
