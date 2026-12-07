import Stripe from 'stripe';
import { chargeDefaults } from './defaults/charge.js';
import { checkoutDefaults } from './defaults/checkout.js';
import { customerDefaults } from './defaults/customer.js';
import { invoiceDefaults } from './defaults/invoice.js';
import { paymentIntentDefaults } from './defaults/payment-intent.js';
import { subscriptionDefaults } from './defaults/subscription.js';
import { IdRegistry } from './id-registry.js';
import { type DeepPartial, deepMerge } from './merge.js';

type EventTypeMap = {
  'payment_intent.created': Stripe.PaymentIntentCreatedEvent;
  'payment_intent.succeeded': Stripe.PaymentIntentSucceededEvent;
  'payment_intent.payment_failed': Stripe.PaymentIntentPaymentFailedEvent;
  'payment_intent.canceled': Stripe.PaymentIntentCanceledEvent;
  'customer.subscription.created': Stripe.CustomerSubscriptionCreatedEvent;
  'customer.subscription.updated': Stripe.CustomerSubscriptionUpdatedEvent;
  'customer.subscription.deleted': Stripe.CustomerSubscriptionDeletedEvent;
  'customer.subscription.trial_will_end': Stripe.CustomerSubscriptionTrialWillEndEvent;
  'invoice.created': Stripe.InvoiceCreatedEvent;
  'invoice.finalized': Stripe.InvoiceFinalizedEvent;
  'invoice.payment_succeeded': Stripe.InvoicePaymentSucceededEvent;
  'invoice.payment_failed': Stripe.InvoicePaymentFailedEvent;
  'invoice.paid': Stripe.InvoicePaidEvent;
  'invoice.updated': Stripe.InvoiceUpdatedEvent;
  'invoice_payment.paid': Stripe.InvoicePaymentPaidEvent;
  'customer.created': Stripe.CustomerCreatedEvent;
  'customer.updated': Stripe.CustomerUpdatedEvent;
  'customer.deleted': Stripe.CustomerDeletedEvent;
  'payment_method.attached': Stripe.PaymentMethodAttachedEvent;
  'checkout.session.completed': Stripe.CheckoutSessionCompletedEvent;
  'checkout.session.expired': Stripe.CheckoutSessionExpiredEvent;
  'charge.succeeded': Stripe.ChargeSucceededEvent;
  'charge.failed': Stripe.ChargeFailedEvent;
  'charge.refunded': Stripe.ChargeRefundedEvent;
  'charge.dispute.created': Stripe.ChargeDisputeCreatedEvent;
};

export type SupportedEventType = keyof EventTypeMap;

const allDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  ...paymentIntentDefaults,
  ...subscriptionDefaults,
  ...invoiceDefaults,
  ...customerDefaults,
  ...checkoutDefaults,
  ...chargeDefaults,
};

export interface SignedEventOptions<T extends SupportedEventType> {
  secret: string;
  timestamp?: number;
  overrides?: DeepPartial<EventTypeMap[T]>;
}

export interface SignedEventResult {
  payload: string;
  header: string;
}

function buildEvent<T extends SupportedEventType>(
  type: T,
  overrides?: DeepPartial<EventTypeMap[T]>,
): EventTypeMap[T] {
  const factory = allDefaults[type];
  if (!factory) {
    throw new Error(`stripe-test-utils: no default defined for event type "${type}"`);
  }
  const ids = new IdRegistry();
  const base = factory(ids) as EventTypeMap[T];
  if (!overrides) return base;
  return deepMerge(base, overrides);
}

function signed<T extends SupportedEventType>(
  type: T,
  options: SignedEventOptions<T>,
): SignedEventResult {
  const { secret, timestamp = Math.floor(Date.now() / 1000), overrides } = options;
  const event = buildEvent(type, overrides);
  const payload = JSON.stringify(event);

  // biome-ignore lint/suspicious/noExplicitAny: apiVersion type is a string literal tied to the SDK version; we only need webhooks.generateTestHeaderString which ignores it at runtime
  const stripe = new Stripe('sk_test_fake', { apiVersion: '' } as any);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp });

  return { payload, header };
}

export function buildEventWithRegistry<T extends SupportedEventType>(
  type: T,
  ids: IdRegistry,
): EventTypeMap[T] {
  const factory = allDefaults[type];
  if (!factory) {
    throw new Error(`stripe-test-utils: no default defined for event type "${type}"`);
  }
  return factory(ids) as EventTypeMap[T];
}

export function stripeEvent<T extends SupportedEventType>(
  type: T,
  overrides?: DeepPartial<EventTypeMap[T]>,
): EventTypeMap[T] {
  return buildEvent(type, overrides);
}

stripeEvent.signed = signed;
