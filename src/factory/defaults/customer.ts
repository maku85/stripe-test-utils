import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;

function customerBase(ids: IdRegistry): Stripe.Customer {
  return {
    id: ids.get('customer'),
    object: 'customer',
    address: null,
    balance: 0,
    created: CREATED,
    currency: null,
    default_source: null,
    delinquent: false,
    description: null,
    discount: null,
    email: 'test@example.com',
    invoice_prefix: 'TEST',
    invoice_settings: {
      custom_fields: null,
      default_payment_method: ids.get('payment_method'),
      footer: null,
      rendering_options: null,
    } as unknown as Stripe.Customer.InvoiceSettings,
    livemode: false,
    metadata: {},
    name: 'Test User',
    next_invoice_sequence: 1,
    phone: null,
    preferred_locales: [],
    shipping: null,
    tax_exempt: 'none',
    test_clock: null,
  } as unknown as Stripe.Customer;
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

export const customerDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'customer.created': (ids) => eventBase(ids, 'customer.created', { object: customerBase(ids) }),

  'customer.updated': (ids) => {
    const obj = customerBase(ids);
    return eventBase(ids, 'customer.updated', {
      object: obj,
      previous_attributes: { email: 'old@example.com' },
    });
  },

  'customer.deleted': (ids) => {
    const obj: Stripe.DeletedCustomer = {
      id: ids.get('customer'),
      object: 'customer',
      deleted: true,
    };
    return eventBase(ids, 'customer.deleted', { object: obj });
  },

  'payment_method.attached': (ids) => {
    const obj: Stripe.PaymentMethod = {
      id: ids.get('payment_method'),
      object: 'payment_method',
      billing_details: {
        address: {
          city: null,
          country: 'US',
          line1: null,
          line2: null,
          postal_code: '42424',
          state: null,
        },
        email: 'test@example.com',
        name: 'Test User',
        phone: null,
      },
      card: {
        brand: 'visa',
        checks: { address_line1_check: null, address_postal_code_check: 'pass', cvc_check: 'pass' },
        country: 'US',
        exp_month: 12,
        exp_year: 2034,
        fingerprint: 'fingerprint_test',
        funding: 'credit',
        generated_from: null,
        last4: '4242',
        networks: { available: ['visa'], preferred: null },
        three_d_secure_usage: { supported: true },
        wallet: null,
      } as unknown as Stripe.PaymentMethod.Card,
      created: CREATED,
      customer: ids.get('customer'),
      livemode: false,
      metadata: {},
      type: 'card',
    } as unknown as Stripe.PaymentMethod;
    return eventBase(ids, 'payment_method.attached', { object: obj });
  },
};
