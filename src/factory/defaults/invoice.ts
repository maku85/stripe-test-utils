import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';
import { CREATED, eventBase } from './event-base.js';

function invoiceBase(ids: IdRegistry): Stripe.Invoice {
  const invId = ids.get('invoice');
  const cusId = ids.get('customer');
  const subId = ids.get('subscription');
  return {
    id: invId,
    object: 'invoice',
    account_country: 'US',
    account_name: null,
    account_tax_ids: null,
    amount_due: 1000,
    amount_overpaid: 0,
    amount_paid: 1000,
    amount_remaining: 0,
    amount_shipping: 0,
    application: null,
    attempt_count: 1,
    attempted: true,
    auto_advance: false,
    automatic_tax: {
      disabled_reason: null,
      enabled: false,
      liability: null,
      provider: null,
      status: null,
    },
    automatically_finalizes_at: null,
    billing_reason: 'subscription_cycle',
    collection_method: 'charge_automatically',
    created: CREATED,
    currency: 'usd',
    custom_fields: null,
    customer: cusId,
    customer_account: null,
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
    },
    livemode: false,
    metadata: {},
    next_payment_attempt: null,
    number: 'TEST-0001',
    on_behalf_of: null,
    parent: {
      quote_details: null,
      subscription_details: { metadata: {}, subscription: subId },
      type: 'subscription_details',
    },
    payment_settings: {
      default_mandate: null,
      payment_method_options: null,
      payment_method_types: null,
    },
    period_end: CREATED,
    period_start: CREATED - 30 * 24 * 60 * 60,
    post_payment_credit_notes_amount: 0,
    pre_payment_credit_notes_amount: 0,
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
    subtotal: 1000,
    subtotal_excluding_tax: null,
    test_clock: null,
    total: 1000,
    total_discount_amounts: [],
    total_excluding_tax: null,
    total_pretax_credit_amounts: [],
    total_taxes: [],
    webhooks_delivered_at: CREATED,
  };
}

export const invoiceDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'invoice.created': (ids) => {
    const obj: Stripe.Invoice = {
      ...invoiceBase(ids),
      status: 'draft',
      attempted: false,
      amount_paid: 0,
      amount_remaining: 1000,
    };
    return eventBase(ids, 'invoice.created', { object: obj });
  },

  'invoice.finalized': (ids) => {
    const obj: Stripe.Invoice = {
      ...invoiceBase(ids),
      status: 'open',
      amount_paid: 0,
      amount_remaining: 1000,
    };
    return eventBase(ids, 'invoice.finalized', { object: obj });
  },

  'invoice.payment_succeeded': (ids) =>
    eventBase(ids, 'invoice.payment_succeeded', { object: invoiceBase(ids) }),

  // Stripe's recommended event for provisioning access.
  'invoice.paid': (ids) => eventBase(ids, 'invoice.paid', { object: invoiceBase(ids) }),

  'invoice.updated': (ids) =>
    eventBase(ids, 'invoice.updated', {
      object: invoiceBase(ids),
      previous_attributes: { status: 'open' },
    }),

  'invoice_payment.paid': (ids) => {
    const obj: Stripe.InvoicePayment = {
      id: ids.get('invoice_payment'),
      object: 'invoice_payment',
      amount_paid: 1000,
      amount_requested: 1000,
      created: CREATED,
      currency: 'usd',
      invoice: ids.get('invoice'),
      is_default: true,
      livemode: false,
      payment: { payment_intent: ids.get('payment_intent'), type: 'payment_intent' },
      status: 'paid',
      status_transitions: { canceled_at: null, paid_at: CREATED },
    };
    return eventBase(ids, 'invoice_payment.paid', { object: obj });
  },

  'invoice.payment_failed': (ids) => {
    const obj: Stripe.Invoice = {
      ...invoiceBase(ids),
      status: 'open',
      amount_paid: 0,
      amount_remaining: 1000,
      attempt_count: 1,
      next_payment_attempt: CREATED + 3600,
    };
    return eventBase(ids, 'invoice.payment_failed', { object: obj });
  },
};
