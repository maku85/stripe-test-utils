import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';
import { CREATED, eventBase } from './event-base.js';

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
    customer_account: null,
    description: null,
    last_payment_error: null,
    allowed_payment_method_types: ['card'],
    excluded_payment_method_types: null,
    latest_charge: chId,
    livemode: false,
    metadata: {},
    managed_payments: { enabled: false },
    next_action: null,
    on_behalf_of: null,
    payment_method: pmId,
    payment_method_configuration_details: null,
    payment_method_options: {},
    payment_method_types: ['card'],
    payment_record: null,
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
  };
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
        advice_code: 'try_again_later',
        code: 'card_declined',
        decline_code: 'insufficient_funds',
        network_decline_code: '51',
        doc_url: 'https://stripe.com/docs/error-codes/card-declined',
        message: 'Your card has insufficient funds.',
        payment_method: {
          id: ids.get('payment_method'),
          object: 'payment_method',
          allow_redisplay: 'unspecified',
          billing_details: { address: null, email: null, name: null, phone: null, tax_id: null },
          card: {
            brand: 'visa',
            checks: null,
            display_brand: 'visa',
            regulated_status: 'unregulated',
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
          },
          created: CREATED,
          customer: ids.get('customer'),
          customer_account: null,
          livemode: false,
          metadata: {},
          type: 'card',
        },
        payment_method_type: 'card',
        type: 'card_error',
      },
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
