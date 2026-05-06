import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;

function invoiceBase(ids: IdRegistry): Stripe.Invoice {
  const invId = ids.get('invoice');
  const cusId = ids.get('customer');
  const subId = ids.get('subscription');
  const piId = ids.get('payment_intent');
  const chId = ids.get('charge');
  return {
    id: invId,
    object: 'invoice',
    account_country: 'US',
    account_name: null,
    account_tax_ids: null,
    amount_due: 1000,
    amount_paid: 1000,
    amount_remaining: 0,
    amount_shipping: 0,
    application: null,
    application_fee_amount: null,
    attempt_count: 1,
    attempted: true,
    auto_advance: false,
    automatic_tax: { enabled: false, liability: null, status: null },
    automatically_finalizes_at: null,
    billing_reason: 'subscription_cycle',
    charge: chId,
    collection_method: 'charge_automatically',
    created: CREATED,
    currency: 'usd',
    custom_fields: null,
    customer: cusId,
    customer_address: null,
    customer_email: 'test@example.com',
    customer_name: 'Test User',
    customer_phone: null,
    customer_shipping: null,
    customer_tax_exempt: 'none',
    customer_tax_ids: [],
    default_payment_method: null,
    default_source: null,
    default_tax_rates: [],
    description: null,
    discount: null,
    discounts: [],
    due_date: null,
    effective_at: CREATED,
    ending_balance: 0,
    footer: null,
    from_invoice: null,
    hosted_invoice_url: `https://invoice.stripe.com/i/${invId}`,
    invoice_pdf: `https://pay.stripe.com/invoice/${invId}/pdf`,
    issuer: { type: 'self' },
    last_finalization_error: null,
    latest_revision: null,
    lines: {
      object: 'list',
      data: [],
      has_more: false,
      url: `/v1/invoices/${invId}/lines`,
    } as unknown as Stripe.ApiList<Stripe.InvoiceLineItem>,
    livemode: false,
    metadata: {},
    next_payment_attempt: null,
    number: 'TEST-0001',
    on_behalf_of: null,
    paid: true,
    paid_out_of_band: false,
    payment_intent: piId,
    payment_settings: {
      default_mandate: null,
      payment_method_options: null,
      payment_method_types: null,
    },
    period_end: CREATED,
    period_start: CREATED - 30 * 24 * 60 * 60,
    post_payment_credit_notes_amount: 0,
    pre_payment_credit_notes_amount: 0,
    quote: null,
    receipt_number: null,
    rendering: null,
    shipping_cost: null,
    shipping_details: null,
    starting_balance: 0,
    statement_descriptor: null,
    status: 'paid',
    status_transitions: {
      finalized_at: CREATED,
      marked_uncollectible_at: null,
      paid_at: CREATED,
      voided_at: null,
    },
    subscription: subId,
    subscription_details: { metadata: {}, trial_end: null, trial_start: null },
    subtotal: 1000,
    subtotal_excluding_tax: null,
    tax: null,
    test_clock: null,
    total: 1000,
    total_discount_amounts: [],
    total_excluding_tax: null,
    total_tax_amounts: [],
    transfer_data: null,
    webhooks_delivered_at: CREATED,
  } as unknown as Stripe.Invoice;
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

export const invoiceDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'invoice.created': (ids) => {
    const obj = {
      ...invoiceBase(ids),
      status: 'draft' as const,
      paid: false,
      attempted: false,
      amount_paid: 0,
      amount_remaining: 1000,
    };
    return eventBase(ids, 'invoice.created', { object: obj });
  },

  'invoice.finalized': (ids) => {
    const obj = {
      ...invoiceBase(ids),
      status: 'open' as const,
      paid: false,
      amount_paid: 0,
      amount_remaining: 1000,
    };
    return eventBase(ids, 'invoice.finalized', { object: obj });
  },

  'invoice.payment_succeeded': (ids) =>
    eventBase(ids, 'invoice.payment_succeeded', { object: invoiceBase(ids) }),

  'invoice.payment_failed': (ids) => {
    const obj = {
      ...invoiceBase(ids),
      status: 'open' as const,
      paid: false,
      amount_paid: 0,
      amount_remaining: 1000,
      attempt_count: 1,
      next_payment_attempt: CREATED + 3600,
    };
    return eventBase(ids, 'invoice.payment_failed', { object: obj });
  },
};
