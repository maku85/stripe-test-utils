import type Stripe from 'stripe';
import { buildEventWithRegistry } from '../factory/event-factory.js';
import { IdRegistry } from '../factory/id-registry.js';

export function subscriptionCreatedAndActive(): Stripe.Event[] {
  const ids = new IdRegistry();

  const customerCreated = buildEventWithRegistry('customer.created', ids);
  const paymentMethodAttached = buildEventWithRegistry('payment_method.attached', ids);
  const subscriptionCreated = buildEventWithRegistry('customer.subscription.created', ids);
  const invoiceCreated = buildEventWithRegistry('invoice.created', ids);
  const invoicePaymentSucceeded = buildEventWithRegistry('invoice.payment_succeeded', ids);

  // subscription moves to active after first payment
  const subscriptionUpdated = buildEventWithRegistry('customer.subscription.updated', ids);

  return [
    customerCreated,
    paymentMethodAttached,
    subscriptionCreated,
    invoiceCreated,
    invoicePaymentSucceeded,
    subscriptionUpdated,
  ];
}
