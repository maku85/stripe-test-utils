import type Stripe from 'stripe';
import { buildEventWithRegistry } from '../factory/event-factory.js';
import { IdRegistry } from '../factory/id-registry.js';

export function checkoutCompletedWithSubscription(): Stripe.Event[] {
  const ids = new IdRegistry();

  const customerCreated = buildEventWithRegistry('customer.created', ids);
  const subscriptionCreated = buildEventWithRegistry('customer.subscription.created', ids);
  const sessionCompleted = buildEventWithRegistry('checkout.session.completed', ids);

  return [customerCreated, subscriptionCreated, sessionCompleted];
}
