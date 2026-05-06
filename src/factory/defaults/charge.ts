import type Stripe from 'stripe';
import type { IdRegistry } from '../id-registry.js';

const CREATED = 1700000000;

function chargeBase(ids: IdRegistry): Stripe.Charge {
  return {
    id: ids.get('charge'),
    object: 'charge',
    amount: 1000,
    amount_captured: 1000,
    amount_refunded: 0,
    application: null,
    application_fee: null,
    application_fee_amount: null,
    balance_transaction: null,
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
    calculated_statement_descriptor: null,
    captured: true,
    created: CREATED,
    currency: 'usd',
    customer: ids.get('customer'),
    description: null,
    disputed: false,
    failure_balance_transaction: null,
    failure_code: null,
    failure_message: null,
    fraud_details: {},
    invoice: ids.get('invoice'),
    livemode: false,
    metadata: {},
    on_behalf_of: null,
    outcome: {
      network_status: 'approved_by_network',
      reason: null,
      risk_level: 'normal',
      seller_message: 'Payment complete.',
      type: 'authorized',
    } as unknown as Stripe.Charge.Outcome,
    paid: true,
    payment_intent: ids.get('payment_intent'),
    payment_method: ids.get('payment_method'),
    payment_method_details: {
      card: {
        brand: 'visa',
        checks: { address_line1_check: null, address_postal_code_check: 'pass', cvc_check: 'pass' },
        country: 'US',
        exp_month: 12,
        exp_year: 2034,
        fingerprint: 'fingerprint_test',
        funding: 'credit',
        installments: null,
        last4: '4242',
        mandate: null,
        moto: null,
        network: 'visa',
        network_token: { used: false },
        three_d_secure: null,
        wallet: null,
      } as unknown as Stripe.Charge.PaymentMethodDetails.Card,
      type: 'card',
    } as unknown as Stripe.Charge.PaymentMethodDetails,
    radar_options: {},
    receipt_email: null,
    receipt_number: null,
    receipt_url: `https://pay.stripe.com/receipts/test/${ids.get('charge')}`,
    refunded: false,
    refunds: null,
    review: null,
    shipping: null,
    source: null,
    source_transfer: null,
    statement_descriptor: null,
    statement_descriptor_suffix: null,
    status: 'succeeded',
    transfer_data: null,
    transfer_group: null,
  } as unknown as Stripe.Charge;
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

export const chargeDefaults: Record<string, (ids: IdRegistry) => Stripe.Event> = {
  'charge.succeeded': (ids) => eventBase(ids, 'charge.succeeded', { object: chargeBase(ids) }),

  'charge.failed': (ids) => {
    const obj = {
      ...chargeBase(ids),
      amount_captured: 0,
      captured: false,
      paid: false,
      status: 'failed' as const,
      failure_code: 'card_declined',
      failure_message: 'Your card was declined.',
      outcome: {
        network_status: 'declined_by_network',
        reason: 'card_declined',
        risk_level: 'normal',
        seller_message: 'The bank did not return any further details with this decline.',
        type: 'issuer_declined',
      } as unknown as Stripe.Charge.Outcome,
    };
    return eventBase(ids, 'charge.failed', { object: obj });
  },

  'charge.refunded': (ids) => {
    const obj = {
      ...chargeBase(ids),
      amount_refunded: 1000,
      refunded: true,
      refunds: {
        object: 'list',
        data: [
          {
            id: `re_test_${ids.get('charge').slice(3)}`,
            object: 'refund',
            amount: 1000,
            balance_transaction: null,
            charge: ids.get('charge'),
            created: CREATED,
            currency: 'usd',
            metadata: {},
            payment_intent: ids.get('payment_intent'),
            reason: null,
            receipt_number: null,
            source_transfer_reversal: null,
            status: 'succeeded',
            transfer_reversal: null,
          } as unknown as Stripe.Refund,
        ],
        has_more: false,
        url: `/v1/charges/${ids.get('charge')}/refunds`,
      } as unknown as Stripe.ApiList<Stripe.Refund>,
    };
    return eventBase(ids, 'charge.refunded', { object: obj });
  },

  'charge.dispute.created': (ids) => {
    const dispute: Stripe.Dispute = {
      id: ids.get('dispute'),
      object: 'dispute',
      amount: 1000,
      balance_transactions: [],
      charge: ids.get('charge'),
      created: CREATED,
      currency: 'usd',
      evidence: {} as unknown as Stripe.Dispute.Evidence,
      evidence_details: {
        due_by: CREATED + 7 * 24 * 60 * 60,
        has_evidence: false,
        past_due: false,
        submission_count: 0,
      },
      is_charge_refundable: true,
      livemode: false,
      metadata: {},
      payment_intent: ids.get('payment_intent'),
      reason: 'fraudulent',
      status: 'needs_response',
    } as unknown as Stripe.Dispute;
    return eventBase(ids, 'charge.dispute.created', { object: dispute });
  },
};
