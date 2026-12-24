# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.0] - 2026-12-24

### Changed

- **Breaking:** targets Stripe API `2026-12-16.endive`, the version pinned by `stripe` 23.4.0; the `stripe` peer dependency is now `^23.4.0` (was `^23.2.0`). Subscriptions now carry `collection_details` (`null`), the only payload change in the events captured from Stripe test mode.
- `scripts/capture/capture.sh` records only the first retry of a failed renewal, at the time Stripe schedules it, instead of advancing the test clock a fixed 8 days: with Smart Retries the number of attempts in that window varies.

## [0.2.0] - 2026-12-07

### Added

- `subscription.renewal_failed` scenario: renewal, declined card, `past_due`, Smart Retries attempt on the same PaymentIntent with a new charge.
- `subscription.trial_to_paid` scenario: the 18 events of a real trial, including the paid $0 invoice at trial start and the subscription turning `active` an hour before the first payment.
- Events `invoice.paid` (Stripe's recommended provisioning event), `invoice.updated`, `invoice_payment.paid`.
- Subscription scenarios are verified against event sequences recorded from Stripe test mode (`test/fixtures/captured/`, `scripts/capture/capture.sh`).
- README example (run in CI as `test/examples/provisioning.test.ts`): a handler that grants access on `status: active` versus Stripe's `invoice.paid` pattern, across trial end, failed renewal and shuffled delivery order.

### Changed

- **Breaking:** targets Stripe API `2026-11-18.endive`; the `stripe` peer dependency is now `^23.2.0` (was `^14 … ^22`), the SDK version whose types and captured events the fixtures are verified against.
- **Breaking:** requires Node.js 22 or later (the release lines still supported by Node.js: 22, 24, 26). Node 18 and 20 are end-of-life.
- **Breaking:** fixtures updated to current shapes. Invoices no longer carry `paid`, `payment_intent`, `subscription`, `charge`, `tax`, `discount`, `subscription_details`: the subscription link is `parent.subscription_details.subscription`. Subscriptions no longer carry `current_period_start`/`current_period_end` (now on each subscription item). Charges and PaymentIntents no longer carry `invoice`; Charges no longer carry `refunds`. Checkout `ui_mode` is `hosted_page`.
- **Breaking:** `subscription.created_and_active` now has the 13 events Stripe actually sends for `payment_behavior: 'default_incomplete'` (`incomplete` → `active`).
- Fixtures are type-checked against the `stripe` SDK types (no more `as unknown as` casts), so an SDK upgrade surfaces shape changes as compile errors.

### Fixed

- Events in a scenario shared the same `evt_` ID, so handlers deduplicating on `event.id` processed only the first one. Every event now gets its own ID.

### Removed

- **Breaking:** `setupStripeMatchers()` and the `stripe-test-utils/matchers` entry point. Assert on `event.data.object` fields directly.
- **Breaking:** `testWebhookHandler()`. Send `stripeEvent.signed()` output with supertest or Fastify `inject` (see README).
- `supertest` optional peer dependency.

## [0.1.0] - 2026-05-06

### Added

- `stripeEvent(type, overrides?)` — type-safe event factory with deep merge support
- `stripeEvent.signed(type, options)` — generates signed payload + `stripe-signature` header
- `stripeScenario(name)` — ordered event sequences with consistent IDs across events
- `setupStripeMatchers()` — custom Jest/Vitest matchers (`toBeStripeEvent`, `toHaveStripeAmount`, etc.)
- `testWebhookHandler(app, options)` — end-to-end webhook handler testing for Express and Fastify
- Support for 26 Stripe event types across PaymentIntent, Subscription, Invoice, Customer, Checkout, and Charge groups
- ID consistency across events within the same `stripeScenario()` call
