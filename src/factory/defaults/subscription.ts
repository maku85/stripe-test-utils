import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;
const PERIOD_START = CREATED;
const PERIOD_END = CREATED + 30 * 24 * 60 * 60; // +30 days

function subscriptionBase(
  ids: IdRegistry,
  status: Stripe.Subscription.Status = 'active',
): Stripe.Subscription {
  return {
    id: ids.get('subscription'),
    object: 'subscription',
    application: null,
    application_fee_percent: null,
    automatic_tax: { enabled: false, liability: null },
    billing_cycle_anchor: PERIOD_START,
    billing_cycle_anchor_config: null,
    billing_thresholds: null,
    cancel_at: null,
    cancel_at_period_end: false,
    canceled_at: null,
    cancellation_details: { comment: null, feedback: null, reason: null },
    collection_method: 'charge_automatically',
    created: CREATED,
    currency: 'usd',
    current_period_end: PERIOD_END,
    current_period_start: PERIOD_START,
    customer: ids.get('customer'),
    days_until_due: null,
    default_payment_method: ids.get('payment_method'),
    default_source: null,
    default_tax_rates: [],
    description: null,
    discount: null,
    discounts: [],
    ended_at: null,
    invoice_settings: {
      account_tax_ids: null,
      issuer: { type: 'self' },
    } as unknown as Stripe.Subscription.InvoiceSettings,
    items: {
      object: 'list',
      data: [
        {
          id: `si_test_${ids.get('subscription').slice(4)}`,
          object: 'subscription_item',
          created: CREATED,
          metadata: {},
          price: {
            id: ids.get('price'),
            object: 'price',
            active: true,
            currency: 'usd',
            livemode: false,
            metadata: {},
            nickname: null,
            product: ids.get('product'),
            recurring: {
              interval: 'month',
              interval_count: 1,
              trial_period_days: null,
              usage_type: 'licensed',
            },
            type: 'recurring',
            unit_amount: 1000,
            unit_amount_decimal: '1000',
          } as unknown as Stripe.Price,
          quantity: 1,
          subscription: ids.get('subscription'),
          tax_rates: [],
        } as unknown as Stripe.SubscriptionItem,
      ],
      has_more: false,
      url: '/v1/subscription_items',
    } as unknown as Stripe.ApiList<Stripe.SubscriptionItem>,
    latest_invoice: ids.get('invoice'),
    livemode: false,
    metadata: {},
    next_pending_invoice_item_invoice: null,
    on_behalf_of: null,
    pause_collection: null,
    payment_settings: null,
    pending_invoice_item_interval: null,
    pending_setup_intent: null,
    pending_update: null,
    schedule: null,
    start_date: CREATED,
    status,
    test_clock: null,
    transfer_data: null,
    trial_end: null,
    trial_settings: { end_behavior: { missing_payment_method: 'create_invoice' } },
    trial_start: null,
  } as unknown as Stripe.Subscription;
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

export const subscriptionDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'customer.subscription.created': (ids) =>
    eventBase(ids, 'customer.subscription.created', {
      object: subscriptionBase(ids, 'active'),
    }),

  'customer.subscription.updated': (ids) => {
    const obj = subscriptionBase(ids, 'active');
    return eventBase(ids, 'customer.subscription.updated', {
      object: obj,
      previous_attributes: { status: 'trialing' },
    });
  },

  'customer.subscription.deleted': (ids) =>
    eventBase(ids, 'customer.subscription.deleted', {
      object: subscriptionBase(ids, 'canceled'),
    }),

  'customer.subscription.trial_will_end': (ids) => {
    const trialEnd = CREATED + 3 * 24 * 60 * 60; // 3 days from now
    const obj = {
      ...subscriptionBase(ids, 'trialing'),
      trial_start: CREATED - 27 * 24 * 60 * 60,
      trial_end: trialEnd,
    };
    return eventBase(ids, 'customer.subscription.trial_will_end', { object: obj });
  },
};
