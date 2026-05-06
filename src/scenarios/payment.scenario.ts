import type Stripe from 'stripe';
import { buildEventWithRegistry } from '../factory/event-factory.js';
import { IdRegistry } from '../factory/id-registry.js';

export function paymentFailedThenSucceeded(): Stripe.Event[] {
  const ids = new IdRegistry();

  // first payment attempt — fails
  const firstCreated = buildEventWithRegistry('payment_intent.created', ids);
  const paymentFailed = buildEventWithRegistry('payment_intent.payment_failed', ids);

  // customer retries with a new PaymentIntent — fresh ID, same customer
  ids.fresh('payment_intent');
  ids.fresh('charge');

  const secondCreated = buildEventWithRegistry('payment_intent.created', ids);
  const paymentSucceeded = buildEventWithRegistry('payment_intent.succeeded', ids);

  return [firstCreated, paymentFailed, secondCreated, paymentSucceeded];
}
