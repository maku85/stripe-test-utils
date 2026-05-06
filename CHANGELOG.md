# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0] - 2026-05-06

### Added

- `stripeEvent(type, overrides?)` — type-safe event factory with deep merge support
- `stripeEvent.signed(type, options)` — generates signed payload + `stripe-signature` header
- `stripeScenario(name)` — ordered event sequences with consistent IDs across events
- `setupStripeMatchers()` — custom Jest/Vitest matchers (`toBeStripeEvent`, `toHaveStripeAmount`, etc.)
- `testWebhookHandler(app, options)` — end-to-end webhook handler testing for Express and Fastify
- Support for 26 Stripe event types across PaymentIntent, Subscription, Invoice, Customer, Checkout, and Charge groups
- ID consistency across events within the same `stripeScenario()` call
