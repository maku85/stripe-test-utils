import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;

function base(ids: IdRegistry): Stripe.PaymentIntent {
  const piId = ids.get('payment_intent');
  const cusId = ids.get('customer');
  const pmId = ids.get('payment_method');
  const chId = ids.get('charge');
  return {
    id: piId,
    object: 'payment_intent',
    amount: 1000,
    amount_capturable: 0,
    amount_details: { tip: {} },
    amount_received: 1000,
    application: null,
    application_fee_amount: null,
    automatic_payment_methods: null,
    canceled_at: null,
    cancellation_reason: null,
    capture_method: 'automatic',
    client_secret: `${piId}_secret_test`,
    confirmation_method: 'automatic',
    created: CREATED,
    currency: 'usd',
    customer: cusId,
    description: null,
    invoice: null,
    last_payment_error: null,
    latest_charge: chId,
    livemode: false,
    metadata: {},
    next_action: null,
    on_behalf_of: null,
    payment_method: pmId,
    payment_method_configuration_details: null,
    payment_method_options: {},
    payment_method_types: ['card'],
    processing: null,
    receipt_email: null,
    review: null,
    setup_future_usage: null,
    shipping: null,
    source: null,
    statement_descriptor: null,
    statement_descriptor_suffix: null,
    status: 'succeeded',
    transfer_data: null,
    transfer_group: null,
  } as unknown as Stripe.PaymentIntent;
}

function eventBase(ids: IdRegistry, type: string, data: Stripe.Event.Data): Stripe.Event {
  return {
    id: ids.get('event'),
    object: 'event',
    api_version: '2026-04-22.dahlia',
    created: CREATED,
    data,
    livemode: false,
    pending_webhooks: 0,
    request: { id: null, idempotency_key: null },
    type,
  } as unknown as Stripe.Event;
}

export const paymentIntentDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'payment_intent.created': (ids) => {
    const obj: Stripe.PaymentIntent = {
      ...base(ids),
      status: 'requires_payment_method',
      amount_received: 0,
      latest_charge: null,
    };
    return eventBase(ids, 'payment_intent.created', { object: obj });
  },

  'payment_intent.succeeded': (ids) => {
    const obj: Stripe.PaymentIntent = { ...base(ids), status: 'succeeded', amount_received: 1000 };
    return eventBase(ids, 'payment_intent.succeeded', { object: obj });
  },

  'payment_intent.payment_failed': (ids) => {
    const obj: Stripe.PaymentIntent = {
      ...base(ids),
      status: 'requires_payment_method',
      amount_received: 0,
      latest_charge: ids.get('charge'),
      last_payment_error: {
        charge: ids.get('charge'),
        code: 'card_declined',
        decline_code: 'insufficient_funds',
        doc_url: 'https://stripe.com/docs/error-codes/card-declined',
        message: 'Your card has insufficient funds.',
        payment_method: {
          id: ids.get('payment_method'),
          object: 'payment_method',
          billing_details: { address: null, email: null, name: null, phone: null },
          card: {
            brand: 'visa',
            checks: null,
            country: 'US',
            exp_month: 12,
            exp_year: 2034,
            fingerprint: 'fingerprint_test',
            funding: 'credit',
            generated_from: null,
            last4: '0002',
            networks: null,
            three_d_secure_usage: { supported: true },
            wallet: null,
          } as unknown as Stripe.PaymentMethod.Card,
          created: CREATED,
          customer: ids.get('customer'),
          livemode: false,
          metadata: {},
          type: 'card',
        } as unknown as Stripe.PaymentMethod,
        type: 'card_error',
      } as unknown as Stripe.PaymentIntent.LastPaymentError,
    };
    return eventBase(ids, 'payment_intent.payment_failed', { object: obj });
  },

  'payment_intent.canceled': (ids) => {
    const obj: Stripe.PaymentIntent = {
      ...base(ids),
      status: 'canceled',
      amount_received: 0,
      canceled_at: CREATED + 60,
      cancellation_reason: 'requested_by_customer',
      latest_charge: null,
    };
    return eventBase(ids, 'payment_intent.canceled', { object: obj });
  },
};
