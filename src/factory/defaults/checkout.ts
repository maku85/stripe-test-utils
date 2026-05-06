import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;

function sessionBase(ids: IdRegistry): Stripe.Checkout.Session {
  const csId = ids.get('checkout_session');
  return {
    id: csId,
    object: 'checkout.session',
    after_expiration: null,
    allow_promotion_codes: null,
    amount_subtotal: 1000,
    amount_total: 1000,
    automatic_tax: { enabled: false, liability: null, status: null },
    billing_address_collection: null,
    cancel_url: 'https://example.com/cancel',
    client_reference_id: null,
    client_secret: null,
    consent: null,
    consent_collection: null,
    created: CREATED,
    currency: 'usd',
    currency_conversion: null,
    custom_fields: [],
    custom_text: {
      after_submit: null,
      shipping_address: null,
      submit: null,
      terms_of_service_acceptance: null,
    },
    customer: ids.get('customer'),
    customer_creation: 'if_required',
    customer_details: {
      address: null,
      email: 'test@example.com',
      name: null,
      phone: null,
      tax_exempt: 'none',
      tax_ids: [],
    },
    customer_email: null,
    expires_at: CREATED + 24 * 60 * 60,
    invoice: ids.get('invoice'),
    invoice_creation: null,
    line_items: {
      object: 'list',
      data: [],
      has_more: false,
      url: `/v1/checkout/sessions/${csId}/line_items`,
    } as unknown as Stripe.ApiList<Stripe.LineItem>,
    livemode: false,
    locale: null,
    metadata: {},
    mode: 'subscription',
    payment_intent: null,
    payment_link: null,
    payment_method_collection: 'if_required',
    payment_method_configuration_details: null,
    payment_method_options: {},
    payment_method_types: ['card'],
    payment_status: 'paid',
    phone_number_collection: { enabled: false },
    recovered_from: null,
    redirect_on_completion: 'always',
    return_url: null,
    saved_payment_method_options: null,
    setup_intent: null,
    shipping_address_collection: null,
    shipping_cost: null,
    shipping_details: null,
    shipping_options: [],
    status: 'complete',
    submit_type: null,
    subscription: ids.get('subscription'),
    success_url: 'https://example.com/success',
    tax_id_collection: { enabled: false, required: 'never' },
    total_details: { amount_discount: 0, amount_shipping: 0, amount_tax: 0 },
    ui_mode: 'hosted',
    url: null,
  } as unknown as Stripe.Checkout.Session;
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

export const checkoutDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'checkout.session.completed': (ids) =>
    eventBase(ids, 'checkout.session.completed', { object: sessionBase(ids) }),

  'checkout.session.expired': (ids) => {
    const obj = {
      ...sessionBase(ids),
      status: 'expired' as const,
      payment_status: 'unpaid' as const,
    };
    return eventBase(ids, 'checkout.session.expired', { object: obj });
  },
};
