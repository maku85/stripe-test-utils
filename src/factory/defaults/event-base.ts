import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

// Fixtures are written against this API version; keep in sync with the `stripe` devDependency.
export const API_VERSION = '2026-11-18.endive';
export const CREATED = 1700000000;

export function eventBase(ids: IdRegistry, type: string, data: Stripe.Event.Data): Stripe.Event {
  // Stripe.Event is a discriminated union keyed by `type`; the data object itself is type-checked by the caller.
  return {
    // Every event is a distinct delivery: handlers dedupe on event.id, so it must never be shared.
    id: ids.fresh('event'),
    object: 'event',
    api_version: API_VERSION,
    created: CREATED,
    data,
    livemode: false,
    pending_webhooks: 0,
    request: { id: null, idempotency_key: null },
    type,
  } as Stripe.Event;
}
