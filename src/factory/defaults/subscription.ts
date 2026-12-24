import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';
import { CREATED, eventBase } from './event-base.js';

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
    automatic_tax: { disabled_reason: null, enabled: false, liability: null },
    billing_cycle_anchor: PERIOD_START,
    billing_cycle_anchor_config: null,
    billing_mode: {
      flexible: { proration_discounts: 'included' },
      type: 'flexible',
      updated_at: CREATED,
    },
    billing_schedules: [],
    billing_thresholds: null,
    cancel_at: null,
    cancel_at_period_end: false,
    canceled_at: null,
    cancellation_details: { comment: null, feedback: null, feedback_option: null, reason: null },
    collection_details: null,
    collection_method: 'charge_automatically',
    created: CREATED,
    currency: 'usd',
    customer: ids.get('customer'),
    customer_account: null,
    days_until_due: null,
    default_payment_method: ids.get('payment_method'),
    default_source: null,
    default_tax_rates: [],
    description: null,
    discounts: [],
    ended_at: null,
    invoice_settings: {
      account_tax_ids: null,
      custom_fields: null,
      description: null,
      footer: null,
      issuer: { type: 'self' },
    },
    items: {
      object: 'list',
      data: [
        {
          id: `si_test_${ids.get('subscription').slice(4)}`,
          object: 'subscription_item',
          billing_thresholds: null,
          current_trial: null,
          discounts: [],
          plan: {
            id: ids.get('price'),
            object: 'plan',
            active: true,
            amount: 1000,
            amount_decimal: '1000' as unknown as NonNullable<Stripe.Plan['amount_decimal']>,
            billing_scheme: 'per_unit',
            created: CREATED,
            currency: 'usd',
            interval: 'month',
            interval_count: 1,
            livemode: false,
            metadata: {},
            meter: null,
            nickname: null,
            product: ids.get('product'),
            tiers_mode: null,
            transform_usage: null,
            trial_period_days: null,
            usage_type: 'licensed',
          },
          created: CREATED,
          current_period_end: PERIOD_END,
          current_period_start: PERIOD_START,
          metadata: {},
          price: {
            id: ids.get('price'),
            object: 'price',
            active: true,
            billing_scheme: 'per_unit',
            created: CREATED,
            currency: 'usd',
            custom_unit_amount: null,
            livemode: false,
            lookup_key: null,
            metadata: {},
            nickname: null,
            product: ids.get('product'),
            recurring: {
              interval: 'month',
              meter: null,
              interval_count: 1,
              trial_period_days: null,
              usage_type: 'licensed',
            },
            tax_behavior: 'unspecified',
            tiers_mode: null,
            transform_quantity: null,
            type: 'recurring',
            unit_amount: 1000,
            // Webhook payloads carry decimals as strings; the SDK type says Decimal, but constructEvent is a plain JSON.parse.
            unit_amount_decimal: '1000' as unknown as NonNullable<
              Stripe.Price['unit_amount_decimal']
            >,
          },
          quantity: 1,
          subscription: ids.get('subscription'),
          tax_rates: [],
        },
      ],
      has_more: false,
      url: '/v1/subscription_items',
    },
    latest_invoice: ids.get('invoice'),
    livemode: false,
    managed_payments: null,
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
    trial_settings: {
      end_behavior: { billing_cycle_anchor: 'now', missing_payment_method: 'create_invoice' },
    },
    trial_start: null,
  };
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
    const obj: Stripe.Subscription = {
      ...subscriptionBase(ids, 'trialing'),
      trial_start: CREATED - 27 * 24 * 60 * 60,
      trial_end: trialEnd,
    };
    return eventBase(ids, 'customer.subscription.trial_will_end', { object: obj });
  },
};
